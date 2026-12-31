// The Storage page (assets/storage-manager.js) in jsdom, against a stub of Core's shell:
// navigation, what a confirmation says, focus, Core's Enter shortcut, hostile names.
// Runs in its own repository (assets/) and in the gallery (extensions/storage-manager/assets/).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const PAGE = ['../extensions/storage-manager/assets/', '../assets/']
  .map((rel) => fileURLToPath(new URL(`${rel}storage-manager.js`, import.meta.url))).find(existsSync);
// jsdom's arrays come from another realm: compared as data.
const plain = (value) => JSON.parse(JSON.stringify(value));
const flush = async () => { for (let i = 0; i < 8; i++) await new Promise(setImmediate); };

const CORE = `
  async function switchPanel(name) {
    if (window.failNext) { window.failNext = false; throw new Error('transition failed'); }
    window.core = name;
    const main = document.querySelector('main.main');
    [...main.classList].filter((c) => c.startsWith('showing-')).forEach((c) => main.classList.remove(c));
    await null;
    if (name !== 'chat') main.classList.add('showing-' + name);
  }
  function _isDesktopWidth() { return true; }
  function _isSidebarCollapsed() { return false; }
  function _isAppDialogOpen() { return !!window.dialog; }
  async function loadSession(id) { window.loaded = id; }
  function showToast(text, ms, type) { window.toasts.push({ text, type }); }
  async function showConfirmDialog(options) { window.asked = options; return window.answer; }
  window.toasts = [];
  window.approved = 0;
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') window.approved++; });
`;

const NOW = Date.now() / 1000;
const item = (kind, name, more = {}) => ({
  id: `${kind}:${name}`, kind, name, path: `/home/me/${name}`, own: 5e6, total: 5e6, files: 3, written: NOW - 2e5,
  born: NOW - 3e5, verdict: 'removable', finished: 'idle', reasons: {}, users: [], owner: { session: 'aaa', how: 'command', sub: false }, ...more,
});
const tree = (name, more = {}) => item('worktree', name, {
  branch: name, head: '0123456789abcdef', repo: '/home/me/repo', finished: 'merged', pull: null,
  git: { changed: 0, files: [], ignored: 0, ignored_files: [], orphans: 0, local: 0 }, ...more,
});

async function setup(items, open = true) {
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => { throw error; });
  const dom = new JSDOM(`<!doctype html><body>
    <span id="appTitlebarTitle"></span><span id="appTitlebarSub"></span>
    <nav class="rail"><button data-panel="logs"></button><i class="rail-spacer"></i></nav>
    <aside><nav class="sidebar-nav"><button data-panel="settings"></button></nav><div class="panel-view" id="panelLogs"></div></aside>
    <main class="main"><div id="mainChat"></div></main>`,
  { url: 'https://webui.test/session/abc', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
  const w = dom.window;
  const h = {
    w, posts: [], fail: null, timers: [], $: (sel) => w.document.querySelector(sel), all: (sel) => [...w.document.querySelectorAll(sel)],
    state: {
      scan: { running: false, done: 0, total: 0, label: '', error: null }, job: { running: false, id: 0, steps: [] },
      disk: { total: 100e9, free: 40e9 }, readonly: false,
      result: { at: NOW, home: '/home/me', items, groups: [], sessions: { aaa: { title: 'Fix it', gone: false, running: false, last: NOW - 9e4 } } },
    },
  };
  w.setTimeout = (fn, ms) => h.timers.push({ fn, ms: ms || 0 });
  w.clearTimeout = (id) => { if (h.timers[id - 1]) h.timers[id - 1].fn = null; };
  h.tick = async (upTo = 700) => { const due = h.timers.filter((t) => t.fn && t.ms <= upTo); due.forEach((t) => { const { fn } = t; t.fn = null; fn(); }); await flush(); };
  w.fetch = async (url, options = {}) => {
    if (options.method === 'POST') h.posts.push([url.split('/api/').pop(), options.body && JSON.parse(options.body)]);
    const status = h.fail ? h.fail.status : 200;
    return { ok: status < 400, status, json: async () => structuredClone(h.fail || h.state) };
  };
  w.eval(CORE);
  w.eval(readFileSync(PAGE, 'utf8'));
  h.nav = h.$('.rail [data-panel="x-storage-manager"]');
  h.showing = () => h.$('main').classList.contains('showing-x-storage-manager');
  h.enter = (target) => target.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  if (open) { h.nav.click(); await flush(); }
  return h;
}

test('a navigation made during Core\'s transition wins', async () => {
  const h = await setup([], false);
  h.nav.click();
  await h.w.switchPanel('logs');
  await flush();
  assert.equal(h.showing(), false);
  assert.equal(h.w.core, 'logs');
  h.nav.click();
  await flush();
  assert.equal(h.showing(), true);
  assert.equal(h.w.core, 'chat', 'Core left its own panel first');
});

test('a failed Core transition is said, and the page stays away', async () => {
  const h = await setup([], false);
  h.w.failNext = true;
  h.nav.click();
  await flush();
  assert.equal(h.showing(), false);
  assert.deepEqual(plain(h.w.toasts), [{ text: 'Could not open Storage: transition failed', type: 'error' }]);
});

test('a session link opens the session and puts the chat back', async () => {
  const h = await setup([item('scratch', 'one')]);
  h.$('.stm-group h3 a').click();
  await flush();
  assert.equal(h.w.loaded, 'aaa');
  assert.equal(h.showing(), false);
});

test('names, titles and numbers never become markup', async () => {
  const bad = '<img src=x onerror=alert(1)>';
  const h = await setup([tree(bad, {
    branch: bad, verdict: 'review', files: bad, own: 2e6, pull: { number: bad, state: 'OPEN', title: bad, url: `javascript:${bad}` },
    reasons: { changed: { count: 2, files: [bad, bad] }, process: [{ pid: bad, name: bad }], skills: [bad] },
    git: { changed: bad, files: [bad], ignored: 1, ignored_files: [bad], orphans: bad, local: bad },
    work: [{ path: bad, changed: bad, commits: bad, stashes: bad }], holders: [{ pid: bad, name: bad }],
  })]);
  h.state.result.sessions.aaa.title = bad;
  h.state.scan.error = bad;
  h.$('.stm-name').click();
  h.nav.click();
  await h.w.switchPanel('chat');
  h.nav.click();
  await flush();
  assert.ok(h.$('.stm-details'));
  assert.equal(h.all('img').length, 0);
  assert.equal(h.all('a[href^="javascript"]').length, 0);
});

test('the confirmation names every loss, and sends what was shown', async () => {
  const h = await setup([
    tree('dirty', { verdict: 'review', reasons: { changed: { count: 2, files: ['a.ts', 'b.ts'] } }, git: { changed: 2, files: ['a.ts', 'b.ts'], ignored: 1, ignored_files: ['.env'], orphans: 0, local: 0 } }),
    item('scratch', 'clone', { verdict: 'review', reasons: { work: [{ path: '/home/me/clone/src', changed: 0, commits: 1, stashes: 1 }, { path: '/home/me/clone', unread: true, more: 2 }] }, work: [{ path: '/home/me/clone/src', changed: 0, commits: 1, stashes: 1 }, { path: '/home/me/clone', unread: true, more: 2 }] }),
    item('scratch', 'busy', { verdict: 'blocked', reasons: { process: [{ pid: 1, name: 'node' }] } }),
  ]);
  assert.match(h.$('[data-item="scratch:clone"] .stm-verdict').textContent, /Unpushed work in 1 clone, 2 clones not checked/);
  assert.ok(h.$('[data-pick="scratch:busy"]').disabled);
  h.w.answer = false;
  h.$('[data-f="all"]').click();
  h.$('[data-act="remove"]').click();
  await flush();
  const { message, focusCancel, confirmLabel } = h.w.asked;
  assert.match(message, /branch dirty stays/);
  assert.match(message, /Lost for good:\n• dirty: 2 uncommitted files \(a\.ts, b\.ts\)\n• clone: unpushed work in src; whatever 2 unchecked clones inside hold/);
  assert.match(message, /Files git ignores go too:\n• dirty: \.env/);
  assert.doesNotMatch(message, /busy/);
  assert.equal(focusCancel, true);
  assert.equal(confirmLabel, 'Remove and lose this work');
  assert.deepEqual(h.posts, [], 'a refusal sends nothing');
  h.w.answer = true;
  h.$('[data-act="remove"]').click();
  await flush();
  assert.deepEqual(h.posts, [['remove', { at: NOW, items: [{ id: 'worktree:dirty', accept: ['changed'] }, { id: 'scratch:clone', accept: ['work'] }] }]]);
});

test('Enter on the page never answers an approval waiting in the chat', async () => {
  const h = await setup([item('scratch', 'one')]);
  h.enter(h.w.document.body);
  h.enter(h.$('#mainStorageManager'));
  h.enter(h.$('.stm-label'));
  assert.equal(h.w.approved, 0);
  h.w.dialog = true;
  h.enter(h.w.document.body);
  assert.equal(h.w.approved, 1, 'an open dialog keeps its keys');
  h.w.dialog = false;
  await h.w.switchPanel('chat');
  h.enter(h.w.document.body);
  assert.equal(h.w.approved, 2, 'in the chat the shortcut is Core\'s');
});

test('the focus stays in the page when its control is redrawn or goes away', async () => {
  const h = await setup([item('scratch', 'one'), item('scratch', 'two')]);
  const at = () => h.w.document.activeElement;
  for (const sel of ['[data-filter="scratch"]', '[data-open="scratch:one"]']) {
    h.$(sel).focus();
    h.$(sel).click();
    assert.equal(at(), h.$(sel), sel);
  }
  h.$('[data-pick="scratch:one"]').click();
  h.$('[data-act="clear"]').focus();
  h.$('[data-act="clear"]').click();
  assert.equal(at(), h.$('#mainStorageManager'));
  h.$('[data-remove="scratch:one"]').focus();
  h.w.answer = true;
  h.state.job = { running: true, id: 1, steps: [{ id: 'scratch:one', name: 'one', state: 'removing' }] };
  h.$('[data-remove="scratch:one"]').click();
  await flush();
  h.state.job = { running: false, id: 1, freed: 5e6, steps: [{ id: 'scratch:one', name: 'one', state: 'removed' }] };
  h.state.result.items = [item('scratch', 'two')];
  await h.tick();
  assert.equal(h.$('[data-item="scratch:one"]'), null);
  assert.equal(at(), h.$('#mainStorageManager'));
  assert.deepEqual(plain(h.w.toasts), [{ text: 'Removed 1 item, 5.0 MB freed.', type: 'success' }]);
});

test('the list is not redrawn under a press', async () => {
  const h = await setup([item('scratch', 'one')]);
  h.state.scan.running = true;
  await h.w.switchPanel('chat');
  h.nav.click();
  await flush();
  const line = h.$('[data-item="scratch:one"]');
  const pointer = (type) => line.dispatchEvent(new h.w.MouseEvent(type, { bubbles: true }));
  pointer('pointerdown');
  h.state.scan.running = false;
  await h.tick();
  assert.equal(h.$('[data-item="scratch:one"]'), line);
  pointer('pointerup');
  await h.tick(0);
  assert.notEqual(h.$('[data-item="scratch:one"]'), line);
});

test('a refusal by the proxy says what to do; an incomplete list says so', async () => {
  const h = await setup([item('scratch', 'one')], false);
  h.fail = { status: 403, error: 'Extension sidecar proxy consent required' };
  h.nav.click();
  await flush();
  assert.match(h.$('[data-f="notice"]').textContent, /consent required.*Approve proxy consent/);
  const button = h.$('[data-act="settings"]');
  await h.tick(5000);
  assert.equal(h.$('[data-act="settings"]'), button, 'the same message is not written again');
  h.fail = null;
  h.state.result.left_out = { items: 12, bytes: 3e6 };
  await h.tick(5000);
  assert.match(h.$('[data-f="notice"]').textContent, /^12 more items, 3\.0 MB together/);
});
