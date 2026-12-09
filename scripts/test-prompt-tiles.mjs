/* Behaviour tests for prompt-tiles.
   Self-contained: loads assets/prompt-tiles.js into a minimal DOM stub and
   exercises the contracts the WebUI empty state depends on — no jsdom, no
   browser, no network. Run: `node --test scripts/test-prompt-tiles.mjs`

   Covers:
     1. Config normalisation — six-tile cap, empty labels dropped, mode fallback,
        label_in_prompt default, enabled:false skipped.
     2. Composed prompt — tile label first, question below; opt-out respected.
     3. Config shape — valid JSON with the wrong shape (or tiles that are all
        unusable) keeps Core's suggestions and reports a problem.
     4. Missing config — a gallery install ships none: keep Core's suggestions,
        report nothing, show no notice.
     5. Render path — tiles replace the seeded Core buttons, no duplicates on
        reload, and the hide-suggestions class is only lifted on opt-in.
     6. Failure containment — an unbuildable tile never wipes the grid.
     7. Skill binding — a tile on a blank screen creates the chat first and binds
        the directive to it; a foreign directive is never cleared. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const SRC = readFileSync(
  fileURLToPath(new URL('../extensions/prompt-tiles/assets/prompt-tiles.js', import.meta.url)),
  'utf8',
);

const CONFIG = {
  tiles: [
    { label: 'Worksheet', prompt: 'Class and topic: ', mode: 'fill', skill: 'worksheet-layout', icon: 'file-text' },
    { label: 'Wordlist', prompt: 'Unit: ', mode: 'FILL', skill: '', icon: 'book-open' },
    { label: 'Lesson plan', prompt: 'Class: ', mode: 'send', icon: 'list-todo' },
  ],
};

function makeElement(tag = 'div') {
  const handlers = {};
  const el = {
    tagName: tag,
    childNodes: [],
    dataset: {},
    attributes: {},
    style: {},
    hidden: false,
    title: '',
    textContent: '',
    className: '',
    value: '',
    classSet: new Set(),
    classList: {
      add(...names) { names.forEach((n) => el.classSet.add(n)); },
      remove(...names) { names.forEach((n) => el.classSet.delete(n)); },
      contains(name) { return el.classSet.has(name); },
      toggle(name, force) {
        if (force) el.classSet.add(name); else el.classSet.delete(name);
      },
    },
    appendChild(child) {
      // A real DOM expands fragments on insert; mirror that so the render test
      // sees the tiles rather than a single fragment node.
      if (child && child.__isFragment) {
        child.childNodes.forEach((inner) => el.childNodes.push(inner));
        return child;
      }
      el.childNodes.push(child);
      return child;
    },
    removeChild(child) {
      const index = el.childNodes.indexOf(child);
      if (index >= 0) el.childNodes.splice(index, 1);
      return child;
    },
    setAttribute(key, value) { el.attributes[key] = value; },
    removeAttribute(key) { delete el.attributes[key]; },
    addEventListener(type, handler) { handlers[type] = handler; },
    click() { if (handlers.click) handlers.click(); },
    dispatchEvent() {},
    setSelectionRange() {},
    focus() {},
    querySelector() { return null; },
    get firstChild() { return el.childNodes.length ? el.childNodes[0] : null; },
  };
  return el;
}

function load({
  configResponse,
  withGrid = true,
  coreButtons = 0,
  buildThrows = false,
  session = null,
  composerValue = '',
  pendingFiles = 0,
  missingSkill = null,
  holdSkillFetch = false,
} = {}) {
  const grid = makeElement('div');
  for (let i = 0; i < coreButtons; i += 1) {
    const core = makeElement('button');
    core.className = 'suggestion';
    core.textContent = 'Core starter ' + i;
    grid.appendChild(core);
  }
  const emptyState = makeElement('div');
  emptyState.classList.add('no-suggestions');
  const composer = makeElement('textarea');
  composer.value = composerValue;

  const skillFetchCalls = [];
  let holdResolve = null;
  const sandbox = {
    console,
    URL,
    Promise,
    setTimeout,
    encodeURIComponent,
    NodeFilter: { SHOW_TEXT: 4 },
    Event: class { constructor(type) { this.type = type; } },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    fetch: async (url) => {
      if (String(url).includes('/api/skills/content')) {
        skillFetchCalls.push(String(url));
        if (holdSkillFetch) {
          await new Promise((resolve) => { holdResolve = resolve; });
        }
        const requested = new URL(String(url)).searchParams.get('name');
        if (missingSkill && requested === missingSkill) {
          return { ok: false, status: 404, json: async () => ({}) };
        }
        return { ok: true, status: 200, json: async () => ({ content: 'skill body of the named skill' }) };
      }
      if (configResponse === undefined) return { ok: false, status: 404, text: async () => '' };
      return { ok: true, status: 200, text: async () => JSON.stringify(configResponse) };
    },
    S: { session: session ? { session_id: session } : null, pendingFiles: new Array(pendingFiles) },
    sendCount: 0,
    document: {
      baseURI: 'https://host/',
      currentScript: { src: 'https://host/extensions/prompt-tiles/assets/prompt-tiles.js' },
      readyState: 'complete',
      getElementById: (id) => {
        if (id === 'emptyState') return emptyState;
        if (id === 'msg') return composer;
        return null;
      },
      querySelector: (sel) => (sel === '.suggestion-grid' && withGrid ? grid : null),
      querySelectorAll: () => [],
      addEventListener: () => {},
      createElement: (tag) => {
        if (buildThrows && tag === 'button') throw new Error('stub: cannot create button');
        return makeElement(tag);
      },
      createDocumentFragment: () => {
        const frag = makeElement('fragment');
        frag.__isFragment = true;
        return frag;
      },
      createTreeWalker: null,
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.newSessionCount = 0;
  sandbox.newSession = async () => {
    sandbox.newSessionCount += 1;
    sandbox.S.session = { session_id: 'created-session' };
  };
  // Core's extension hook: it announces a chat open before S.session changes.
  sandbox.sessionOpenHandlers = [];
  sandbox.registerHermesSessionOpenHandler = (fn) => { sandbox.sessionOpenHandlers.push(fn); };
  sandbox.send = () => { sandbox.sendCount += 1; };
  // Core declares this in static/commands.js; the extension only touches it when
  // it exists, so the stub has to provide it the way a real page does.
  sandbox._forcedSkillDirectivePending = null;
  vm.createContext(sandbox);
  vm.runInContext(SRC, sandbox, { filename: 'prompt-tiles.js' });
  return {
    api: sandbox.window.__promptTiles,
    grid,
    emptyState,
    composer,
    sandbox,
    skillFetchCalls,
    releaseSkill: () => {
      if (holdResolve) {
        const resume = holdResolve;
        holdResolve = null;
        resume();
      }
    },
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 40));

test('config URL resolves next to the script, not the page', () => {
  const { api } = load({ configResponse: CONFIG });
  assert.equal(api.configUrl, 'https://host/extensions/prompt-tiles/config.json');
});

test('normalisation caps at six tiles and drops entries without a label', () => {
  const { api } = load({ configResponse: CONFIG });
  const tiles = api.normalizeTiles({
    tiles: [
      { label: 'A', prompt: 'a' },
      { label: '   ', prompt: 'leer' },
      { label: 'B', prompt: 'b' }, { label: 'C', prompt: 'c' },
      { label: 'D', prompt: 'd' }, { label: 'E', prompt: 'e' },
      { label: 'F', prompt: 'f' }, { label: 'G', prompt: 'g' },
      'unsinn', null,
    ],
  });
  assert.equal(tiles.length, 6);
  assert.equal(tiles[0].label, 'A');
  assert.equal(tiles[5].label, 'F');
});

test('mode falls back to fill and is normalised to lowercase', () => {
  const { api } = load({ configResponse: CONFIG });
  const tiles = api.normalizeTiles({
    tiles: [{ label: 'A', prompt: 'a', mode: 'SEND' }, { label: 'B', prompt: 'b' },
      { label: 'C', prompt: 'c', mode: 'quatsch' }],
  });
  assert.equal(tiles[0].mode, 'send');
  assert.equal(tiles[1].mode, 'fill');
  assert.equal(tiles[2].mode, 'fill');
});

test('label_in_prompt defaults to true and can be switched off', () => {
  const { api } = load({ configResponse: CONFIG });
  const [on, off] = api.normalizeTiles({
    tiles: [{ label: 'A', prompt: 'a' }, { label: 'B', prompt: 'b', label_in_prompt: false }],
  });
  assert.equal(on.labelInPrompt, true);
  assert.equal(off.labelInPrompt, false);
});

test('enabled: false skips a tile so it neither renders nor counts', () => {
  const { api } = load({ configResponse: CONFIG });
  const tiles = api.normalizeTiles({
    tiles: [
      { label: 'A', prompt: 'a' },
      { label: 'B', prompt: 'b', enabled: false },
      { label: 'C', prompt: 'c' },
    ],
  });
  assert.deepEqual(Array.from(tiles, (t) => t.label), ['A', 'C']);
});

test('composed text puts the tile label above the question', () => {
  const { api } = load({ configResponse: CONFIG });
  assert.equal(api.composeText({ label: 'Wordlist', prompt: 'Unit: ' }), 'Wordlist\nUnit: ');
  assert.equal(api.composeText({ label: 'Wordlist', prompt: 'Unit: ', labelInPrompt: false }), 'Unit: ');
});

test('the wrong config shape keeps the core suggestions and reports a problem', async () => {
  const shapes = [
    { tiles: 'x' },
    { Tiles: [] },
    [],
    null,
    { tiles: [{ prompt: 'no label' }] },
    { tiles: ['Summarize', 'Translate'] },
    { tiles: [null] },
  ];
  for (const bad of shapes) {
    const { api, grid } = load({ configResponse: bad, coreButtons: 2 });
    const result = await api.reload();
    await tick();
    const label = JSON.stringify(bad);
    assert.equal(result.tiles, null, `shape ${label} must not render`);
    assert.equal(typeof result.problem, 'string', `shape ${label} must report a problem`);
    assert.equal(grid.childNodes.length, 2, `shape ${label} must not wipe the grid`);
    assert.equal(grid.classList.contains('pt-grid'), false);
  }
});

test('a missing config keeps the core suggestions and reports nothing', async () => {
  const { api, grid, emptyState } = load({ coreButtons: 2 });
  const result = await api.reload();
  await tick();

  assert.equal(result.tiles, null);
  assert.equal(result.problem, null, 'a gallery install without config.json is not an error');
  assert.equal(grid.childNodes.length, 2, 'core starters must survive');
  const notices = emptyState.childNodes.filter((n) => n.className === 'pt-notice');
  assert.equal(notices.length, 0, 'no notice for a missing file');
});

test('configured tiles replace the core buttons, without duplicating on reload', async () => {
  const { api, grid, emptyState } = load({ configResponse: CONFIG, coreButtons: 2 });
  await api.reload();
  await tick();

  assert.equal(grid.childNodes.length, 3);
  assert.equal(grid.dataset.ptCount, '3');
  assert.equal(grid.classList.contains('pt-grid'), true);
  // Opt-in only: the hide-suggestions class stays unless show_even_if_hidden.
  assert.equal(grid.classList.contains('pt-force-show'), false);
  assert.equal(emptyState.classList.contains('no-suggestions'), true);

  await api.reload();
  await tick();
  assert.equal(grid.childNodes.length, 3, 'reload must not duplicate tiles');
});

test('show_even_if_hidden opts in to overriding the hide-suggestions setting', async () => {
  const { api, grid } = load({
    configResponse: { show_even_if_hidden: true, tiles: CONFIG.tiles },
    coreButtons: 1,
  });
  await api.reload();
  await tick();

  assert.equal(grid.childNodes.length, 3);
  assert.equal(grid.classList.contains('pt-force-show'), true);
});

test('an unbuildable tile never wipes the grid', async () => {
  const { api, grid } = load({ configResponse: CONFIG, coreButtons: 2, buildThrows: true });
  await api.reload();
  await tick();

  assert.equal(grid.childNodes.length, 2, 'core starters must survive a build failure');
  assert.equal(grid.classList.contains('pt-grid'), false);
});

test('a composer with a draft or attachments makes a send tile behave like fill', async () => {
  const draft = load({ configResponse: CONFIG, composerValue: 'draft text' });
  assert.equal(draft.api.composerBusy(), true);

  const empty = load({ configResponse: CONFIG });
  assert.equal(empty.api.composerBusy(), false);

  const staged = load({ configResponse: CONFIG, pendingFiles: 1 });
  assert.equal(staged.api.composerBusy(), true);
});

test('a skill tile on a blank screen creates the chat and binds the directive to it', async () => {
  const { api, grid, sandbox, skillFetchCalls } = load({ configResponse: CONFIG, session: null });
  await api.reload();
  await tick();

  const firstTile = grid.childNodes[0];
  assert.ok(firstTile, 'the first tile must exist');
  firstTile.click();
  await tick();

  assert.equal(sandbox.S.session && sandbox.S.session.session_id, 'created-session');
  assert.equal(skillFetchCalls.length, 1);
  assert.match(
    skillFetchCalls[0],
    /^https:\/\/host\/api\/skills\/content\?name=worksheet-layout$/,
    'the skills call must resolve against document.baseURI, not an absolute path',
  );
  assert.equal(
    sandbox._forcedSkillDirectivePending && sandbox._forcedSkillDirectivePending.sessionId,
    'created-session',
    'the directive must be bound to the created chat',
  );
});

test('a tile without a skill leaves a foreign directive alone', async () => {
  const { api, grid, sandbox } = load({ configResponse: CONFIG, session: 'chat-1' });
  await api.reload();
  await tick();

  const foreign = { sessionId: 'other-chat', promise: Promise.resolve('x') };
  sandbox._forcedSkillDirectivePending = foreign;

  const secondTile = grid.childNodes[1];   // Wordlist: no skill
  secondTile.click();
  await tick();

  assert.equal(
    sandbox._forcedSkillDirectivePending,
    foreign,
    'a directive the extension did not arm must survive',
  );
});

test('an all-disabled list empties the grid on purpose, without a notice', async () => {
  const { api, grid, emptyState } = load({
    configResponse: { tiles: [{ label: 'A', prompt: 'a', enabled: false }] },
    coreButtons: 2,
  });
  await api.reload();
  await tick();

  assert.equal(api.problem(), null, 'a deliberately empty list is not an error');
  assert.equal(grid.childNodes.length, 0, 'Core starters make way for the empty grid');
  assert.equal(grid.hidden, true);
  const notices = emptyState.childNodes.filter((n) => n.className === 'pt-notice');
  assert.equal(notices.length, 0);
});

test('a missing skill reports on the tile without creating a chat', async () => {
  const { api, grid, sandbox } = load({
    configResponse: CONFIG,
    session: null,
    missingSkill: 'worksheet-layout',
  });
  await api.reload();
  await tick();

  grid.childNodes[0].click();
  await tick();

  assert.equal(sandbox.newSessionCount, 0, 'no empty chat may be created for a missing skill');
  assert.equal(grid.childNodes[0].classList.contains('pt-tile-error'), true);
  assert.equal(sandbox.sendCount, 0);
  assert.equal(sandbox._forcedSkillDirectivePending, null);
});

test('a send tile with a draft fills instead of sending', async () => {
  const { api, grid, sandbox } = load({
    configResponse: CONFIG,
    composerValue: 'my own draft',
  });
  await api.reload();
  await tick();

  const sendTile = grid.childNodes[2];   // Lesson plan: mode send
  sendTile.click();
  await tick();

  assert.equal(sandbox.sendCount, 0, 'a draft must never be submitted by a tile');
  // The tile text was appended after the draft, not over it.
  assert.match(sandbox.document?.getElementById?.('msg')?.value || '', /^my own draft/);
});

test('a chat switch while a skill loads drops the click silently', async () => {
  const { api, grid, sandbox, composer, releaseSkill } = load({
    configResponse: CONFIG,
    session: 'chat-A',
    holdSkillFetch: true,
  });
  await api.reload();
  await tick();

  grid.childNodes[0].click();                    // skill tile; the request hangs
  await tick();
  sandbox.S.session = { session_id: 'chat-B' };  // the user switches chats
  releaseSkill();
  await tick();

  assert.equal(sandbox._forcedSkillDirectivePending, null,
    'nothing may be armed for the chat the user switched to');
  assert.equal(sandbox.sendCount, 0, 'nothing may be sent');
  assert.equal(composer.value, '', 'no prompt may land in the other chat');
  assert.equal(grid.childNodes[0].classList.contains('pt-tile-error'), false,
    'a chat switch is not a skill error');
});

test('a sidebar click during the skill load drops the click (preload hook)', async () => {
  const { api, grid, sandbox, composer, releaseSkill } = load({
    configResponse: CONFIG,
    session: null,           // blank start screen
    holdSkillFetch: true,
  });
  await api.reload();
  await tick();

  grid.childNodes[0].click();                    // skill tile; request hangs
  await tick();
  // Core announces the chat open BEFORE it switches S.session, so the session
  // is still null here — exactly the window the plain check cannot see.
  sandbox.sessionOpenHandlers.forEach((fn) => fn('chat-B', null, { preload: true }));
  releaseSkill();
  await tick();

  assert.equal(sandbox.newSessionCount, 0,
    'the chat the user clicked must not be replaced by a new one');
  assert.equal(sandbox._forcedSkillDirectivePending, null, 'nothing may be armed');
  assert.equal(sandbox.sendCount, 0, 'nothing may be sent');
  assert.equal(composer.value, '', 'the composer must stay untouched');
});
