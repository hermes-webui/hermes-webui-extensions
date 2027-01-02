/*
 * upstream-provider — WebUI extension.
 *
 * Adds a chip to the composer toolbar (right after the model chip) showing the
 * OpenRouter upstream provider that served the most recent API call of the open
 * session — the `upstream=<Provider>` value core writes on every
 * "API call #N" line of agent.log (OpenRouter's `provider` field).
 *
 * Data source: GET /api/logs?file=agent&tail=1000 (same-origin, session cookie),
 * filtered to the open session id. Works without any Hermes plugin or WebUI
 * restart. Click the chip to refresh; it polls every 15 s while the tab is visible.
 */
(function () {
  'use strict';

  var CHIP_ID = 'upstreamProviderChip';
  var POLL_MS = 15000;
  var LOG_URL = '/api/logs?file=agent&tail=1000';
  // "2027-01-01 13:41:08,654 INFO [72b840e5eb46] agent.conversation_loop: API call #6: ... upstream=ModelRun ..."
  var LINE_RE = /\[([0-9a-fA-F]{4,})\][^\n]*?\bAPI call #(\d+):[^\n]*?\bupstream=([^\s]+)/;

  var state = { sid: '', upstream: '', counts: {}, total: 0, lastCall: 0, lastTs: '', busy: false };
  var timer = null;

  function currentSessionId() {
    try {
      if (typeof S !== 'undefined' && S && S.session) {
        var id = S.session.session_id || S.session.id || '';
        if (id) return String(id);
      }
    } catch (e) { /* ignore */ }
    var m = /\/session\/([0-9A-Za-z_-]+)/.exec(window.location.pathname || '');
    return m ? m[1] : '';
  }

  function sameSession(a, b) {
    if (!a || !b) return false;
    return a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0;
  }

  function ensureChip() {
    var el = document.getElementById(CHIP_ID);
    if (el) return el;
    var anchor = document.querySelector('.composer-model-wrap') ||
                 document.getElementById('composerModelChip');
    if (!anchor || !anchor.parentNode) return null;
    el = document.createElement('button');
    el.id = CHIP_ID;
    el.type = 'button';
    el.className = 'upstream-chip';
    el.hidden = true;
    el.setAttribute('aria-label', 'OpenRouter upstream provider — click to refresh');
    el.innerHTML =
      '<span class="upstream-chip-icon" aria-hidden="true">' +
        '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
        'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
        '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>' +
      '</span>' +
      '<span class="upstream-chip-label"></span>';
    el.addEventListener('click', function () { refresh(); });
    anchor.insertAdjacentElement('afterend', el);
    return el;
  }

  function render() {
    var el = ensureChip();
    if (!el) return;
    var label = el.querySelector('.upstream-chip-label');
    if (!state.upstream) { el.hidden = true; return; }
    label.textContent = state.upstream;
    var parts = [];
    var names = Object.keys(state.counts).sort(function (a, b) { return state.counts[b] - state.counts[a]; });
    for (var i = 0; i < names.length; i++) {
      parts.push(names[i] + ' \u00d7' + state.counts[names[i]]);
    }
    el.title = 'OpenRouter upstream \u2014 last call #' + state.lastCall + ' served by ' + state.upstream +
      '\nRecent calls (last 1000 log lines): ' + parts.join(', ') + ' \u2014 as of ' + state.lastTs +
      '\nClick to refresh';
    el.hidden = false;
  }

  function parse(lines, sid) {
    var counts = {};
    var total = 0;
    var lastCall = 0;
    var lastUpstream = '';
    var lastTs = '';
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (typeof line !== 'string' || line.indexOf('upstream=') === -1) continue;
      var m = LINE_RE.exec(line);
      if (!m) continue;
      if (!sameSession(m[1], sid)) continue;
      var call = parseInt(m[2], 10) || 0;
      var up = m[3];
      total++;
      counts[up] = (counts[up] || 0) + 1;
      if (call >= lastCall) {
        lastCall = call;
        lastUpstream = up;
        lastTs = line.slice(11, 19); // HH:MM:SS
      }
    }
    return { counts: counts, total: total, lastCall: lastCall, upstream: lastUpstream, lastTs: lastTs };
  }

  function refresh() {
    if (state.busy) return;
    var sid = currentSessionId();
    if (!sid) { state.upstream = ''; render(); return; }
    state.busy = true;
    fetch(LOG_URL, { credentials: 'same-origin', headers: { 'Accept': 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('http ' + res.status); return res.json(); })
      .then(function (data) {
        var parsed = parse((data && data.lines) || [], sid);
        state.sid = sid;
        state.upstream = parsed.upstream;
        state.counts = parsed.counts;
        state.total = parsed.total;
        state.lastCall = parsed.lastCall;
        state.lastTs = parsed.lastTs;
        render();
      })
      .catch(function () { render(); })
      .finally(function () { state.busy = false; });
  }

  function tick() {
    if (document.hidden) return;
    var sid = currentSessionId();
    if (!sameSession(sid, state.sid)) {
      // session switched — drop the old reading until the new one arrives
      state.sid = sid;
      state.upstream = '';
      state.counts = {};
      render();
    }
    refresh();
  }

  function start() {
    if (timer) return;
    refresh();
    // The session id arrives from the boot fetch a moment after DOMContentLoaded;
    // a short burst catches it without waiting a full poll interval.
    setTimeout(tick, 1500);
    setTimeout(tick, 5000);
    timer = setInterval(tick, POLL_MS);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
