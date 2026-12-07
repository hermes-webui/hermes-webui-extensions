/* Prompt Tiles — configurable tiles on the empty-chat screen.
 *
 * Galerie-konform, keine Abhaengigkeiten, kein Sidecar.
 * Konfiguration: config.json im Extension-Wurzelverzeichnis (Server-Datei).
 * Siehe README.md fuer die Feldbeschreibung.
 */
(function () {
  'use strict';

  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
  var BASE_DIR = SCRIPT_SRC.replace(/[^/]*$/, '');
  var CONFIG_URL = '';
  try {
    CONFIG_URL = new URL('../config.json', BASE_DIR).href;
  } catch (_) {
    CONFIG_URL = BASE_DIR + '../config.json';
  }

  var MAX_TILES = 6;
  var GRID_SELECTOR = '.suggestion-grid';
  var EMPTY_STATE_ID = 'emptyState';
  var MESSAGES_ID = 'msgInner';
  var NOTICE_CLASS = 'pt-notice';
  var APPLIED_FLAG = 'ptApplied';
  var SCRUB_FLAG = 'ptScrubbed';

  var state = {
    tiles: null,      // array when the config loaded cleanly
    problem: null,    // string when the config could not be used
    rendered: false,
  };

  function log() {
    try {
      var args = Array.prototype.slice.call(arguments);
      args.unshift('[prompt-tiles]');
      console.debug.apply(console, args);
    } catch (_) { /* console may be unavailable */ }
  }

  /* ---------------------------------------------------------------- config */

  // Linear, no backtracking: the safety contract forbids unbounded regex over
  // message text, and this runs on every rendered row.
  function cutSkillEnvelope(text) {
    var value = String(text == null ? '' : text);
    var OVERRIDE = '[USER OVERRIDE]';
    if (value.indexOf(OVERRIDE) === 0) {
      var nl = value.indexOf('\n');
      value = nl >= 0 ? value.slice(nl + 1) : '';
    }
    var OPEN = '[FORCED SKILL CONTEXT:';
    var CLOSE = '[/FORCED SKILL CONTEXT]';
    var guard = 0;
    while (guard < 16) {
      guard += 1;
      var start = value.indexOf(OPEN);
      if (start < 0) break;
      var end = value.indexOf(CLOSE, start);
      if (end < 0) {
        value = value.slice(0, start);
        break;
      }
      value = value.slice(0, start) + value.slice(end + CLOSE.length);
    }
    return value.replace(/^\s+/, '').replace(/\s+$/, '');
  }

  function normalizeMode(value) {
    return String(value || '').trim().toLowerCase() === 'send' ? 'send' : 'fill';
  }

  function normalizeTiles(data) {
    var raw = data && Array.isArray(data.tiles) ? data.tiles : [];
    var out = [];
    for (var i = 0; i < raw.length && out.length < MAX_TILES; i += 1) {
      var item = raw[i];
      if (!item || typeof item !== 'object') continue;
      var label = typeof item.label === 'string' ? item.label.trim() : '';
      if (!label) continue;
      var prompt = typeof item.prompt === 'string' ? item.prompt : '';
      out.push({
        label: label,
        prompt: prompt,
        mode: normalizeMode(item.mode),
        skill: typeof item.skill === 'string' ? item.skill.trim() : '',
        tooltip: typeof item.tooltip === 'string' ? item.tooltip.trim() : '',
        icon: typeof item.icon === 'string' ? item.icon.trim() : '',
        labelInPrompt: item.label_in_prompt !== false,
        enabled: item.enabled !== false,
      });
    }
    return out;
  }

  function loadConfig() {
    if (!CONFIG_URL) {
      return Promise.resolve({ tiles: null, problem: 'Konfigurationspfad nicht ermittelbar.' });
    }
    return fetch(CONFIG_URL, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) {
          throw new Error('config.json fehlt (' + CONFIG_URL + ')');
        }
        if (!res.ok) {
          throw new Error('config.json nicht lesbar (HTTP ' + res.status + ')');
        }
        return res.text();
      })
      .then(function (text) {
        var data;
        try {
          data = JSON.parse(text);
        } catch (err) {
          throw new Error('config.json ist kein gueltiges JSON: ' + err.message);
        }
        return { tiles: normalizeTiles(data) };
      })
      .catch(function (err) {
        log('config problem:', err && err.message);
        return { tiles: null, problem: (err && err.message) || 'config.json nicht lesbar' };
      });
  }

  /* ---------------------------------------------------------------- notice */

  function clearNotice() {
    var nodes = document.querySelectorAll('.' + NOTICE_CLASS);
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
    }
  }

  function showNotice(text) {
    var host = document.getElementById(EMPTY_STATE_ID);
    if (!host) return;
    clearNotice();
    var box = document.createElement('div');
    box.className = NOTICE_CLASS;
    box.setAttribute('role', 'status');
    box.textContent = text;
    host.appendChild(box);
  }

  /* ----------------------------------------------------------------- tiles */

  function iconMarkup(name, size) {
    if (!name || typeof window.li !== 'function') return '';
    try {
      return window.li(name, size) || '';
    } catch (_) {
      return '';
    }
  }

  function markTileError(button, message) {
    button.classList.add('pt-tile-error');
    button.setAttribute('aria-invalid', 'true');
    if (message) button.title = message;
    showNotice(message || 'Kachel konnte nicht ausgefuehrt werden.');
  }

  function forceSkill(name) {
    // The forced-skill directive is a core-internal variable declared with `let`
    // in static/commands.js. Classic scripts share one global lexical scope, so
    // it is reachable here; `typeof` keeps us safe if core ever renames it.
    return fetch('/api/skills/content?name=' + encodeURIComponent(name), {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (detail) {
        var content = detail && typeof detail.content === 'string' ? detail.content.trim() : '';
        if (!content) return null;
        var directive = "[USER OVERRIDE] You MUST follow the skill '" + name
          + "' content provided below before responding to the next message.";
        var payload = { name: name, directive: directive, content: content };
        var sessionId = null;
        try {
          if (typeof S !== 'undefined' && S && S.session && S.session.session_id) {
            sessionId = S.session.session_id;
          }
        } catch (_) { /* keep null */ }
        try {
          if (typeof _forcedSkillDirectivePending === 'undefined') return null;
          _forcedSkillDirectivePending = {
            sessionId: sessionId,
            promise: Promise.resolve(payload),
          };
          return payload;
        } catch (err) {
          log('force skill unavailable:', err && err.message);
          return null;
        }
      })
      .catch(function () { return null; });
  }

  function clearForcedSkill() {
    try {
      if (typeof _forcedSkillDirectivePending !== 'undefined') {
        _forcedSkillDirectivePending = null;
      }
    } catch (_) { /* ignore */ }
  }

  // Tile text first, the actual question below it: a bare question like
  // "Kurs (Nummer oder Name): " carries no context for the agent or the reader.
  function composeText(tile) {
    var prompt = String(tile && tile.prompt != null ? tile.prompt : '');
    var label = String(tile && tile.label ? tile.label : '').trim();
    if (!label || tile.labelInPrompt === false) return prompt;
    return label + '\n' + prompt;
  }

  function fillComposer(text) {
    var input = document.getElementById('msg');
    if (!input) return false;
    var current = input.value || '';
    var addition = String(text || '');
    if (current.replace(/\s+$/, '') === '') {
      input.value = addition;
    } else {
      // Existing text is kept; one blank line separates it from the tile prompt.
      input.value = current.replace(/\s+$/, '') + '\n\n' + addition;
    }
    try {
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (_) { /* older engines */ }
    try {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    } catch (_) { /* ignore */ }
    return true;
  }

  function sendPrompt(text) {
    var input = document.getElementById('msg');
    if (!input || typeof window.send !== 'function') return false;
    input.value = String(text || '');
    try {
      input.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (_) { /* ignore */ }
    window.send();
    return true;
  }

  function activate(tile, button) {
    if (button.dataset.ptBusy === '1') return;
    button.dataset.ptBusy = '1';
    button.classList.remove('pt-tile-error');
    button.removeAttribute('aria-invalid');
    clearNotice();

    var skillStep = tile.skill
      ? forceSkill(tile.skill).then(function (payload) {
          if (!payload) {
            markTileError(button, 'Skill "' + tile.skill + '" nicht gefunden oder nicht lesbar.');
            return false;
          }
          return true;
        })
      : Promise.resolve(true);

    skillStep
      .then(function (ok) {
        if (!ok) return;
        if (!tile.skill) clearForcedSkill();
        var text = composeText(tile);
        var done = tile.mode === 'send' ? sendPrompt(text) : fillComposer(text);
        if (!done) {
          markTileError(button, 'Eingabefeld nicht gefunden.');
        }
      })
      .catch(function (err) {
        log('activate failed:', err && err.message);
        markTileError(button, 'Kachel konnte nicht ausgefuehrt werden.');
      })
      .then(function () {
        delete button.dataset.ptBusy;
      });
  }

  function buildTile(tile, index) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'suggestion pt-tile';
    button.dataset.ptIndex = String(index);
    if (tile.tooltip) {
      // Tooltip only: an aria-label here would replace the visible label as the
      // accessible name, so screen readers would announce the hint instead.
      button.title = tile.tooltip;
    }
    var svg = iconMarkup(tile.icon, 14);
    if (svg) {
      var holder = document.createElement('span');
      holder.className = 'pt-icon';
      holder.innerHTML = svg;
      button.appendChild(holder);
    }
    var label = document.createElement('span');
    label.className = 'pt-label';
    label.textContent = tile.label;
    button.appendChild(label);
    button.addEventListener('click', function () { activate(tile, button); });
    return button;
  }

  /* ------------------------------------------------------------------ grid */

  function renderTiles() {
    if (state.tiles === null) return false;   // config problem: keep core defaults
    var grid = document.querySelector(GRID_SELECTOR);
    if (!grid) return false;
    if (grid.dataset[APPLIED_FLAG] === '1' && state.rendered) return false;

    var empty = document.getElementById(EMPTY_STATE_ID);
    if (empty) {
      // The core "hide suggestions" preference hides .suggestion-grid; our tiles
      // must stay visible regardless of that toggle.
      empty.classList.remove('no-suggestions');
    }

    var count = state.tiles.length;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i += 1) {
      try {
        frag.appendChild(buildTile(state.tiles[i], i));
      } catch (err) {
        log('tile build failed:', err && err.message);
      }
    }
    if (count > 0 && !frag.childNodes.length) {
      // Nothing could be built: leave the core suggestions untouched instead of
      // wiping the grid and leaving an empty start screen behind.
      return false;
    }
    while (grid.firstChild) grid.removeChild(grid.firstChild);
    grid.classList.add('pt-grid');
    grid.dataset.ptCount = String(count);
    grid.hidden = count === 0;
    if (count > 0) grid.appendChild(frag);
    state.rendered = true;
    grid.dataset[APPLIED_FLAG] = '1';
    return true;
  }

  /* --------------------------------------------------------------- bubbles */

  function scrubRows(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var rows = scope.querySelectorAll('.msg-row[data-role="user"]');
    for (var i = 0; i < rows.length; i += 1) {
      var row = rows[i];
      if (row.dataset[SCRUB_FLAG] === '1') continue;
      var changed = false;
      var nodes = [];
      if (document.createTreeWalker) {
        var walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, null);
        while (walker.nextNode()) nodes.push(walker.currentNode);
      }
      for (var n = 0; n < nodes.length; n += 1) {
        var node = nodes[n];
        var value = node.nodeValue || '';
        var hasOverride = value.indexOf('[USER OVERRIDE]') >= 0;
        var hasEnvelope = value.indexOf('[FORCED SKILL CONTEXT:') >= 0;
        if (!hasOverride && !hasEnvelope) continue;
        var cleaned = cutSkillEnvelope(value);
        if (cleaned !== value) {
          node.nodeValue = cleaned;
          changed = true;
        }
      }
      if (changed) row.dataset[SCRUB_FLAG] = '1';
    }
  }

  /* ------------------------------------------------------------- scheduling */

  var frame = 0;
  var observer = null;

  function apply() {
    var renderedNow = renderTiles();
    if (state.problem && !state.problemShown) {
      state.problemShown = true;
      showNotice('Prompt Tiles: ' + state.problem + ' — Standard-Vorschlaege bleiben aktiv.');
    }
    if (renderedNow) clearNotice();
    scrubRows(document);
  }

  function schedule() {
    if (frame) return;
    var run = function () {
      frame = 0;
      if (observer) observer.disconnect();
      try {
        apply();
      } catch (err) {
        log('apply failed:', err && err.message);
      } finally {
        observe();
      }
    };
    if (typeof requestAnimationFrame === 'function') {
      frame = requestAnimationFrame(run);
    } else {
      frame = setTimeout(run, 16);
    }
  }

  function observe() {
    if (!observer) return;
    var targets = [document.getElementById(EMPTY_STATE_ID), document.getElementById(MESSAGES_ID)];
    for (var i = 0; i < targets.length; i += 1) {
      if (!targets[i]) continue;
      observer.observe(targets[i], { childList: true, subtree: true });
    }
  }

  function start() {
    observer = new MutationObserver(schedule);
    loadConfig().then(function (result) {
      if (result.problem) {
        state.problem = result.problem;
        state.tiles = null;
      } else {
        state.tiles = result.tiles;
        state.problem = null;
      }
      observe();
      schedule();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  // Small, documented surface for support and tests.
  window.__promptTiles = {
    configUrl: CONFIG_URL,
    tiles: function () { return state.tiles; },
    problem: function () { return state.problem; },
    cutSkillEnvelope: cutSkillEnvelope,
    composeText: composeText,
    normalizeTiles: normalizeTiles,
    reload: function () {
      state.rendered = false;
      state.problemShown = false;
      var grid = document.querySelector(GRID_SELECTOR);
      if (grid) delete grid.dataset[APPLIED_FLAG];
      return loadConfig().then(function (result) {
        if (result.problem) {
          state.problem = result.problem;
          state.tiles = null;
        } else {
          state.tiles = result.tiles;
          state.problem = null;
        }
        schedule();
        return result;
      });
    },
  };
})();
