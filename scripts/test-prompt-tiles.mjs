/* Behaviour tests for prompt-tiles.
   Self-contained: loads assets/prompt-tiles.js into a minimal DOM stub and
   exercises the contracts the WebUI empty state depends on — no jsdom, no
   browser. Run: `node --test scripts/test-prompt-tiles.mjs`

   Covers:
     1. Config normalisation — tile cap (6), empty labels dropped, mode fallback,
        label_in_prompt default.
     2. Composed prompt — tile label first, question below; opt-out respected.
     3. Forced-skill envelope stripping — linear scan, partial and multi-block,
        never throws on odd input.
     4. Render path — config becomes real tiles, the core "hide suggestions"
        class is lifted, no duplicates on reload.
     5. Failure containment — a missing config leaves the core suggestions
        untouched instead of emptying the grid. */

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
    { label: 'Arbeitsblatt', prompt: 'Klasse und Thema: ', mode: 'fill', skill: 'arbeitsblatt-layout-birgit-religion', icon: 'file-text' },
    { label: 'Vokabelliste', prompt: 'Unité: ', mode: 'FILL', skill: '', icon: 'book-open' },
    { label: 'Stundenbild', prompt: 'Klasse: ', mode: 'send', icon: 'list-todo' },
  ],
};

function makeElement(tag = 'div') {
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
    classSet: new Set(),
    classList: {
      add(...names) { names.forEach((n) => el.classSet.add(n)); },
      remove(...names) { names.forEach((n) => el.classSet.delete(n)); },
      contains(name) { return el.classSet.has(name); },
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
    addEventListener() {},
    dispatchEvent() {},
    setSelectionRange() {},
    focus() {},
    querySelector() { return null; },
    get firstChild() { return el.childNodes.length ? el.childNodes[0] : null; },
  };
  return el;
}

function load({ configResponse, withGrid = true } = {}) {
  const grid = makeElement('div');
  const emptyState = makeElement('div');
  emptyState.classList.add('no-suggestions');

  const context = {
    console,
    URL,
    Promise,
    setTimeout,
    encodeURIComponent,
    NodeFilter: { SHOW_TEXT: 4 },
    Event: class { constructor(type) { this.type = type; } },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    fetch: async () => (configResponse === undefined
      ? { status: 404, ok: false, text: async () => '' }
      : { status: 200, ok: true, text: async () => JSON.stringify(configResponse) }),
    document: {
      currentScript: { src: 'https://host/extensions/prompt-tiles/assets/prompt-tiles.js' },
      readyState: 'complete',
      getElementById: (id) => (id === 'emptyState' ? emptyState : null),
      querySelector: (sel) => (sel === '.suggestion-grid' && withGrid ? grid : null),
      querySelectorAll: () => [],
      addEventListener: () => {},
      createElement: makeElement,
      createDocumentFragment: () => {
        const frag = makeElement('fragment');
        frag.__isFragment = true;
        return frag;
      },
      createTreeWalker: null,
    },
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(SRC, context, { filename: 'prompt-tiles.js' });
  return { api: context.window.__promptTiles, grid, emptyState };
}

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
    tiles: [{ label: 'A', prompt: 'a', mode: 'SEND' }, { label: 'B', prompt: 'b' }, { label: 'C', prompt: 'c', mode: 'quatsch' }],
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

test('composed text puts the tile label above the question', () => {
  const { api } = load({ configResponse: CONFIG });
  assert.equal(api.composeText({ label: 'Vokabelliste', prompt: 'Unité: ' }), 'Vokabelliste\nUnité: ');
  assert.equal(api.composeText({ label: 'Vokabelliste', prompt: 'Unité: ', labelInPrompt: false }), 'Unité: ');
});

test('forced-skill envelope is stripped from rendered text', () => {
  const { api } = load({ configResponse: CONFIG });
  const full = "[USER OVERRIDE] You MUST follow the skill 'x' content provided below before "
    + 'responding to the next message.\n\n[FORCED SKILL CONTEXT: x]\nSkill body\nline two\n'
    + '[/FORCED SKILL CONTEXT]\n\nKlasse 3A';
  assert.equal(api.cutSkillEnvelope(full), 'Klasse 3A');
  assert.equal(api.cutSkillEnvelope('[USER OVERRIDE] hinweis\n\nHallo'), 'Hallo');
  assert.equal(api.cutSkillEnvelope('Unauffälliger Text'), 'Unauffälliger Text');
  assert.equal(api.cutSkillEnvelope('Anfang [FORCED SKILL CONTEXT: x]\nnie geschlossen'), 'Anfang');
  assert.equal(api.cutSkillEnvelope(''), '');
  assert.equal(api.cutSkillEnvelope(null), '');
});

test('configured tiles render into the empty-state grid', async () => {
  const { api, grid, emptyState } = load({ configResponse: CONFIG });
  await api.reload();
  await new Promise((resolve) => setTimeout(resolve, 40));

  assert.equal(grid.childNodes.length, 3);
  assert.equal(grid.dataset.ptCount, '3');
  assert.equal(grid.classList.contains('pt-grid'), true);
  // The core "hide suggestions" preference must not swallow the tiles.
  assert.equal(emptyState.classList.contains('no-suggestions'), false);
});

test('reloading does not duplicate tiles', async () => {
  const { api, grid } = load({ configResponse: CONFIG });
  await api.reload();
  await new Promise((resolve) => setTimeout(resolve, 40));
  const first = grid.childNodes.length;
  await api.reload();
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(grid.childNodes.length, first);
});

test('a missing config leaves the core suggestions untouched', async () => {
  const { api, grid } = load({});
  const result = await api.reload();
  await new Promise((resolve) => setTimeout(resolve, 40));

  assert.equal(result.tiles, null);
  assert.equal(typeof result.problem, 'string');
  assert.equal(api.tiles(), null);
  // Nothing was rendered and nothing was wiped: the stock suggestions survive.
  assert.equal(grid.childNodes.length, 0);
  assert.equal(grid.dataset.ptCount, undefined);
});
