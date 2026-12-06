import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {JSDOM} from 'jsdom';

const standalone = new URL('../assets/profile-buttons.js', import.meta.url);
const gallery = new URL('../extensions/profile-buttons/assets/profile-buttons.js', import.meta.url);
const script = readFileSync(process.env.HPB_UNIT_PACKAGE ? new URL('assets/profile-buttons.js',pathToFileURL(process.env.HPB_UNIT_PACKAGE+'/')) : existsSync(gallery) ? gallery : standalone, 'utf8');
const chat = (session_id, profile, updated_at, extra = {}) => ({session_id, profile, updated_at, message_count: 1, ...extra});
const main = chat('main', 'default', 5);
const old = chat('alpha_old', 'alpha', 10);
const recent = chat('alpha_recent', 'alpha', 20);
const archived = chat('archived', 'alpha', 30, {archived: true});

async function fixture(t, options = {}) {
  const dom = new JSDOM(`<!DOCTYPE html><html lang="en"><body><div id="profileChipLabel">default</div>
    <div id="composerWrap"><div class="composer-flyout"></div><div id="composerBox"><textarea id="msg"></textarea></div></div><button id="btnNewChat" aria-busy="false"></button></body></html>`,
  {runScripts: 'outside-only', url: 'https://local.invalid/'});
  t.after(() => dom.window.close());
  const w = dom.window;
  const rows = [main, old, options.continuation ? {...recent, continuation_session_id:old.session_id} : recent,
    archived, chat('external', 'alpha', 40, {read_only:true}), chat('empty', 'alpha', 50, {message_count:0})];
  const profiles = [{name:'default', is_default:true}, {name:'alpha'}, {name:'beta'}, {name:'hidden', visible:false}];
  const values = new Map(Object.entries(options.storage || {}));
  const calls = [];
  const restores = [];
  const drafts = new Map();
  let serverActive='default';
  let waitedForSwitch=false;
  const wait = async (promise, signal) => {
    let abort;
    try { await Promise.race([promise,new Promise((_,reject)=>{
      abort=()=>reject(signal.reason);
      if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
    })]); } finally {signal?.removeEventListener('abort',abort);}
  };
  let onOpen;
  const byId = id => w.document.getElementById(id);
  Object.assign(w, {
    matchMedia: () => ({matches: false, addEventListener() {}}),
    registerHermesSessionOpenHandler: handler => { onOpen = handler; },
    S: {activeProfile:'default', session:main, messages:['example'], pendingFiles:[]},
    _profileSwitchOpeningExistingSession:false, _profileSwitchGeneration:0, _loadSessionGeneration:0,
    _loadingSessionId:null, _newSessionInFlight:null, _rememberNewChatDraftSession() {},
    _profileSwitchInFlight:0, AbortController,
    hermesExt: {register: () => ({settings:{storageOwned:true}, storage:{
      get: (k, fallback) => values.has(k) ? values.get(k) : fallback,
      set: (k,v) => { values.set(k,v); return true; },
      getAll: () => Object.fromEntries(values), remove: k => values.delete(k),
    }})},
    api: async (url, opts={}) => {
      if (url === '/api/profiles') {
        calls.push(['profiles']);
        return options.isolated ? {profiles:[profiles[0]], single_profile_mode:true,active:serverActive} : {profiles, single_profile_mode:false,active:serverActive};
      }
      if(url==='/api/profile/switch'){
        const name=JSON.parse(opts.body).name;
        if(options.cookieAccepted)serverActive=name;
        if(name==='alpha'&&options.waitForSwitch&&!waitedForSwitch){waitedForSwitch=true;await wait(options.waitForSwitch,opts.signal);}
        serverActive=name;return {active:name};
      }
      if(url==='/api/session/new'){
        if(options.waitForNew)await wait(options.waitForNew,opts.signal);
        return {session:chat('new',serverActive,100,{message_count:0})};
      }
      if (url.startsWith('/api/session?')) {
        const sid = new URL(url,w.location.href).searchParams.get('session_id');
        const session = rows.find(row=>row.session_id===sid && row.profile===w.S.activeProfile);
        if (!session || options.missing?.includes(sid)) throw Object.assign(Error('Not found'),{status:404});
        return {session};
      }
      assert.match(url, /^\/api\/sessions\?/);
      const listed = options.onlySaved ? rows.filter(row => row.session_id !== old.session_id) : rows;
      if (url.includes('all_profiles=1')) return {all_profiles:true, sessions: listed};
      return {all_profiles:false, active_profile:w.S.activeProfile, sessions: listed.filter(r=>r.profile===w.S.activeProfile)};
    },
    async switchToProfile(name) {
      assert.equal(w._profileSwitchOpeningExistingSession, true);
      const generation=++w._profileSwitchGeneration;
      calls.push(['switch', name]);
      w._profileSwitchInFlight++;
      try{
        if(options.cancellableNative)await w.api('/api/profile/switch',{method:'POST',body:JSON.stringify({name})});
        else serverActive=name;
        if(generation!==w._profileSwitchGeneration)return false;
        w.S.activeProfile = name;
        byId('profileChipLabel').textContent = name;
        return true;
      }catch(_){return false;}finally{w._profileSwitchInFlight--;}
    },
    async loadSession(sid, opts={}) {
      onOpen?.(sid, null, {preload:true, opts});
      const generation = ++w._loadSessionGeneration;
      w._loadingSessionId = sid;
      calls.push(['load', sid, Boolean(opts.force)]);
      try {
        if (options.missing?.includes(sid)) return;
        w.S.session = rows.find(row=>row.session_id===sid);
        if(options.freshSessionObjects&&w.S.session)w.S.session={...w.S.session};
        if (options.waitForLoad && sid === recent.session_id) await options.waitForLoad;
        if (options.waitForLoads?.[sid]) await options.waitForLoads[sid];
        if (generation !== w._loadSessionGeneration || options.messagesFail?.includes(sid)) return;
        if (w.S.session) {
          w._restoreComposerDraft(drafts.get(sid) || w.S.session.composer_draft || null, sid);
          onOpen?.(sid, w.S.session, {loaded:true, opts});
        }
      } finally { if (generation === w._loadSessionGeneration) w._loadingSessionId = null; }
    },
    async newSession() {
      if (w._newSessionInFlight) return w._newSessionInFlight;
      byId('btnNewChat').setAttribute('aria-busy','true');
      w._newSessionInFlight = (async () => {
        calls.push(['new']);
        const created=options.cancellableNative ? (await w.api('/api/session/new',{method:'POST',body:JSON.stringify({profile:w.S.activeProfile})})).session : null;
        if(!options.cancellableNative)await (options.waitForNew || Promise.resolve());
        if (options.newFails) throw Error('failed');
        w.S.session = created || chat('new', w.S.activeProfile, 100, {message_count:0});
        w._loadingSessionId = null;
        w._loadSessionGeneration++;
        w._rememberNewChatDraftSession(w.S.session);
      })().finally(() => {
        w._newSessionInFlight = null;
        byId('btnNewChat').setAttribute('aria-busy','false');
      });
      return w._newSessionInFlight;
    },
    async _saveComposerDraftNow(sid) {
      calls.push(['draft', sid, w.S.activeProfile]);
      if (options.draftFails) throw Error('failed');
      drafts.set(sid,{text:byId('msg').value,files:[...w.S.pendingFiles]});
    },
    _restoreComposerDraft(draft, sid, opts={}) {
      restores.push({sid, preserve:Boolean(opts.preserveActiveInput)});
      if (options.suppressRestore) return;
      w.S.pendingFiles = [...(draft?.files || [])];
      byId('msg').value = draft?.text || '';
    },
    showToast: (...args) => calls.push(['toast', ...args]),
  });
  w.eval(script);
  const tick = () => new Promise(resolve => setImmediate(resolve));
  await tick();
  const nav = byId('hermes-profile-buttons');
  const button = name => nav.querySelector(`button[data-profile="${name}"]`);
  const click = async name => {
    assert.equal(button(name).disabled, false);
    button(name).click();
    for (let i=0; i<10 && nav.getAttribute('aria-busy') !== 'false'; i++) await tick();
    assert.equal(nav.getAttribute('aria-busy'), 'false');
  };
  return {w, values, calls, click, button, tick, restores, serverProfile:()=>serverActive,
    loaded:(session, opts={})=>{w.S.session=session; onOpen(session.session_id,session,{loaded:true,opts});}};
}

test('chooses the latest eligible chat; a draft write failure cannot prevent navigation', async t => {
  const f = await fixture(t, {draftFails:true});
  await f.click('alpha');
  assert.equal(f.w.S.session, recent);
  assert.deepEqual(f.calls, [['profiles'], ['draft','main','default'], ['switch','alpha'], ['load','alpha_recent',false]]);
  assert.equal(f.button('alpha').getAttribute('aria-pressed'),'true');
});

test('input stays inert and the source stays pressed until the target emits its loaded receipt', async t => {
  let release;
  const waitForLoad = new Promise(resolve => {release=resolve;});
  const f = await fixture(t, {waitForLoad});
  const box = f.w.document.getElementById('composerBox');
  try {
    f.button('alpha').click();
    for (let i=0;i<10 && !f.calls.some(c=>c[0]==='load');i++) await f.tick();
    assert.ok(f.calls.some(c=>c[0]==='load'));
    assert.equal(box.inert,true);
    assert.ok(box.classList.contains('hpb-composer-pending'));
    assert.equal(f.button('default').getAttribute('aria-pressed'),'true');
    assert.equal(f.button('alpha').getAttribute('aria-pressed'),'false');
  } finally {release();}
  await f.tick();
  assert.equal(box.inert,false);
  assert.equal(f.button('alpha').getAttribute('aria-pressed'),'true');
  assert.ok(!box.classList.contains('hpb-composer-pending'));
});

test('replaces a saved chat which disappears after the list request', async t => {
  const f = await fixture(t, {storage:{'lastSession:alpha':'alpha_old'}, missing:['alpha_old']});
  await f.click('alpha');
  assert.equal(f.w.S.session, recent);
  assert.equal(f.values.get('lastSession:alpha'), recent.session_id);
  assert.deepEqual(f.calls.filter(c=>c[0]==='load'), [['load','alpha_old',false], ['load','alpha_recent',false]]);
});

test('a protected forced-load receipt requires native draft restoration before readiness', async t => {
  const f = await fixture(t, {onlySaved:true,storage:{'lastSession:alpha':recent.session_id},messagesFail:[recent.session_id,'main']});
  await f.click('alpha');
  const box=f.w.document.getElementById('composerBox');
  assert.equal(box.inert,true);
  // Abstract host receipt with an empty authoritative draft. Check readiness,
  // not messages or data from another user.
  const loaded={...chat('main_recovered','default',25),composer_draft:{text:'',files:[]}};
  f.loaded(loaded,{force:true,externalRefreshReason:'fixture'});
  assert.deepEqual(f.restores,[{sid:'main_recovered',preserve:false}]);
  assert.equal(box.inert,false);
  f.loaded(loaded,{force:true,externalRefreshReason:'fixture'});
  assert.equal(f.restores.length,1,'healthy refresh must remain native');
});

test('an unconfirmed native draft restoration does not release recovery', async t => {
  const f=await fixture(t,{onlySaved:true,storage:{'lastSession:alpha':recent.session_id},messagesFail:[recent.session_id,'main'],suppressRestore:true});
  await f.click('alpha');
  const box=f.w.document.getElementById('composerBox');
  assert.equal(box.inert,true);
  f.loaded({...chat('main_recovered','default',25),composer_draft:{text:'',files:[]}},{force:true});
  assert.equal(box.inert,true);
  assert.equal(f.w.document.getElementById('hpb-recovery').hidden,false);
  assert.deepEqual(f.restores,[{sid:'main_recovered',preserve:false}]);
});

for (const suppressRestore of [false, true]) {
  test(`ordinary protected load ${suppressRestore ? 'stays locked without' : 'unlocks only after'} draft restoration`, async t => {
    const f = await fixture(t, {onlySaved:true, storage:{'lastSession:alpha':recent.session_id},
      messagesFail:[recent.session_id,'main'], suppressRestore});
    await f.click('alpha');
    const box = f.w.document.getElementById('composerBox');
    f.w.document.getElementById('msg').value = 'QA original source draft';
    const restored = {...chat('main_recovered','default',25), composer_draft:{text:'QA recovered chat draft',files:[]}};
    f.loaded(restored); // Deliberately ordinary: no force/preserve/external reason.
    assert.deepEqual(f.restores,[{sid:'main_recovered',preserve:false}], 'every owner-changing load must check the host restore');
    assert.equal(box.inert,suppressRestore);
    assert.equal(box.classList.contains('hpb-draft-unverified'),suppressRestore);
    assert.equal(f.w.document.getElementById('hpb-recovery').hidden,!suppressRestore);
    assert.equal(f.w.document.getElementById('msg').value,suppressRestore ? 'QA original source draft' : 'QA recovered chat draft');
  });
}

test('a saved chat survives a message failure even after visiting a fallback and switching away', async t => {
  const f = await fixture(t, {storage:{'lastSession:alpha':recent.session_id}, messagesFail:[recent.session_id]});
  await f.click('alpha');
  assert.equal(f.w.S.session, old);
  assert.equal(f.values.get('lastSession:alpha'), recent.session_id);
  await f.click('default');
  assert.equal(f.values.get('lastSession:alpha'), recent.session_id);
});

test('restores profile, source transcript and error state when opened chat returns no session', async t => {
  const f = await fixture(t, {missing:['alpha_recent']});
  await f.click('alpha');
  assert.equal(f.w.S.activeProfile, 'default');
  assert.equal(f.w.S.session, main);
  assert.deepEqual(f.calls.slice(2), [
    ['switch','alpha'], ['load','alpha_recent',false], ['switch','default'],
    ['load','main',true], ['toast','Could not open profile alpha. Active profile: default',5000,'error'],
  ]);
  assert.equal(f.button('default').getAttribute('aria-pressed'),'true');
});

test('clears a stale ID and rolls back if the new chat cannot be created', async t => {
  const f = await fixture(t, {storage:{'lastSession:beta':'stale'}, newFails:true});
  await f.click('beta');
  assert.equal(f.values.has('lastSession:beta'), false);
  assert.equal(f.w.S.activeProfile, 'default');
  assert.deepEqual(f.calls.filter(c=>['new','load'].includes(c[0])), [['new'], ['load','main',true]]);
});

test('a failed continuation belongs to the switch and reloads the source on rollback', async t => {
  const f = await fixture(t, {continuation:true, missing:['alpha_old']});
  await f.click('alpha');
  assert.equal(f.w.S.activeProfile, 'default');
  assert.equal(f.w.S.session, main);
  assert.deepEqual(f.calls.filter(c=>c[0]==='load'), [['load','alpha_recent',false], ['load','alpha_old',true], ['load','main',true]]);
});

for (const [label, options, targetLoads] of [
  ['messages fail', {messagesFail:[recent.session_id]}, [['load',recent.session_id,false]]],
  ['continuation fails', {continuation:true, missing:[old.session_id]}, [['load',recent.session_id,false],['load',old.session_id,true]]],
]) {
  test(`a failed only saved chat rolls back when ${label}`, async t => {
    const f = await fixture(t, {onlySaved:true, storage:{'lastSession:alpha':recent.session_id}, ...options});
    await f.click('alpha');
    assert.deepEqual(f.calls.filter(c=>['switch','load','new'].includes(c[0])), [
      ['switch','alpha'], ...targetLoads, ['switch','default'], ['load','main',true],
    ]);
    assert.equal(f.w.S.activeProfile, 'default');
    assert.equal(f.w.S.session, main);
    assert.equal(Boolean(f.w.document.getElementById('composerBox').inert), false);
    assert.equal(f.values.get('lastSession:alpha'), recent.session_id);
  });
}

const deferred = () => { let release; const promise = new Promise(resolve => { release = resolve; }); return {promise, release}; };
test('source pill cancels a long roster wait without waiting for the old request', async t => {
  const gate=deferred();const f=await fixture(t);const originalApi=f.w.api;
  f.w.api=async (url,opts)=>{if(url.includes('all_profiles=1'))await gate.promise;return originalApi(url,opts);};
  f.w.document.getElementById('msg').value='QA source before roster';
  try{
    f.button('alpha').click();await f.tick();
    const now=f.w.Date.now();f.w.Date.now=()=>now+6000;f.w.dispatchEvent(new f.w.Event('storage'));await f.tick();
    assert.equal(f.button('default').disabled,false);
    f.button('default').click();await f.tick();await f.tick();
    assert.equal(f.w.document.getElementById('composerBox').inert,false,'source returns while roster request is still held');
    assert.equal(f.w.document.getElementById('msg').value,'QA source before roster');
    gate.release();await f.tick();await f.tick();
    assert.equal(f.w.S.activeProfile,'default','late roster cannot revive cancelled alpha intent');
    assert.ok(!f.calls.some(c=>c[0]==='switch'));
  }finally{gate.release();await f.tick();}
});
test('source cancels an owned long profile POST and restores input before its response', async t => {
  const gate=deferred();const f=await fixture(t,{cancellableNative:true,waitForSwitch:gate.promise});
  f.w.document.getElementById('msg').value='QA cancel profile source';
  try{
    f.button('alpha').click();for(let i=0;i<20&&!f.w._profileSwitchInFlight;i++)await f.tick();
    const now=f.w.Date.now();f.w.Date.now=()=>now+6000;f.w.dispatchEvent(new f.w.Event('storage'));await f.tick();
    assert.equal(f.button('default').disabled,false,'source enabled after five seconds, even during own POST');
    f.button('default').click();for(let i=0;i<40&&f.w.document.getElementById('composerBox').inert;i++)await f.tick();
    assert.equal(f.w.document.getElementById('composerBox').inert,false);
    assert.equal(f.w.S.activeProfile,'default');assert.equal(f.serverProfile(),'default');
    assert.equal(f.w.document.getElementById('msg').value,'QA cancel profile source');
    gate.release();await f.tick();await f.tick();assert.equal(f.w.S.activeProfile,'default');
  }finally{gate.release();await f.tick();}
});

for (const kind of ['cookie-accepted','owned-create','choose-other']) {
  test(`long-wait cancellation handles ${kind} without reviving the obsolete intent`, async t=>{
    const gate=deferred();const create=kind!=='cookie-accepted';
    const f=await fixture(t,{cancellableNative:true,freshSessionObjects:true,...(create?{waitForNew:gate.promise}:{waitForSwitch:gate.promise,cookieAccepted:true})});
    f.w.document.getElementById('msg').value='QA exact source to preserve';
    try{
      f.button(create?'beta':'alpha').click();
      for(let i=0;i<30&&!(create?f.w._newSessionInFlight:f.w._profileSwitchInFlight);i++)await f.tick();
      const now=f.w.Date.now();f.w.Date.now=()=>now+6000;f.w.dispatchEvent(new f.w.Event('storage'));await f.tick();
      const next=kind==='choose-other'?'alpha':'default';assert.equal(f.button(next).disabled,false);
      f.button(next).click();
      for(let i=0;i<80&&(f.w.document.getElementById('composerBox').inert||f.w.S.activeProfile!==next);i++)await f.tick();
      assert.equal(f.w.document.getElementById('composerBox').inert,false);
      assert.equal(f.w.S.activeProfile,next);assert.equal(f.serverProfile(),next);
      assert.equal(f.w.document.getElementById('msg').value,next==='default'?'QA exact source to preserve':'');
      const sid=f.w.S.session.session_id;gate.release();await f.tick();await f.tick();assert.equal(f.w.S.session.session_id,sid);
      await f.click(next==='default'?'alpha':'default');assert.equal(f.w.document.getElementById('composerBox').inert,false);
    }finally{gate.release();await f.tick();}
  });
}

for (const kind of ['sidebar', 'new-chat']) {
  test(`a ${kind} supersedes a hung owned load before it resolves`, async t => {
    const stale = deferred(), replacement = deferred(), next = deferred();
    const f = await fixture(t, {waitForLoad:stale.promise, waitForLoads:{alpha_old:replacement.promise,main:next.promise}, waitForNew:replacement.promise});
    const box = f.w.document.getElementById('composerBox');
    try {
      f.button('alpha').click();
      for (let i=0;i<20 && !f.calls.some(c=>c[0]==='load');i++) await f.tick();
      assert.equal(box.inert,true);
      const opening = kind === 'sidebar' ? f.w.loadSession(old.session_id) : f.w.newSession();
      await new Promise(resolve=>setTimeout(resolve,80));
      assert.equal(box.inert,true,'replacement cannot accept input before its own receipt');
      assert.equal(f.button('alpha').classList.contains('hpb-pending'),true,'handoff keeps destination highlight');
      assert.match(f.w.document.querySelector('.hpb-status').textContent,/alpha/);
      replacement.release(); await opening;
      await new Promise(resolve=>setTimeout(resolve,100));
      assert.equal(box.inert,false,'healthy replacement must not wait for stale request');
      assert.equal(f.button('alpha').disabled,false);
      assert.equal(f.button('alpha').getAttribute('aria-pressed'),'true');
      assert.equal(box.classList.contains('hpb-draft-unverified'),false);
      // A third transition starts while the original Promise is unresolved.
      f.button('default').click();
      for (let i=0;i<20 && !f.calls.some(c=>c[0]==='load'&&c[1]==='main');i++) await f.tick();
      assert.equal(f.button('default').classList.contains('hpb-pending'),true);
      stale.release(); await f.tick(); await f.tick();
      assert.equal(f.button('default').classList.contains('hpb-pending'),true,'obsolete finally cannot clear the new owner');
      assert.equal(box.inert,true);
      next.release(); await new Promise(resolve=>setTimeout(resolve,100));
      assert.equal(box.inert,false);
      assert.equal(f.w.S.activeProfile,'default');
    } finally {stale.release();replacement.release();next.release();await f.tick();}
  });
}

test('a long wait explains the pause and the source pill can supersede the hung request', async t => {
  const stale=deferred(), next=deferred();
  const f=await fixture(t,{waitForLoad:stale.promise,waitForLoads:{main:next.promise}});
  try {
    f.button('alpha').click();
    for(let i=0;i<20&&!f.calls.some(c=>c[0]==='load');i++)await f.tick();
    const now=f.w.Date.now();f.w.Date.now=()=>now+6000;
    f.w.dispatchEvent(new f.w.Event('storage'));await f.tick();
    const note=f.w.document.getElementById('hpb-recovery');
    assert.equal(note.hidden,false);
    assert.match(note.textContent,/Still opening.*alpha.*Choose another conversation, start a new chat, or switch with the profile buttons above the message box/);
    assert.equal(f.button('default').disabled,false);
    assert.equal(f.w.document.getElementById('composerBox').inert,true);
    f.button('default').click();
    for(let i=0;i<20&&!f.calls.some(c=>c[0]==='load'&&c[1]==='main');i++)await f.tick();
    assert.ok(f.calls.some(c=>c[0]==='load'&&c[1]==='main'),'source pill must initiate a real reload, not merely enable itself');
    next.release();await new Promise(r=>setTimeout(r,100));
    assert.equal(f.w.document.getElementById('composerBox').inert,false);
    assert.equal(f.w.S.activeProfile,'default');
    assert.equal(note.hidden,true);
  }finally{stale.release();next.release();await f.tick();}
});

test('single-profile responses leave order, selection and other last-chat IDs intact', async t => {
  const storage = {profileOrder:['alpha','default'], selectedProfiles:['alpha','default'], 'lastSession:alpha':'alpha_old'};
  const f = await fixture(t, {isolated:true, storage});
  assert.deepEqual(Object.fromEntries(f.values), storage);
  assert.equal(f.w.document.getElementById('hermes-profile-buttons').hidden, true);
});

test('preserves hidden profile settings, prunes only missing names and throttles focus', async t => {
  const f = await fixture(t, {storage:{profileOrder:['alpha','removed','default','hidden'], selectedProfiles:['alpha','removed','default'], 'lastSession:removed':'stale', 'lastSession:hidden':'kept'}});
  assert.deepEqual([...f.values.get('profileOrder')], ['alpha','default','hidden']);
  assert.deepEqual([...f.values.get('selectedProfiles')], ['alpha','default']);
  assert.equal(f.values.get('lastSession:hidden'), 'kept');
  assert.equal(f.values.has('lastSession:removed'), false);
  for (let i=0; i<5; i++) {
    f.w.dispatchEvent(new f.w.Event('focus'));
    f.w.document.getElementById('msg').dispatchEvent(new f.w.Event('focus'));
    await f.tick();
  }
  assert.deepEqual(f.calls, [['profiles']]);
  assert.deepEqual([...f.w.document.querySelectorAll('.hpb-list button')].map(b=>b.dataset.profile), ['alpha','default']);
});
