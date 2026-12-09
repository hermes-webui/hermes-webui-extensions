/* Prompt Tiles — configurable tiles on the empty-chat screen.
 *
 * No dependencies, no sidecar. Configuration: config.json in the extension root
 * (a server-side file). See README.md for the field reference.
 *
 * Core contracts relied on (verified against Core master 3deba09):
 *   - .suggestion-grid inside #emptyState is the starter-suggestion container
 *   - li(name, size) from static/icons.js renders Lucide markup
 *   - send() in static/messages.js submits the composer
 *   - _forcedSkillDirectivePending in static/commands.js is the /use directive slot
 *   - newSession() creates and opens a chat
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
  var NOTICE_CLASS = 'pt-notice';
  var APPLIED_FLAG = 'ptApplied';
  var FORCE_CLASS = 'pt-force-show';

  var state = {
    tiles: null,      // array when the config loaded cleanly
    problem: null,    // string when the config is present but unusable
    forceShow: false, // honour Core's hide-suggestions setting unless opted out
    rendered: false,
    problemShown: false,
    emptyVisible: false,
  };

  var ownPending = null;
  var activationSeq = 0;
  var STALE = { stale: true };

  function log() {
    try {
      var args = Array.prototype.slice.call(arguments);
      args.unshift('[prompt-tiles]');
      console.debug.apply(console, args);
    } catch (_) { /* console may be unavailable */ }
  }

  /* ---------------------------------------------------------------- session */

  function currentSessionId() {
    return (typeof S !== 'undefined' && S && S.session && S.session.session_id) || null;
  }

  // Same binding as Core's cmdUse: never arm a directive without a session,
  // otherwise Core applies it to whichever chat sends next.
  function ensureSession() {
    var sid = currentSessionId();
    if (sid || typeof newSession !== 'function') return Promise.resolve(sid);
    return Promise.resolve(newSession()).then(currentSessionId);
  }

  /* ---------------------------------------------------------------- config */

  function normalizeMode(value) {
    return String(value || '').trim().toLowerCase() === 'send' ? 'send' : 'fill';
  }

  function normalizeTiles(data) {
    var raw = data && Array.isArray(data.tiles) ? data.tiles : [];
    var out = [];
    for (var i = 0; i < raw.length && out.length < MAX_TILES; i += 1) {
      var item = raw[i];
      if (!item || typeof item !== 'object') continue;
      if (item.enabled === false) continue;
      var label = typeof item.label === 'string' ? item.label.trim() : '';
      if (!label) continue;
      out.push({
        label: label,
        prompt: typeof item.prompt === 'string' ? item.prompt : '',
        mode: normalizeMode(item.mode),
        skill: typeof item.skill === 'string' ? item.skill.trim() : '',
        tooltip: typeof item.tooltip === 'string' ? item.tooltip.trim() : '',
        icon: typeof item.icon === 'string' ? item.icon.trim() : '',
        labelInPrompt: item.label_in_prompt !== false,
      });
    }
    return out;
  }

  function loadConfig() {
    if (!CONFIG_URL) {
      return Promise.resolve({ tiles: null, problem: 'config path could not be resolved' });
    }
    return fetch(CONFIG_URL, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) {
          // A gallery install ships no config.json. That is "not configured",
          // not an error: keep Core's suggestions and stay quiet.
          var missing = new Error('config.json not present');
          missing.ptMissing = true;
          throw missing;
        }
        if (!res.ok) throw new Error('config.json not readable (HTTP ' + res.status + ')');
        return res.text();
      })
      .then(function (text) {
        var data;
        try {
          data = JSON.parse(text);
        } catch (err) {
          throw new Error('config.json is not valid JSON: ' + err.message);
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)
            || !Array.isArray(data.tiles)) {
          throw new Error('config.json: "tiles" must be an array');
        }
        var tiles = normalizeTiles(data);
        // Count everything that is not explicitly disabled: a list of strings or
        // [null] must report a problem instead of silently emptying the screen.
        var wanted = data.tiles.filter(function (t) {
          return !(t && typeof t === 'object' && t.enabled === false);
        });
        if (wanted.length && !tiles.length) {
          throw new Error('config.json: no usable tile (every tile needs a non-empty "label")');
        }
        return { tiles: tiles, problem: null, forceShow: data.show_even_if_hidden === true };
      })
      .catch(function (err) {
        if (err && err.ptMissing) {
          log('no config.json — core suggestions stay in place');
          return { tiles: null, problem: null };
        }
        log('config problem:', err && err.message);
        return { tiles: null, problem: (err && err.message) || 'config.json not readable' };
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
    showNotice(message || 'Tile could not be run.');
  }

  function fetchSkill(name, sessionId) {
    var url = new URL('api/skills/content?name=' + encodeURIComponent(name), document.baseURI);
    if (sessionId) url.searchParams.set('session_id', sessionId);
    return fetch(url.href, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (detail) {
        return detail && typeof detail.content === 'string' ? detail.content.trim() : '';
      })
      .catch(function () { return ''; });
  }

  function armSkill(name, content, sessionId) {
    try {
      if (typeof _forcedSkillDirectivePending === 'undefined') return null;
      var payload = {
        name: name,
        directive: "[USER OVERRIDE] You MUST follow the skill '" + name
          + "' content provided below before responding to the next message.",
        content: content,
      };
      var pending = { sessionId: sessionId, promise: Promise.resolve(payload) };
      _forcedSkillDirectivePending = pending;
      ownPending = pending;
      // Tell the user a skill is waiting, with Core's own /use wording.
      try {
        if (typeof showToast === 'function') {
          showToast("Skill `" + name + "` will be used for next turn.");
        }
      } catch (_) { /* optional in older cores */ }
      return payload;
    } catch (_) {
      return null;
    }
  }

  // Load the skill BEFORE creating a chat, so a missing skill never leaves an
  // empty "Untitled" chat behind. The token drops stale work: fast clicks and a
  // chat switch while the fetch is in flight must not arm the wrong skill or
  // report a false "not found".
  function forceSkill(name, token) {
    // Remember the chat that was open when the tile was clicked: ensureSession()
    // would otherwise return whichever chat the user switched to meanwhile, and
    // the prompt would land there.
    var startSid = currentSessionId();
    return fetchSkill(name, startSid)
      .then(function (content) {
        if (token !== activationSeq || currentSessionId() !== startSid) return STALE;
        if (!content) return null;
        return ensureSession().then(function (sessionId) {
          if (token !== activationSeq || !sessionId || currentSessionId() !== sessionId) {
            return STALE;
          }
          return armSkill(name, content, sessionId);
        });
      })
      .catch(function () { return null; });
  }

  // Only ever clear a directive this extension armed for the CURRENT chat. A
  // plain tile in another chat must not disarm the skill waiting in this one.
  function clearForcedSkill() {
    if (ownPending && ownPending.sessionId !== currentSessionId()) return;
    try {
      if (ownPending && typeof _forcedSkillDirectivePending !== 'undefined'
          && _forcedSkillDirectivePending === ownPending) {
        _forcedSkillDirectivePending = null;
      }
    } catch (_) { /* ignore */ }
    ownPending = null;
  }

  // Tile text first, the question below it: a bare question such as
  // "Class and topic: " carries no context for the agent or the reader.
  function composeText(tile) {
    var prompt = String(tile && tile.prompt != null ? tile.prompt : '');
    var label = String(tile && tile.label ? tile.label : '').trim();
    if (!label || tile.labelInPrompt === false) return prompt;
    return label + '\n' + prompt;
  }

  function composerBusy() {
    var input = document.getElementById('msg');
    if (input && String(input.value || '').trim()) return true;
    var files = (typeof S !== 'undefined' && S && Array.isArray(S.pendingFiles))
      ? S.pendingFiles.length : 0;
    return files > 0;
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
    var token = ++activationSeq;
    button.classList.remove('pt-tile-error');
    button.removeAttribute('aria-invalid');
    button.title = tile.tooltip || '';
    clearNotice();

    var skillStep = tile.skill
      ? forceSkill(tile.skill, token).then(function (payload) {
          if (payload === STALE) return false;
          if (!payload) {
            markTileError(button, 'Skill "' + tile.skill + '" was not found or could not be read.');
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
        // A draft or staged attachments must never be replaced or sent by a tile.
        var canSend = tile.mode === 'send' && !composerBusy();
        var done = canSend ? sendPrompt(text) : fillComposer(text);
        if (!done) {
          markTileError(button, 'Composer field not found.');
        }
      })
      .catch(function (err) {
        log('activate failed:', err && err.message);
        markTileError(button, 'Tile could not be run.');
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
    if (tile.mode === 'send') {
      // Touch users never see the tooltip: mark send tiles visually so a tap is
      // not mistaken for a harmless fill.
      var hint = iconMarkup('arrow-up', 14);
      if (hint) {
        var hintHolder = document.createElement('span');
        hintHolder.className = 'pt-send-hint';
        hintHolder.title = 'Sends immediately';
        hintHolder.innerHTML = hint;
        button.appendChild(hintHolder);
      }
      // The SVG is aria-hidden, so give screen readers the cue in text form.
      var srHint = document.createElement('span');
      srHint.className = 'pt-sr';
      srHint.id = 'pt-send-hint-' + index;
      srHint.textContent = 'Sends immediately';
      // The hidden span already joins the button's accessible name, so no
      // aria-describedby: otherwise the cue is announced twice and it would
      // replace the tooltip as the description.
      button.appendChild(srHint);
      button.setAttribute('data-pt-mode', 'send');
    }
    button.addEventListener('click', function () { activate(tile, button); });
    return button;
  }

  /* ------------------------------------------------------------------ grid */

  function renderTiles() {
    if (state.tiles === null) return false;   // config problem: keep core defaults
    var grid = document.querySelector(GRID_SELECTOR);
    if (!grid) return false;
    if (grid.dataset[APPLIED_FLAG] === '1' && state.rendered) return false;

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
    // Core's hide-suggestions setting exists to avoid accidental taps, which is
    // exactly the risk of a send tile. Respect it unless the operator opted out.
    grid.classList.toggle(FORCE_CLASS, state.forceShow === true);
    grid.dataset.ptCount = String(count);
    grid.hidden = count === 0;
    if (count > 0) grid.appendChild(frag);
    state.rendered = true;
    grid.dataset[APPLIED_FLAG] = '1';
    return true;
  }

  /* ------------------------------------------------------------- scheduling */

  var frame = 0;
  var observer = null;

  function apply() {
    // Opening a new chat hides and shows #emptyState without rebuilding the
    // tiles, so a red tile and its notice from the previous chat would linger.
    var host = document.getElementById(EMPTY_STATE_ID);
    var visible = !!(host && host.style.display !== 'none');
    if (visible && !state.emptyVisible) {
      clearNotice();
      // The notice must be able to come back on the next start screen.
      state.problemShown = false;
      var flagged = document.querySelectorAll('.pt-tile-error');
      for (var i = 0; i < flagged.length; i += 1) {
        flagged[i].classList.remove('pt-tile-error');
        flagged[i].removeAttribute('aria-invalid');
      }
    }
    state.emptyVisible = visible;

    var renderedNow = renderTiles();
    if (state.problem && !state.problemShown) {
      state.problemShown = true;
      showNotice('Prompt Tiles: ' + state.problem + ' — the default suggestions stay in place.');
    }
    if (renderedNow) clearNotice();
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
    var host = document.getElementById(EMPTY_STATE_ID);
    if (host) observer.observe(host, { childList: true, subtree: true });
  }

  function start() {
    // Core announces a chat open BEFORE its network awaits (S.session only
    // changes at the end), so a tile whose skill is still loading would call
    // newSession() on the blank screen and cancel the chat the user clicked.
    // Dropping the pending work here closes that window; the handler returns
    // nothing, so it never affects Core's navigation.
    if (typeof window.registerHermesSessionOpenHandler === 'function') {
      window.registerHermesSessionOpenHandler(function (sid, _data, opts) {
        if (opts && opts.preload === true && sid !== currentSessionId()) activationSeq += 1;
      });
    }
    observer = new MutationObserver(schedule);
    loadConfig().then(function (result) {
      state.tiles = result.tiles;
      state.problem = result.problem;
      state.forceShow = result.forceShow === true;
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
    forceShow: function () { return state.forceShow; },
    composeText: composeText,
    normalizeTiles: normalizeTiles,
    composerBusy: composerBusy,
    reload: function () {
      state.rendered = false;
      state.problemShown = false;
      var grid = document.querySelector(GRID_SELECTOR);
      if (grid) delete grid.dataset[APPLIED_FLAG];
      return loadConfig().then(function (result) {
        state.tiles = result.tiles;
        state.problem = result.problem;
        state.forceShow = result.forceShow === true;
        schedule();
        return result;
      });
    },
  };
})();
