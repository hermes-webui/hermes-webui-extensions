import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { clearTimeout, setTimeout } from 'node:timers';
import { setImmediate as flush } from 'node:timers/promises';
import { highlight } from './control-tower-thought-rules.mjs';

const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom');
const entry = new URL('../extensions/control-tower/', import.meta.url);
const read = name => readFileSync(new URL(name, entry), 'utf8');
const meta = JSON.parse(read('extension.json'));
const [manifest] = JSON.parse(read('manifest.json')).extensions;
// Local replay only: set CONTROL_TOWER_ASSET to a trusted asset from local Git history.
// Leave it unset to verify the shipped asset; CI must always use the shipped asset.
const override = process.env.CONTROL_TOWER_ASSET;
if (process.env.CI !== undefined && override !== undefined) {
  throw new Error('CONTROL_TOWER_ASSET is for local replay only; unset it in CI');
}
const asset = override ? readFileSync(override, 'utf8') : read('assets/control-tower.js');

test('read-only dashboard declares aligned scoped settings and no write effects', () => {
  assert.deepEqual(meta.settings_schema, manifest.settings_schema);
  assert.deepEqual(meta.permissions.webui_api.write, []);
  assert.deepEqual(manifest.permissions.webui_api.write, []);
  assert.equal(meta.settings_schema.find(x => x.key === 'card_order').default, 'model,agents,thoughts');
  assert.ok(meta.settings_schema.every(x => x.label && x.description));
});

test('shipped asset has no chat-write, draft-write or native approval button binding', () => {
  assert.doesNotMatch(read('assets/control-tower.js'), /approvalBtnOnce|\/api\/chat\/start|\/api\/session\/draft/);
});

test('thought reference is not listed as a shipped script', () => {
  assert.ok(!meta.assets.scripts.some(name => name.includes('thought-rules')));
  assert.ok(!manifest.scripts.some(name => name.includes('thought-rules')));
});

const SID = 'current-chat';
const LIST = '/api/sessions?exclude_hidden=1';
const STATUS = '/api/extensions/status';
const row = (id, parent = SID, extra = {}) => ({
  session_id: id, parent_session_id: parent, profile: 'default', source_tag: 'subagent', title: id, ...extra,
});
const list = (sessions = [], active_profile = 'default') => ({ active_profile, sessions });
const response = body => ({ ok: true, json: async () => body });
const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};

function fakeClock(w) {
  let now = 0, next = 1;
  const epoch = 1700000000000, jobs = new Map(), NativeDate = w.Date;
  w.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [epoch + now])); }
    static now() { return epoch + now; }
  };
  Object.defineProperty(w.performance, 'now', { value: () => now });
  const schedule = (fn, delay, interval = 0) => {
    const id = next++;
    jobs.set(id, { fn, at: now + Number(delay || 0), interval });
    return id;
  };
  w.setTimeout = (fn, ms) => schedule(fn, ms);
  w.setInterval = (fn, ms) => schedule(fn, Math.max(1, ms), Math.max(1, ms));
  w.requestAnimationFrame = fn => schedule(() => fn(now), 1);
  w.clearTimeout = w.clearInterval = w.cancelAnimationFrame = id => jobs.delete(id);
  return async (ms = 0) => {
    await flush(); // Drain promises and MutationObserver delivery, not wall time.
    const end = now + ms;
    for (let steps = 0; ; steps++) {
      const due = [...jobs].filter(([, job]) => job.at <= end)
        .sort(([a, x], [b, y]) => x.at - y.at || a - b)[0];
      if (!due) break;
      assert.ok(steps < 1_000, `fake clock exceeded 1,000 callbacks in tick(${ms}) at ${now}ms`);
      const [id, job] = due;
      now = job.at;
      if (job.interval) job.at += job.interval;
      else jobs.delete(id);
      job.fn();
      await flush();
    }
    now = end;
  };
}

// Minimal Core contract from the reviewed baseline (c9ee242ccbd9). Both
// composer anchors are present so the old asset reaches the same scenarios.
async function harness(t, { settings = {}, chat = {}, fetchList = () => response(list()) } = {}) {
  const errors = [], unexpected = [], requests = [];
  const console = new VirtualConsole();
  console.on('jsdomError', error => errors.push(error));
  const { window: w } = new JSDOM(`<!doctype html><div class="layout"><main class="main"><div id="mainChat">
    <div id="approvalCard"><span id="approvalHeading">Approval</span>
      <button id="approvalBtnOnce">Allow once</button><button id="approvalBtnDeny">Deny</button></div>
    <div id="clarifyCard"><span id="clarifyHeading">Clarify</span><input id="clarifyInput"></div>
    <div class="composer-box"><textarea id="msg"></textarea>
      <div class="composer-footer"><button id="composerMobileConfigBtn">Configure</button></div></div>
  </div></main></div>`, { url: 'https://example.test/', runScripts: 'outside-only', virtualConsole: console });
  const d = w.document, query = selector => d.querySelector(selector);
  t.after(() => {
    w.close();
    assert.deepEqual(errors, [], 'no uncaught DOM handler errors');
    assert.deepEqual(unexpected, [], 'only allowlisted read requests');
  });
  if (d.readyState === 'loading') {
    await new Promise((resolve, reject) => {
      const deadline = setTimeout(() => reject(new Error('jsdom DOMContentLoaded did not fire within 2 seconds')), 2_000);
      d.addEventListener('DOMContentLoaded', () => { clearTimeout(deadline); resolve(); }, { once: true });
    });
  }
  const tick = fakeClock(w);
  let hidden = false;
  Object.defineProperty(d, 'hidden', { get: () => hidden });
  // jsdom does not calculate layout; declare the chat visible and use desktop mode.
  query('#mainChat').getClientRects = () => [{ width: 900, height: 700 }];
  w.matchMedia = () => Object.assign(new w.EventTarget(), { matches: false });
  w.HTMLElement.prototype.scrollIntoView = () => {};
  // jsdom does not implement dialog.close(); the desktop dialog is never open.
  w.HTMLDialogElement.prototype.close ??= function () { this.removeAttribute('open'); };
  const events = new Map(), storage = new Map();
  w.hermesExt = { register(id) {
    assert.equal(id, 'control-tower');
    return {
      settings: { supported: true, values: { model: true, ...settings } },
      storage: { get: (key, fallback) => storage.get(key) ?? fallback, set: (key, value) => !!storage.set(key, value) },
      events: { on(name, cb) { events.set(name, cb); return () => events.delete(name); } },
    };
  } };
  w.S = { session: { session_id: SID, profile: 'default' }, activeProfile: 'default', activeProfileIsDefault: true, messages: [], ...chat };
  w.INFLIGHT = {};
  w.LIVE_STREAMS = {};
  w._approvalPendingBySession = new Map();
  w._clarifyPendingBySession = new Map();
  w.fetch = async (url, options) => {
    if ((options?.method ?? 'GET') === 'GET') {
      if (url === STATUS) return response({ extensions: [{ id: 'control-tower', effective_enabled: true }] });
      if (url === LIST) {
        requests.push(options.signal);
        return fetchList(options.signal);
      }
    }
    unexpected.push([url, options?.method]);
    throw new Error(`Unexpected fetch: ${url}`);
  };
  const lifecycle = (name, streamId, sessionId = w.S.session.session_id) => events.get(name)({ streamId, sessionId });
  w.eval(asset);
  await tick();
  const launcher = query('.ct-launch');
  assert.ok(launcher, 'asset registered and mounted its launcher');
  return {
    w, d, query, tick, requests, launcher, lifecycle,
    async open() { launcher.focus(); launcher.click(); await tick(); assert.ok(query('#ct-panel')); },
    async wake() { d.body.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(1); },
    async visibility(value) { hidden = value; d.dispatchEvent(new w.Event('visibilitychange')); await tick(1); },
    key(node, key, { type = 'keydown', isComposing = false } = {}) {
      const event = new w.KeyboardEvent(type, { key, bubbles: true, cancelable: true, isComposing });
      node.dispatchEvent(event);
      return event;
    },
    start(streamId = 'turn') {
      const sid = w.S.session.session_id, source = new w.EventTarget();
      Object.assign(w.S, { activeStreamId: streamId, busy: true });
      w.INFLIGHT[sid] = { streamId };
      w.LIVE_STREAMS[sid] = { streamId, source };
      lifecycle('turn:start', streamId);
      return source;
    },
    emit(source, type, payload) { source.dispatchEvent(new w.MessageEvent(type, { data: JSON.stringify(payload) })); },
  };
}

function showPrompt(h, kind) {
  h.query(`#${kind}Card`).classList.add('visible');
  h.w[kind === 'approval' ? '_approvalPendingBySession' : '_clarifyPendingBySession'].set(SID, {});
}

async function jump(h, kind) {
  showPrompt(h, kind);
  await h.wake();
  const button = h.query('.ct-prompt-jump');
  assert.equal(button.hidden, false);
  assert.equal(button.textContent, `Needs you · ${kind === 'approval' ? 'approval' : 'question'}`);
  button.focus();
  button.click();
}

// jsdom does not synthesize button clicks or insert text from keyboard events.
// Check cancellation and delivery to a native-side delegated listener instead.
function nativeKeys(h, node, keys, options = {}) {
  const delivered = [];
  const observe = event => { if (event.target === node) delivered.push(event.key); };
  const type = options.type ?? 'keydown';
  h.d.addEventListener(type, observe);
  try {
    node.focus();
    for (const key of keys) assert.equal(h.key(node, key, options).defaultPrevented, false, `${node.id}: ${JSON.stringify(key)} ${type} must not be canceled`);
    assert.deepEqual(delivered, keys, 'keys reach the Core-side listener');
  } finally {
    h.d.removeEventListener(type, observe);
  }
}

for (const [kind, selectors, keys] of [
  ['approval', ['#approvalBtnOnce', '#approvalBtnDeny'], ['Enter', ' ']],
  ['clarify', ['#clarifyInput'], [' ']],
]) {
  const check = h => {
    for (const selector of selectors) for (const type of ['keydown', 'keyup']) nativeKeys(h, h.query(selector), keys, { type });
  };
  test(`${kind} keys reach the Core-side listener uncanceled after the prompt jump`, async t => {
    const h = await harness(t);
    await h.open();
    check(h); // Positive control before Tower jumps.
    await jump(h, kind);
    check(h);
  });
  test(`${kind} keys reach the Core-side listener uncanceled on a later prompt after closing Tower`, async t => {
    const h = await harness(t);
    await h.open();
    await jump(h, kind);
    h.query('.ct-close').click();
    assert.equal(h.query('#ct-panel'), null);
    // Core reuses the same card for another pending item.
    h.query(`#${kind}Card`).classList.remove('visible');
    h.w[kind === 'approval' ? '_approvalPendingBySession' : '_clarifyPendingBySession'].delete(SID);
    await h.wake();
    showPrompt(h, kind);
    check(h);
  });
}

test('prompt jump focuses only the passive span and contains its activation keys', async t => {
  const h = await harness(t);
  await h.open();
  await jump(h, 'approval');
  const heading = h.query('#approvalHeading');
  assert.equal(h.d.activeElement.id, heading.id, 'passive label receives focus, not the card');
  const seen = [];
  for (const type of ['keydown', 'keyup', 'click']) h.d.addEventListener(type, event => seen.push(event.type));
  for (const type of ['keydown', 'keyup']) {
    for (const key of ['Enter', ' ']) assert.equal(h.key(heading, key, { type }).defaultPrevented, true);
  }
  assert.deepEqual(seen, [], 'no delegated key or click event was observed in the fixture');
});

test('composing keys still reach Core after the clarify jump', async t => {
  const h = await harness(t);
  await h.open();
  await jump(h, 'clarify');
  nativeKeys(h, h.query('#clarifyInput'), ['Enter', ' '], { isComposing: true });
});

test('closing Tower restores the temporary prompt focus attribute', async t => {
  const h = await harness(t);
  const heading = h.query('#approvalHeading');
  heading.tabIndex = 3;
  await h.open();
  await jump(h, 'approval');
  h.query('.ct-close').click();
  assert.equal(h.query('#approvalCard').getAttribute('tabindex'), null, 'native card must not retain a focus hook');
  assert.equal(heading.getAttribute('tabindex'), '3');
  nativeKeys(h, heading, ['Enter', ' ']);
});

const agents = (h, title) => [...h.d.querySelectorAll('.ct-agent:not([disabled])')]
  .filter(node => !title || node.getAttribute('aria-label').endsWith(` · ${title}`));
const summary = h => h.query('.ct-agent-head-summary').textContent;

test('renamed root can monitor a default-tagged chat and its delegated rows', async t => {
  const h = await harness(t, {
    settings: { agents: true }, chat: { activeProfile: 'Renamed', activeProfileIsDefault: true },
    fetchList: () => response(list([row('root child'), row('foreign child', SID, { profile: 'named' })], 'Renamed')),
  });
  await h.open();
  await h.wake();
  assert.equal(agents(h, 'root child').length, 1, 'default-tagged root child is visible');
  assert.equal(agents(h, 'foreign child').length, 0);
});

test('a named non-root profile does not adopt the default-tagged chat', async t => {
  const h = await harness(t, { settings: { agents: true }, chat: { activeProfile: 'named', activeProfileIsDefault: false } });
  await h.open();
  assert.equal(h.query('.ct-status-text').textContent, 'Open a chat in the active profile');
  assert.equal(h.requests.length, 0);
});

test('agent state reflects records and WebUI streaming, not outcomes or estimated progress', async t => {
  const h = await harness(t, { settings: { agents: true }, fetchList: () => response(list([
    row('quiet'), row('stream', SID, { is_streaming: true, message_count: 8 }),
    // Deliberately include unsupported fields; even if present they are not authoritative.
    row('ended', SID, { ended_at: 12 }), row('claimed failure', SID, { end_reason: 'failed' }),
  ])) });
  await h.open();
  await h.wake();
  assert.deepEqual(agents(h).map(node => node.getAttribute('aria-label').split(', ')[1]), [
    'streaming · stream', 'recorded · quiet', 'recorded · ended', 'recorded · claimed failure',
  ]);
  const streaming = agents(h, 'stream')[0];
  streaming.click();
  const detail = h.query('.ct-agent-detail');
  assert.equal(detail.textContent, 'stream · Streaming');
  const progress = 'progress, [role=progressbar], [aria-valuenow], [aria-valuetext]';
  assert.equal(streaming.matches(progress) || detail.matches(progress), false);
  assert.equal(streaming.querySelector(progress) || detail.querySelector(progress), null);
});

test('Agents follows compressed parent lineage and deduplicates nested rows and cycles', async t => {
  const child = row('child', 'old-parent', {
    _parent_lineage_root_id: 'root-parent', _parent_lineage_tip_id: SID,
    _lineage_root_id: 'old-child', _lineage_tip_id: 'child',
  });
  // The original parent is listed as the child's own lineage root. Without
  // an optional parent-tip hint, reaching this row requires visiting that alias.
  const grand = row('grand', 'old-child', { _parent_lineage_root_id: 'old-child' });
  const h = await harness(t, { settings: { agents: true }, fetchList: () => response(list([
    child, child, grand, grand, row(SID, 'grand'), row('orphan', 'unrelated'),
    row('foreign', 'old-parent', { _parent_lineage_tip_id: SID, profile: 'named' }),
  ])) });
  await h.open();
  await h.wake();
  assert.equal(agents(h, 'child').length, 1, 'child of the pre-compression parent appears once');
  assert.equal(agents(h, 'grand').length, 1, 'nested descendant appears once');
  assert.equal(agents(h).length, 2, 'no cycle, foreign or unrelated entries');
});

const hung = signal => new Promise((_, reject) => {
  signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
});

test('initial session-list timeout replaces Loading with unavailable', async t => {
  // Model a transport that never settles, even after abort.
  const h = await harness(t, { settings: { agents: true }, fetchList: () => new Promise(() => {}) });
  await h.open();
  assert.match(summary(h), /Loading/);
  assert.equal(h.requests.length, 1);
  await h.tick(10_000);
  assert.equal(h.requests[0].aborted, true);
  await h.wake();
  assert.equal(summary(h), 'Agent status unavailable.');
});

test('session-list refresh timeout clears previously rendered data and marks unavailable', async t => {
  let calls = 0;
  const h = await harness(t, { settings: { agents: true }, fetchList: signal =>
    ++calls === 1 ? response(list([row('earlier')])) : hung(signal),
  });
  await h.open();
  await h.wake();
  assert.equal(agents(h, 'earlier').length, 1);
  await h.tick(8_300); // Step over the 8 s refresh cadence and the next render.
  assert.equal(h.requests.length, 2);
  assert.equal(agents(h, 'earlier').length, 1, 'retained while refresh is pending');
  await h.tick(10_000);
  assert.equal(h.requests[1].aborted, true);
  await h.wake();
  assert.equal(summary(h), 'Agent status unavailable.');
  assert.equal(agents(h, 'earlier').length, 0);
});

test('chat switch retires the old timeout without failing the successor', async t => {
  const h = await harness(t, { settings: { agents: true }, fetchList: () => new Promise(() => {}) });
  // Unlike the abort event, an abort() call is observable even if the signal
  // was already aborted. Keep the transport pending so it cannot clear the timer.
  const aborts = [], abort = h.w.AbortController.prototype.abort;
  h.w.AbortController.prototype.abort = function (...args) {
    aborts.push(this.signal);
    return abort.apply(this, args);
  };
  await h.open();
  await h.tick(9_000);
  h.w.S.session.session_id = 'successor';
  await h.wake();
  assert.equal(h.requests.length, 2);
  assert.equal(h.requests[0].aborted, true);
  await h.tick(1_100); // Old deadline elapsed, successor deadline has not.
  assert.equal(h.requests[1].aborted, false);
  assert.match(summary(h), /Loading/);
  assert.equal(aborts.filter(signal => signal === h.requests[0]).length, 1, 'retired request aborts once; its timer does not fire');
});

test('an already-pending session-list body is not selected or rendered after a chat switch', async t => {
  const body = deferred();
  let reads = 0, parsed = false, consumed = 0;
  const h = await harness(t, { settings: { agents: true }, fetchList: () => ++reads === 1 ? {
    ok: true, json() { parsed = true; return body.promise; },
  } : response(list([row('current child', 'successor')])) });
  await h.open();
  assert.equal(parsed, true, 'first body read is already in flight');
  h.w.S.session.session_id = 'successor';
  await h.wake();
  assert.equal(h.requests[0].aborted, true);
  body.resolve({ active_profile: 'default', get sessions() { consumed++; return [row('late child', 'successor')]; } });
  await h.wake();
  assert.equal(agents(h, 'current child').length, 1);
  assert.equal(agents(h, 'late child').length, 0);
  assert.equal(consumed, 0);
});

const task = content => [{ content, status: 'in_progress' }];
function snapshot(h, content, ts) {
  h.w.S.todos = h.w.INFLIGHT[SID].todos = task(content);
  h.w.S.todoStateMeta = h.w.INFLIGHT[SID].todoStateMeta = { ts };
}
const todo = (h, source, content, ts) => h.emit(source, 'todo_state', { todos: task(content), ts });
const plan = h => h.query('.ct-plan-current')?.textContent;

test('plan resyncs from newer Core todos after a hidden gap on the same turn', async t => {
  const h = await harness(t, { settings: { plan: true } });
  const source = h.start();
  await h.open();
  todo(h, source, 'Before hiding', 100);
  await h.wake();
  assert.equal(plan(h), 'Before hiding', 'Tower has a populated observation cache');
  await h.visibility(true);
  snapshot(h, 'Updated while hidden', 200);
  todo(h, source, 'Updated while hidden', 200);
  assert.equal(plan(h), 'Before hiding', 'hidden Tower did not render the update');
  await h.visibility(false);
  assert.equal(plan(h), 'Updated while hidden');
  todo(h, source, 'Out of order', 150);
  await h.wake();
  assert.equal(plan(h), 'Updated while hidden', 'older timestamp cannot roll back Core');
});

test('same-turn source replacement prefers the snapshot and rejects stale events', async t => {
  const h = await harness(t, { settings: { plan: true } });
  const source = h.start();
  await h.open();
  todo(h, source, 'Old source', 250); // Even a newer cached timestamp belongs to the retired source.
  await h.wake();
  assert.equal(plan(h), 'Old source');
  const replacement = new h.w.EventTarget();
  h.w.LIVE_STREAMS[SID].source = replacement;
  snapshot(h, 'Replacement snapshot', 200);
  todo(h, source, 'Retired source', 900);
  await h.wake();
  assert.equal(plan(h), 'Replacement snapshot');
  todo(h, source, 'Retired again', 1000);
  todo(h, replacement, 'Older on new source', 150);
  await h.wake();
  assert.equal(plan(h), 'Replacement snapshot');
  todo(h, replacement, 'Fresh on replacement', 300);
  await h.wake();
  assert.equal(plan(h), 'Fresh on replacement');
  snapshot(h, 'Newer Core snapshot', 400);
  await h.wake();
  assert.equal(plan(h), 'Newer Core snapshot');
});

function wireNativeError(h, source, streamId) {
  // Register Core first: it clears state and publishes lifecycle before Tower's raw listener runs.
  source.addEventListener('apperror', event => {
    const sid = JSON.parse(event.data).session_id;
    if (sid !== h.w.S.session.session_id || streamId !== h.w.S.activeStreamId) return;
    delete h.w.LIVE_STREAMS[sid];
    delete h.w.INFLIGHT[sid];
    Object.assign(h.w.S, { activeStreamId: null, busy: false });
    h.lifecycle('turn:error', streamId, sid);
  });
}

async function assertFailureUntilNextTurn(h, source) {
  const alert = h.query('.ct-alert-count');
  assert.equal(alert.hidden, true);
  h.emit(source, 'apperror', { session_id: SID, message: 'Synthetic native transcript error' });
  assert.equal(h.w.S.activeStreamId, null, 'modeled Core settled synchronously');
  await h.wake();
  assert.equal(h.query('.ct-status-text').textContent, 'Idle');
  assert.equal(alert.dataset.signal, 'red', 'settlement retains the local failure signal');
  assert.equal(alert.hidden, false);
  assert.equal(alert.title, 'Turn failed · see chat for details');
  await h.tick(600);
  assert.equal(alert.textContent, '1');
  h.start('next-turn');
  await h.wake();
  assert.equal(alert.hidden, true);
  h.lifecycle('turn:error', 'turn');
  h.lifecycle('turn:error', 'next-turn', 'foreign-chat');
  await h.wake();
  assert.equal(alert.hidden, true, 'obsolete or foreign error cannot contaminate the new turn');
}

test('native-first terminal settlement retains a red alert for an already rendered turn', async t => {
  const h = await harness(t);
  const source = h.start();
  wireNativeError(h, source, 'turn');
  await h.open();
  await assertFailureUntilNextTurn(h, source);
});

test('native-first terminal settlement retains a red alert before Tower renders the new turn', async t => {
  const h = await harness(t);
  await h.open();
  const source = h.start();
  wireNativeError(h, source, 'turn');
  // No clock advance, wake, or async yield between turn:start and apperror.
  await assertFailureUntilNextTurn(h, source);
});

test('Escape immediately after desktop dock open closes it and keeps launcher focus', async t => {
  const h = await harness(t);
  await h.open();
  assert.equal(h.d.activeElement, h.launcher);
  h.key(h.launcher, 'Escape');
  assert.equal(h.launcher.getAttribute('aria-expanded'), 'false', 'Escape on the launcher closes the dock');
  assert.equal(h.query('#ct-panel'), null);
  assert.equal(h.d.activeElement, h.launcher);
});

test('production thought marks match the reference for completed nonempty prose', async t => {
  const reasoning = 'We decided to keep the existing interface because the new route would break callers. ' +
    'This is ordinary setup prose. All 24 checks passed after the timeout was fixed.\n\n' +
    'We cannot proceed until the user gives explicit approval. This is another ordinary sentence.';
  const expected = highlight(reasoning + ' ').map(({ start, end }) => reasoning.slice(start, end));
  assert.ok(expected.length > 0 && expected.join('').length < reasoning.length);
  const h = await harness(t, { settings: { thoughts: true }, chat: { messages: [{ role: 'assistant', content: 'Done.', reasoning }] } });
  await h.open();
  const prose = h.query('.ct-thought-text');
  assert.equal(prose?.textContent, reasoning);
  assert.deepEqual([...prose.querySelectorAll('mark.ct-soft')].map(mark => mark.textContent), expected);
});
