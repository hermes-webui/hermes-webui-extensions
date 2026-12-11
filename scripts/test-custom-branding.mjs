import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM, VirtualConsole} from 'jsdom';
const source = readFileSync(process.env.BRANDING_TEST_SOURCE || new URL('../extensions/custom-branding/assets/custom-branding.js', import.meta.url), 'utf8');
const local = 'data:image/png;base64,YQ==';
const imagePath = 'branding/' + 'a'.repeat(64) + '/icon-512.png';
const effective = {active:true, name:'Team Console', icon_512:imagePath, revision:'r1'};
const state = {api_version:1, provider_available:true, can_manage:true, can_upload:true, name_supported:true,
  config:{enabled:true, instance_name:'Team Console', manages_instance_name:true, image_revision:'a'.repeat(64)}, effective};
const tick = () => new Promise(r => setTimeout(r, 30));
const wait = ms => new Promise(r => setTimeout(r, ms));
const copy = v => structuredClone(v);
let unhandled = 0;
process.on('unhandledRejection', error => { unhandled++; console.error('Unhandled rejection: '+error.message); });
const tests = [];
const test = (name, fn) => tests.push({name, fn});
const button = (w, text) => [...w.document.querySelectorAll('.hwx-branding-picker button')].find(b=>b.textContent===text || b.getAttribute('aria-label')===text);
const nameInput = w => w.document.querySelector('.hwx-branding-picker input[type=text]');
async function harness({bootstrap={api_version:1,effective}, value=state, status=200, configureAccepted=true, personalImages=true, shortTimeouts=false}={}) {
  const errors=[], reloadAttempts=[], requests=[];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e=> {
    if (e.message.includes('Not implemented: navigation')) reloadAttempts.push(e.message);
    else errors.push(e.message);
  });
  const dom = new JSDOM('<base href="/prefix/"><link rel="icon" href="native.png"><button id="configure">Configure</button><div class="app-titlebar-icon"><svg></svg></div><div class="empty-logo"><svg></svg></div>', {url:'https://example.test/prefix/session/abc', runScripts:'outside-only', pretendToBeVisual:true, virtualConsole:vc});
  const w = dom.window;
  const nativeSetTimeout = w.setTimeout.bind(w);
  if (shortTimeouts) w.setTimeout = (callback, delay, ...args) => nativeSetTimeout(
    callback, delay === 20000 || delay === 60000 ? 10 : delay, ...args
  );
  if (personalImages) {
    w.localStorage.setItem('hermes-ext-custom-branding-logo',local);
    w.localStorage.setItem('hermes-ext-custom-branding-favicon',local);
  }
  if (bootstrap!==null) w.__HERMES_INSTANCE_BRANDING__=copy(bootstrap);
  w.__HERMES_CONFIG__={csrfToken:'test-only'};
  let configure;
  w.hermesExt={register:()=>({settings:{registerConfigure:fn=>{if(!configureAccepted)return null;configure=fn;return ()=>true;}}})};
  w.confirm=()=>true;
  let reply=async()=>({status,value});
  w.fetch=async(url,options={})=>{
    requests.push({url:String(url),options});
    const result=await reply(url,options);
    if (result.response) return result.response;
    return {ok:result.status===200,status:result.status,headers:{get:()=> result.etag || '"exact-etag"'},json:async()=>copy(result.value)};
  };
  w.eval(source); await tick();
  return {w,dom,errors,reloadAttempts,requests,setReply:fn=>{reply=fn;},async open({disabledOpener=false}={}){
    const anchor=w.document.getElementById('configure');
    anchor.getBoundingClientRect=()=>({left:120,top:80,right:220,bottom:110,width:100,height:30});
    assert.equal(typeof configure,'function','Configure must always register');
    if (disabledOpener) { anchor.focus(); anchor.disabled=true; anchor.blur(); w.document.body.tabIndex=-1; w.document.body.focus(); }
    configure({opener: anchor}); await tick();
  },close(){dom.window.close();}};
}
async function use(options, fn) {const h=await harness(options);try{await fn(h);assert.deepEqual(h.errors,[]);}finally{h.close();}}
test('public bootstrap, shared priority, app prefix and Configure lifecycle',()=>use({},async({w,open})=>{
  assert.equal(w.document.querySelector('.empty-logo img').src,'https://example.test/prefix/'+imagePath);
  assert.equal(w.document.querySelector('link[rel=icon]').getAttribute('href'),'native.png');
  assert.equal(w.localStorage.getItem('hermes-ext-custom-branding-favicon'),local);
  await open(); assert.ok(nameInput(w)); assert.equal(w.document.querySelectorAll('details input').length,0);
  button(w,'Close').click(); assert.equal(w.document.querySelector('.hwx-branding-picker'),null);
}));
test('shipped core: no initial probe, direct personal controls, no dead shared section',()=>use({bootstrap:null,value:null,status:404},async({w,requests,open})=>{
  assert.equal(requests.length,0); await open();
  assert.equal(requests.length,1); assert.equal(w.document.querySelectorAll('.hwx-branding-section:not([hidden])').length,2);
  assert.equal(w.document.querySelector('details'),null);
  assert.doesNotMatch(w.document.querySelector('.hwx-branding-picker').textContent,/Shared|404|Failed to fetch|public/);
  button(w,'Remove').click(); assert.equal(w.document.querySelector('details'),null);
  assert.equal(w.localStorage.getItem('hermes-ext-custom-branding-logo'),null);
}));
for (const invalid of ['http://[','../api/status','https://evil.test/icon.png','/prefix/'+imagePath,imagePath+'?x',imagePath.replace('/icon','/../icon')]) {
  test('invalid bootstrap icon '+invalid,()=>use({bootstrap:{api_version:1,effective:{...effective,icon_512:invalid}},value:null,status:404},async({w,open})=>{
    assert.equal(w.document.querySelector('.empty-logo img').src,local);await open();
    assert.equal(nameInput(w),null);assert.ok(button(w,'Remove'));
  }));
}
for (const invalid of [[],null,{api_version:'1',effective},{api_version:1,effective:[]},{api_version:1,effective:{...effective,active:'true'}},{api_version:1,effective:{...effective,name:8}}]) {
  test('invalid bootstrap shape '+JSON.stringify(invalid),()=>use({bootstrap:invalid,status:404},async({w,open})=>{await open();assert.equal(w.document.querySelector('.empty-logo img').src,local);}));
}
const malformed=[null,[],{...state,api_version:'1'},{...state,config:[]},{...state,config:null},{...state,config:{...state.config,enabled:'true'}},{...state,config:{...state.config,instance_name:9}},{...state,config:{...state.config,manages_instance_name:1}},...['can_manage','can_upload','provider_available','name_supported'].map(k=>({...state,[k]:'true'})),{...state,effective:{...effective,icon_512:'http://['}},{...state,effective:{...effective,icon_512:'../api/status'}}];
for (const [i,value] of malformed.entries()) {
  test('GET rejects malformed state '+i+' without losing last valid projection',()=>use({},async({w,open,setReply})=>{
    await open();setReply(async()=>({status:200,value}));button(w,'Close').click();await open();
    assert.equal(w.document.querySelector('.empty-logo img').src,'https://example.test/prefix/'+imagePath);
    assert.ok(nameInput(w));assert.ok(button(w,'Retry'));
  }));
}
test('temporary error has safe Retry and retains personal controls',()=>use({bootstrap:{api_version:1,effective:{...effective,active:false}},status:503},async({w,open,setReply})=>{
  await open();assert.match(w.document.body.textContent,/Shared branding isn't available right now/);
  assert.ok(button(w,'Remove'));setReply(async()=>({status:200,value:state}));button(w,'Retry').click();await tick();assert.ok(nameInput(w));
}));
test('non-manager cache keeps unavailable warning and Retry after a failed reopen read',()=>use({},async({w,open,setReply})=>{
  let reads=0;
  setReply(async()=>++reads===1?({status:200,value:{...state,can_manage:false,can_upload:false}}):({status:503,value:null}));
  await open();assert.equal(nameInput(w),null);button(w,'Close').click();
  await open();
  assert.match(w.document.body.textContent,/Shared branding isn't available right now/);
  assert.ok(button(w,'Retry'));assert.equal(nameInput(w),null);
}));
test('non-manager sees a sentence without a disabled form or clickable brand',()=>use({value:{...state,can_manage:false,can_upload:false}},async({w,open})=>{
  await open();assert.equal(nameInput(w),null);assert.match(w.document.body.textContent,/sign in as owner/);
  assert.equal(w.document.querySelector('.app-titlebar-icon').getAttribute('role'),null);
  assert.equal(w.document.querySelector('.empty-logo').getAttribute('role'),null);
}));
test('native Configure removes empty-state trigger; personal mode still works',()=>use({bootstrap:null,status:404},async({w,open})=>{
  assert.equal(w.document.querySelector('.empty-logo').getAttribute('role'),null);await open();assert.ok(button(w,'Remove'));
}));
test('Escape stops core handler, keeps Settings, restores Configure focus and draft',()=>use({},async({w,open})=>{
  await open();nameInput(w).value='Unsaved draft';nameInput(w).dispatchEvent(new w.Event('input'));
  let coreClosed=false;w.document.addEventListener('keydown',()=>{coreClosed=true;});
  w.document.activeElement.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(coreClosed,false);assert.equal(w.document.activeElement.id,'configure');await open();assert.equal(nameInput(w).value,'Unsaved draft');
  w.document.body.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));await open();assert.equal(nameInput(w).value,'Unsaved draft');
}));
test('412 preserves draft and requires explicit refresh, never replays a mutation',()=>use({},async({w,requests,open,setReply})=>{
  await open();nameInput(w).value='My draft';nameInput(w).dispatchEvent(new w.Event('input'));
  setReply(async(_url,opts)=>({status:opts.method==='POST'?412:200,value:{...state,config:{...state.config,instance_name:'Other owner'}},etag:'"new-etag"'}));
  const before=requests.length;button(w,'Save').click();await tick();
  assert.equal(nameInput(w).value,'My draft');assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Changed elsewhere/);
  assert.equal(requests.length,before+1);assert.equal(button(w,'Save').disabled,true);
  button(w,'Refresh shared settings').click();await tick();assert.equal(nameInput(w).value,'My draft');assert.equal(button(w,'Save').disabled,false);
  button(w,'Save').click();await tick();const posts=requests.filter(r=>r.options.method==='POST');assert.equal(posts.length,2);
  assert.equal(posts[1].options.headers['If-Match'],'"new-etag"');assert.equal(JSON.parse(posts[1].options.body).instance_name,'My draft');
}));
for (const [i,value] of malformed.entries()) {
  test('POST rejects malformed canonical state '+i,()=>use({},async({w,requests,open,setReply})=>{
    await open();setReply(async()=>({status:200,value}));button(w,'Save').click();await tick();
    assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/could not be confirmed/);
    assert.equal(w.document.querySelector('.empty-logo img').src,'https://example.test/prefix/'+imagePath);
    assert.equal(requests.filter(r=>r.options.method==='POST').length,1);assert.equal(button(w,'Save').disabled,true);
  }));
}
test('Save stages image without upload then chains exact ETags and CSRF',()=>use({value:{...state,config:{...state.config,enabled:false},effective:{...effective,active:false}}},async({w,requests,open,setReply})=>{
  await open();const file=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(file,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});file.dispatchEvent(new w.Event('change'));await tick();
  assert.equal(requests.filter(r=>r.options.method==='POST').length,0);
  const enable=w.document.querySelector('[data-shared-enabled]');enable.checked=true;enable.dispatchEvent(new w.Event('change'));
  let count=0;setReply(async()=>({status:200,value:state,etag:'"step-'+(++count)+'"'}));
  button(w,'Save').click();await tick();const posts=requests.filter(r=>r.options.method==='POST');assert.equal(posts.length,2);
  assert.equal(posts[0].url,'https://example.test/prefix/api/instance-branding/image');assert.equal(posts[0].options.headers['If-Match'],'"exact-etag"');
  assert.equal(posts[1].options.headers['If-Match'],'"step-1"');assert.equal(posts[1].options.headers['X-Hermes-CSRF-Token'],'test-only');
  assert.deepEqual(JSON.parse(posts[1].options.body),{instance_name:'Team Console',manages_instance_name:true,enabled:true});
}));
test('Configure uses disabled opener geometry and focus stays in the picker through pending Save',()=>use({},async({w,open,setReply})=>{
  await open({disabledOpener:true});
  const picker=w.document.querySelector('.hwx-branding-picker');
  assert.equal(picker.style.left,'120px'); assert.equal(picker.style.top,'116px');
  assert.equal(w.document.activeElement.id,'hwxSharedName');
  const upload=button(w,'Upload…');
  upload.click();
  w.document.body.focus();
  const file=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(file,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});
  file.dispatchEvent(new w.Event('change'));
  assert.equal(w.document.activeElement.dataset.focusKey,'shared-image-upload');
  nameInput(w).value='Pending draft'; nameInput(w).dispatchEvent(new w.Event('input'));
  let finish;
  setReply(()=>new Promise(resolve=>{finish=resolve;}));
  w.document.body.focus(); // Model mouse activation in engines that do not focus the button.
  button(w,'Save').click(); await tick();
  assert.equal(w.document.activeElement,w.document.querySelector('.hwx-branding-picker'));
  for (const key of ['Enter',' ']) {
    w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    assert.ok(w.document.querySelector('.hwx-branding-picker'));
  }
  assert.ok(w.document.querySelector('.hwx-branding-picker'));
  assert.equal(button(w,'Close').disabled,false);
  finish({status:412,value:state}); await tick();
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Changed elsewhere/);
  assert.ok(w.document.querySelector('.hwx-branding-picker'));
  assert.equal(nameInput(w).value,'Pending draft');
  const trigger=w.document.getElementById('configure');
  let anchorLeft=120;
  trigger.getBoundingClientRect=()=>({left:anchorLeft,top:80,right:anchorLeft+100,bottom:110,width:100,height:30});
  Object.defineProperty(picker,'offsetWidth',{configurable:true,get:()=>360});
  const viewport=(width,height)=>{
    Object.defineProperty(w,'innerWidth',{configurable:true,value:width});
    Object.defineProperty(w,'innerHeight',{configurable:true,value:height});
  };
  viewport(390,664); w.dispatchEvent(new w.Event('resize')); await wait(650);
  assert.equal(picker.style.left,'22px'); // 360px popover clamped inside 390px viewport.
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Changed elsewhere/);
  assert.equal(nameInput(w).value,'Pending draft');
  viewport(1440,900); w.dispatchEvent(new w.Event('resize'));
  setTimeout(()=>{anchorLeft=1037.5;},120); await wait(650);
  assert.equal(picker.style.left,'1037.5px');
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Changed elsewhere/);
  assert.equal(nameInput(w).value,'Pending draft');
  viewport(390,664); w.dispatchEvent(new w.Event('resize'));
  setTimeout(()=>{anchorLeft=10;},120); await wait(650);
  assert.equal(picker.style.left,'10px');
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Changed elsewhere/);
  assert.equal(nameInput(w).value,'Pending draft');
  trigger.disabled=false;
  button(w,'Close').click(); assert.equal(w.document.activeElement,trigger);
}));
test('personal Remove rebuild restores focus to that section Upload control',()=>use({bootstrap:null,value:null,status:404},async({w,open})=>{
  await open();
  const remove=button(w,'Remove'); assert.equal(remove.dataset.focusKey,'personal-logo-remove');
  remove.focus(); remove.click();
  assert.equal(w.document.activeElement.dataset.focusKey,'personal-logo-upload');
  assert.equal(w.document.querySelectorAll('.hwx-branding-personal-heading').length,0);
}));
test('targeted editor copy has one recovery action, distinct image labels and Reset reload warning',()=>use({value:{...state,config:{...state.config,enabled:false},effective:{...effective,active:false}}},async({w,open,setReply})=>{
  await open();
  assert.match(w.document.querySelector('.hwx-branding-preview-row').textContent,/Shared image:/);
  assert.equal(w.document.querySelectorAll('.hwx-branding-checkbox-row').length,2);
  assert.ok(button(w,'Save').classList.contains('hwx-branding-btn--primary'));
  assert.ok(w.document.querySelector('.hwx-branding-destructive'));
  assert.ok(w.document.querySelector('.hwx-branding-personal-heading'));
  for (const label of ['Upload shared image','Change personal logo','Change personal favicon']) assert.ok(button(w,label));
  assert.match(w.document.querySelector('.hwx-branding-picker').textContent,/reloads this page/i);
  let confirmation=''; w.confirm=message=>{confirmation=message;return false;};
  button(w,'Reset shared branding…').click();
  assert.match(confirmation,/The page will reload/);
  button(w,'Close').click(); setReply(async()=>{throw new Error('offline');}); await open();
  assert.equal([...w.document.querySelectorAll('.hwx-branding-picker button')].filter(b=>b.textContent==='Retry'||b.textContent==='Refresh shared settings').length,1);
}));
test('empty personal-image state has distinct Upload labels',()=>use({
  personalImages:false,
  value:{...state,config:{...state.config,enabled:false},effective:{...effective,active:false}}
},async({w,open})=>{
  await open();
  assert.ok(button(w,'Upload shared image'));
  assert.ok(button(w,'Upload personal logo'));
  assert.ok(button(w,'Upload personal favicon'));
  assert.equal(button(w,'Change personal logo'),undefined);
  assert.equal(button(w,'Change personal favicon'),undefined);
}));
test('missing normalizer disables upload only; missing provider still permits disable/reset',()=>use({value:{...state,can_upload:false}},async({w,open})=>{
  await open();assert.equal(button(w,'Save').disabled,false);assert.equal(w.document.querySelector('[data-shared-image]').disabled,true);
}));
test('transport errors stay private and Retry recovers',()=>use({},async({w,open,setReply})=>{
  await open();setReply(async()=>{throw new Error('Failed to fetch private transport detail');});
  button(w,'Close').click();await open();
  assert.ok(button(w,'Retry'));assert.doesNotMatch(w.document.body.textContent,/Failed to fetch|private transport/);
  setReply(async()=>({status:200,value:state}));button(w,'Retry').click();await tick();assert.equal(button(w,'Save').disabled,false);
}));
test('cancelled activation sends neither the staged image nor the patch',()=>use({value:{...state,config:{...state.config,enabled:false},effective:{...effective,active:false}}},async({w,open,requests})=>{
  await open();const enable=w.document.querySelector('[data-shared-enabled]');enable.checked=true;enable.dispatchEvent(new w.Event('change'));
  w.confirm=()=>false;button(w,'Save').click();await tick();assert.equal(requests.filter(r=>r.options.method==='POST').length,0);
}));
test('save timeout aborts a pending fetch, invalidates the ETag and retains the draft',()=>use({shortTimeouts:true},async({w,open,setReply})=>{
  await open();nameInput(w).value='Timed draft';nameInput(w).dispatchEvent(new w.Event('input'));
  let signal;
  setReply((url,options)=>new Promise((resolve,reject)=>{
    signal=options.signal;
    signal.addEventListener('abort',()=>reject(new w.DOMException('Aborted','AbortError')),{once:true});
  }));
  button(w,'Save').click();await wait(35);
  assert.equal(signal.aborted,true);
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Save could not be confirmed/);
  assert.equal(nameInput(w).value,'Timed draft');
  assert.ok(button(w,'Refresh shared settings'));
  const status=w.document.querySelector('.hwx-branding-save-status');
  assert.equal(status.getAttribute('role'),'status');assert.equal(status.getAttribute('aria-live'),'polite');
  assert.equal(status.isConnected,true);
  assert.equal(w.document.querySelectorAll('.hwx-branding-save-status').length,1);
  const statusUpdates=[], removedStatus=[];
  const observer=new w.MutationObserver(records=>records.forEach(record=>{
    if(record.target===status)statusUpdates.push(status.isConnected);
    if([...record.removedNodes].some(node=>node===status||node.contains?.(status)))removedStatus.push(true);
  }));
  observer.observe(w.document.querySelector('.hwx-branding-picker'),{childList:true,subtree:true,characterData:true});
  setReply(async(_url,options)=>{
    assert.equal(options.method,undefined,'recovery must perform a read, not replay the timed-out mutation');
    return {status:200,value:state,etag:'"after-timeout"'};
  });
  button(w,'Refresh shared settings').click();await tick();
  assert.match(status.textContent,/earlier change may already be live/);
  assert.equal(w.document.querySelector('.hwx-branding-save-status'),status,'the live region node must persist across picker rebuilds');
  assert.equal(status.isConnected,true);assert.ok(statusUpdates.length>0&&statusUpdates.every(Boolean));
  assert.deepEqual(removedStatus,[]);observer.disconnect();
}));
test('save timeout also covers a response body that never finishes',()=>use({shortTimeouts:true},async({w,open,setReply})=>{
  await open();nameInput(w).value='Body draft';nameInput(w).dispatchEvent(new w.Event('input'));
  let signal;
  setReply((url,options)=>{
    signal=options.signal;
    return {response:{ok:true,status:200,headers:{get:()=> '"new-etag"'},json:()=>new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(new w.DOMException('Aborted','AbortError')),{once:true});
    })}};
  });
  button(w,'Save').click();await wait(35);
  assert.equal(signal.aborted,true);
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Save could not be confirmed/);
  assert.equal(nameInput(w).value,'Body draft');
  assert.ok(button(w,'Refresh shared settings'));
}));
test('image timeout keeps the selected image draft and does not retry it',()=>use({shortTimeouts:true},async({w,open,setReply,requests})=>{
  await open();
  const input=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(input,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});
  input.dispatchEvent(new w.Event('change'));
  let signal;
  setReply((url,options)=>{
    signal=options.signal;
    return {response:{ok:true,status:200,headers:{get:()=> '"new-etag"'},json:()=>new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(new w.DOMException('Aborted','AbortError')),{once:true});
    })}};
  });
  button(w,'Save').click();await wait(35);
  assert.equal(signal.aborted,true);
  assert.equal(requests.filter(r=>r.options.method==='POST'&&r.url.endsWith('/image')).length,1);
  assert.match(w.document.querySelector('.hwx-branding-preview-row').textContent,/Image ready to save/);
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Save could not be confirmed/);
}));
for (const closeBy of ['button','escape']) test(`closing by ${closeBy} ignores a valid late fetch response without posting metadata or reloading`,()=>use({},async({w,open,requests,reloadAttempts,setReply})=>{
  await open();
  const input=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(input,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});
  input.dispatchEvent(new w.Event('change'));
  let signal, finish;
  setReply((url,options)=>new Promise(resolve=>{signal=options.signal;finish=resolve;}));
  button(w,'Save').click();await tick();
  assert.equal(signal.aborted,false);
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  if (closeBy==='button') button(w,'Close').click();
  else w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(w.document.querySelector('.hwx-branding-picker'),null);
  assert.equal(signal.aborted,true);
  finish({response:{ok:true,status:200,headers:{get:()=> '"late-image"'},json:async()=>copy(state)}});
  await tick();
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  assert.equal(reloadAttempts.length,0);
}));
test('cancelled save outcome is disclosed after refresh and old cleanup cannot clear a newer write',()=>use({},async({w,open,requests,reloadAttempts,setReply})=>{
  await open();
  const pending=[];
  setReply((url,options)=>{
    if(options.method!=='POST')return {status:200,value:state,etag:'"fresh-etag"'};
    return new Promise(resolve=>pending.push({url,options,resolve}));
  });
  button(w,'Save').click();await tick();
  const first=pending[0];assert.ok(first);
  const firstSignal=first.options.signal;
  button(w,'Close').click();assert.equal(firstSignal.aborted,true);
  await open();
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/earlier change may already be live/);
  button(w,'Save').click();await tick();
  const second=pending[1];assert.ok(second);
  first.resolve({status:200,value:state,etag:'"late-first"'});await tick();
  assert.equal(button(w,'Save').disabled,true,'settling the cancelled write must not clear the new write busy state');
  const secondSignal=second.options.signal;
  button(w,'Close').click();assert.equal(secondSignal.aborted,true,'the active write must still be cancellable');
  second.resolve({status:200,value:state,etag:'"late-second"'});await tick();
  assert.equal(reloadAttempts.length,0,'a late result from the new cancelled write must not reload');
  assert.equal(requests.filter(r=>r.options.method==='POST').length,2);
}));
test('cancel outcome remains visible when refresh fails, then updates on Retry',()=>use({},async({w,open,setReply})=>{
  await open();let finish;
  setReply((url,options)=>options.method==='POST'?new Promise(resolve=>{finish=resolve;}):Promise.reject(new Error('offline')));
  button(w,'Save').click();await tick();button(w,'Close').click();
  await open();
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Closed before the change was confirmed\. It may already be live\./);
  assert.ok(button(w,'Retry'));
  setReply((url,options)=>options.method==='POST'?new Promise(resolve=>{finish=resolve;}):({status:200,value:state,etag:'"fresh-etag"'}));
  button(w,'Retry').click();await tick();
  assert.equal(w.document.querySelector('.hwx-branding-save-status').textContent,'Settings refreshed. Your earlier change may already be live. Your draft is kept; review it before saving.');
  finish({status:200,value:state,etag:'"late-etag"'});await tick();
}));
test('recovery follows status; disabled Save is excluded from active tab stops after 412',()=>use({},async({w,open,setReply})=>{
  await open();let finish;
  setReply((url,options)=>options.method==='POST'?({status:412,value:state}):new Promise(resolve=>{finish=resolve;}));
  button(w,'Save').click();await tick();
  const status=w.document.querySelector('.hwx-branding-save-status');
  const recovery=button(w,'Refresh shared settings');
  const section=recovery.closest('.hwx-branding-section--shared');
  const save=button(w,'Save');
  assert.ok(section);
  assert.equal(status.parentElement,section);
  assert.ok(save.compareDocumentPosition(status)&w.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(status.compareDocumentPosition(recovery)&w.Node.DOCUMENT_POSITION_FOLLOWING);
  const close=button(w,'Close');
  assert.equal(save.disabled,true);
  assert.equal(recovery.disabled,false);
  const tabStops=[...w.document.querySelectorAll('.hwx-branding-picker button:not(:disabled), .hwx-branding-picker input:not(:disabled)')];
  assert.deepEqual(tabStops,[close,recovery],'only Close precedes recovery in the active tab order after 412');
  recovery.focus();recovery.click();await tick();
  assert.equal(button(w,'Refreshing…').disabled,false);
  finish({status:200,value:state,etag:'"recovered"'});await tick();
  assert.equal(button(w,'Save').disabled,false);
}));
test('outside click during a pending mutation keeps the picker and its operation active',()=>use({},async({w,open,requests,setReply})=>{
  await open();let finish;
  setReply((url,options)=>options.method==='POST'?new Promise(resolve=>{finish=resolve;}):({status:200,value:state,etag:'"fresh"'}));
  button(w,'Save').click();await tick();
  const picker=w.document.querySelector('.hwx-branding-picker');
  w.document.body.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));
  assert.equal(w.document.querySelector('.hwx-branding-picker'),picker);
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  finish({status:412,value:state});await tick();
  assert.equal(w.document.querySelector('.hwx-branding-picker'),picker);
}));
test('closing invalidates a pending shared read and the next open obtains a fresh ETag',()=>use({},async({w,open,requests,setReply})=>{
  let finish, reads=0;
  setReply((url,options)=>{
    if(options.method==='POST')return {status:200,value:state,etag:'"write"'};
    reads++;
    return reads===1?new Promise(resolve=>{finish=resolve;}):({status:200,value:state,etag:'"fresh-after-close"'});
  });
  await open();assert.equal(reads,1);
  button(w,'Close').click();
  finish({status:200,value:state,etag:'"stale-after-close"'});await tick();
  await open();assert.equal(reads,2);
  button(w,'Save').click();await tick();
  const post=requests.find(r=>r.options.method==='POST');
  assert.equal(post.options.headers['If-Match'],'"fresh-after-close"');
}));
test('missing ETag blocks Save, Disable and Reset mutations',()=>use({value:{...state,provider_available:false,can_upload:false}},async({w,open,requests,setReply})=>{
  await open();setReply(async()=>{throw new Error('offline');});
  button(w,'Close').click();await open();assert.ok(button(w,'Retry'));
  button(w,'Retry').click();await tick();
  assert.equal(button(w,'Save').disabled,true);
  assert.equal(button(w,'Disable sharing').disabled,true);
  assert.equal(button(w,'Reset shared branding…').disabled,true);
  const writes=requests.filter(r=>r.options.method==='POST');assert.equal(writes.length,0);
}));
test('closing after image confirmation explains the partial unknown outcome',()=>use({},async({w,open,requests,setReply})=>{
  await open();
  const input=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(input,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});
  input.dispatchEvent(new w.Event('change'));
  let finishMetadata,finishRefresh;
  setReply((url,options)=>{
    if(options.method!=='POST')return new Promise(resolve=>{finishRefresh=resolve;});
    if(String(url).endsWith('/image'))return {status:200,value:state,etag:'"image-etag"'};
    return new Promise(resolve=>{finishMetadata=resolve;});
  });
  button(w,'Save').click();await tick();await tick();
  assert.equal(requests.filter(r=>r.options.method==='POST'&&r.url.endsWith('/image')).length,1);
  assert.equal(typeof finishMetadata,'function');
  button(w,'Close').click();
  await open();
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Image saved\. Closed before the other changes were confirmed; they may already be live\./);
  finishRefresh({status:200,value:state,etag:'"fresh-etag"'});await tick();
  assert.equal(w.document.querySelector('.hwx-branding-save-status').textContent,'Settings refreshed. Your earlier change may already be live. Your draft is kept; review it before saving.');
  finishMetadata({status:200,value:state,etag:'"late-etag"'});await tick();
  assert.equal(w.document.querySelector('.hwx-branding-picker')!==null,true);
}));
for (const closeBy of ['button','escape']) test(`closing by ${closeBy} never reloads after a valid late metadata response`,()=>use({},async({w,open,requests,reloadAttempts,setReply})=>{
  await open();
  let signal, finish;
  setReply((url,options)=>new Promise(resolve=>{signal=options.signal;finish=resolve;}));
  button(w,'Save').click();await tick();
  assert.equal(signal.aborted,false);
  if (closeBy==='button') button(w,'Close').click();
  else w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  finish({response:{ok:true,status:200,headers:{get:()=> '"late-metadata"'},json:async()=>copy(state)}});
  await tick();
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  assert.equal(reloadAttempts.length,0);
}));
for (const closeBy of ['button','escape']) test(`closing by ${closeBy} ignores a valid late response body without posting metadata or reloading`,()=>use({},async({w,open,requests,reloadAttempts,setReply})=>{
  await open();
  const input=w.document.querySelector('[data-shared-image]');
  Object.defineProperty(input,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});
  input.dispatchEvent(new w.Event('change'));
  let signal, finishBody;
  setReply((url,options)=>{
    signal=options.signal;
    return {response:{ok:true,status:200,headers:{get:()=> '"late-body"'},json:()=>new Promise(resolve=>{finishBody=resolve;})}};
  });
  button(w,'Save').click();await tick();
  assert.equal(typeof finishBody,'function');
  assert.equal(signal.aborted,false);
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  if (closeBy==='button') button(w,'Close').click();
  else w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(w.document.querySelector('.hwx-branding-picker'),null);
  assert.equal(signal.aborted,true);
  finishBody(copy(state));
  await tick();
  assert.equal(requests.filter(r=>r.options.method==='POST').length,1);
  assert.equal(reloadAttempts.length,0);
}));
test('partial image success keeps draft, reports the result, never uploads it again',()=>use({},async({w,open,requests,setReply})=>{
  await open();nameInput(w).value='Retained name';nameInput(w).dispatchEvent(new w.Event('input'));
  const input=w.document.querySelector('[data-shared-image]');Object.defineProperty(input,'files',{value:[new w.File(['png'],'shared.png',{type:'image/png'})]});input.dispatchEvent(new w.Event('change'));
  setReply(async(url,opts)=>({status:opts.method==='POST'&&!String(url).endsWith('/image')?412:200,value:state,etag:'"canonical-image"'}));
  button(w,'Save').click();await tick();assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/Image saved;.*Changed elsewhere/);
  assert.equal(nameInput(w).value,'Retained name');button(w,'Refresh shared settings').click();await tick();
  button(w,'Save').click();await tick();assert.equal(requests.filter(r=>r.options.method==='POST'&&r.url.endsWith('/image')).length,1);
}));
test('provider unavailable still permits explicit disable and reset',()=>use({value:{...state,provider_available:false,can_upload:false,effective:{...effective,active:false,icon_512:null}}},async({w,open,requests})=>{
  await open();assert.equal(nameInput(w).disabled,true);assert.equal(button(w,'Disable sharing').disabled,false);
  assert.equal(button(w,'Reset shared branding…').disabled,false);
  let confirmation='';w.confirm=message=>{confirmation=message;return true;};
  button(w,'Disable sharing').click();await tick();assert.match(confirmation,/page will reload/i);
  assert.deepEqual(JSON.parse(requests.find(r=>r.options.method==='POST').options.body),{enabled:false});
}));
test('Disable reports Saving while pending and an uncertain result after close',()=>use({value:{...state,provider_available:false,can_upload:false}},async({w,open,setReply})=>{
  await open();let finish;
  setReply((url,options)=>options.method==='POST'?new Promise(resolve=>{finish=resolve;}):({status:200,value:state,etag:'"fresh-etag"'}));
  button(w,'Disable sharing').click();await tick();
  assert.equal(w.document.querySelector('.hwx-branding-save-status').textContent,'Saving…');
  button(w,'Close').click();await open();
  assert.match(w.document.querySelector('.hwx-branding-save-status').textContent,/earlier change may already be live/);
  finish({status:200,value:state,etag:'"late-etag"'});await tick();
  assert.doesNotMatch(w.document.querySelector('.hwx-branding-save-status').textContent,/Saving…/);
}));
test('personal disclosure uses plain text without a missing disclosure marker',()=>use({},async({w,open})=>{
  await open();assert.equal(w.document.querySelector('details'),null);
  assert.match(w.document.querySelector('.hwx-branding-personal-note').textContent,/paused while sharing is active/);
}));
test('untouched defaults follow a fresh read; typed drafts survive it',()=>use({},async({w,open,setReply})=>{
  await open();button(w,'Close').click();setReply(async()=>({status:200,value:{...state,config:{...state.config,instance_name:'Fresh name'}}}));
  await open();assert.equal(nameInput(w).value,'Fresh name');
  nameInput(w).value='Typed';nameInput(w).dispatchEvent(new w.Event('input'));button(w,'Close').click();await open();assert.equal(nameInput(w).value,'Typed');
}));
test('failed native registration preserves the legacy personal picker',()=>use({bootstrap:null,status:404,configureAccepted:false},async({w})=>{
  const logo=w.document.querySelector('.empty-logo');assert.equal(logo.getAttribute('role'),'button');logo.click();await tick();
  assert.ok(button(w,'Remove'));assert.equal(w.document.querySelector('details'),null);
}));
let failures=0;
for(const {name,fn} of tests){try{await fn();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name+'\n'+error.stack);}}
assert.equal(unhandled,0,'No unhandled asynchronous rejection is allowed');
assert.equal(failures,0,`${failures}/${tests.length} behavioral cases failed`);
console.log(`Custom Branding: ${tests.length} behavioral cases passed`);
