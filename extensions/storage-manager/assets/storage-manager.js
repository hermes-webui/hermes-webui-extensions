/* Storage: the git worktrees and Hermes cache folders the sessions left on disk, with what
   removing each one really frees, and a link to the session it came from.

   A page of its own (rail icon), fed by the loopback sidecar through the WebUI proxy. */
(() => {
  'use strict';
  const EXT = 'storage-manager';
  const PANEL = 'x-storage-manager';
  const BASE = `/api/extensions/${EXT}/sidecar/api`;
  const SMALL = 1e6;
  const STALE = 10 * 60;           // seconds after which opening the page rescans
  if (window.__hermesStorageManager) return;
  window.__hermesStorageManager = true;

  const st = {
    result: null, scan: null, job: null, disk: null, readonly: false, error: null,
    filter: 'all', sort: 'size', query: '',
    selected: new Set(), open: new Set(), openSmall: new Set(), kept: new Map(),
    items: new Map(), timer: 0, said: '',
  };
  let page = null, side = null;

  // ── words ──────────────────────────────────────────────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one) => `${(Number(n) || 0).toLocaleString('en')} ${one}${Number(n) === 1 ? '' : 's'}`;
  function bytes(n) {
    if (n < 1e3) return `${n} B`;
    const step = n < 1e6 ? 1 : n < 1e9 ? 2 : 3;
    const value = n / 1000 ** step;
    return `${value < 10 && step > 1 ? value.toFixed(1) : Math.round(value)} ${['', 'KB', 'MB', 'GB'][step]}`;
  }
  function ago(when) {
    const s = Math.max(0, Date.now() / 1000 - when);
    if (s < 90) return 'just now';
    if (s < 5400) return `${Math.round(s / 60)} min ago`;
    if (s < 36 * 3600) return `${Math.round(s / 3600)} h ago`;
    return `${Math.round(s / 86400)} days ago`;
  }
  const home = (path) => {
    const root = st.result && st.result.home;
    return root && path.startsWith(root + '/') ? '~' + path.slice(root.length) : path;
  };
  const session = (id) => (st.result && st.result.sessions[id]) || null;
  const ownerOf = (item) => (item.owner ? item.owner.session : '');

  const KIND = { scratch: 'Scratch', archive: 'Tool output', browser: 'Browser' };
  const FINISHED = {
    merged: 'Pull request merged', closed: 'Pull request closed', 'in-default': 'Merged',
    idle: 'Not written to for a day', 'tree-gone': 'Its worktree is gone', 'tree-finished': 'Its worktree is finished',
    'session-gone': 'Session deleted', 'session-archived': 'Session archived', temp: 'Not written to for an hour',
  };
  const REASON = {
    process: (v) => `In use by ${[...new Set(v.map((h) => h.name))].slice(0, 3).join(', ')}`,
    mount: () => 'Something is mounted inside',
    contains: (v) => `Holds the worktree ${v.join(', ')}`,
    locked: (v) => `Locked: ${v}`,
    broken: () => 'Git cannot read it',
    changed: (v) => (v.count === 1 ? `${v.files[0].replace(/\/$/, '').split('/').pop()} not committed` : plural(v.count, 'uncommitted file')),
    orphans: (v) => `${plural(v, 'commit')} on no branch`,
    work: (v) => {
      const found = v.filter((w) => !w.unread).length;
      return [found && `Unpushed work in ${plural(found, 'clone')}`, unread(v) && `${plural(unread(v), 'clone')} not checked`].filter(Boolean).join(', ');
    },
    recent: (v) => `Written ${ago(v)}`,
    running: () => 'Its session is working',
    linked: (v) => `${v.join(', ')} links into it`,
    skills: (v) => `A script of ${v.join(', ')} names it`,
    foreign: () => 'Holds files of a container',
  };
  const unread = (work) => work.reduce((n, w) => n + (w.unread ? w.more || 1 : 0), 0);
  const BLOCKS = ['process', 'mount', 'contains', 'locked'];
  function verdict(item) {
    const codes = Object.keys(item.reasons);
    const shown = item.verdict === 'blocked' ? codes.filter((c) => BLOCKS.includes(c)) : codes;
    if (shown.length) return shown.map((c) => REASON[c](item.reasons[c])).join(' · ');
    if (item.finished) return FINISHED[item.finished];
    if (item.kind === 'worktree') return item.pull ? 'Pull request open' : 'Not merged';
    if (item.kind === 'scratch') return item.tree === 'current' ? 'Its worktree is still open' : `Written ${ago(item.written)}`;
    return 'Session kept';
  }
  const HOW = {
    metadata: 'Hermes recorded this session for it.',
    command: 'A command of this session named it as it appeared.',
    tree: 'This session was working in its worktree when it appeared.',
    first: 'This session was the first to name it.',
    template: 'This session holds the script that makes folders with such names.',
    output: 'It first showed up in the output of this session.',
  };
  const GUESSED = ['first', 'template', 'output'];

  // ── sizes ──────────────────────────────────────────────────────────────
  /* Files hard-linked between folders come back only when the last folder goes, so what a
     selection frees is not the sum of its lines. */
  function freed(ids) {
    const set = ids instanceof Set ? ids : new Set(ids);
    let sum = 0;
    set.forEach((id) => { const item = st.items.get(id); if (item) sum += item.own; });
    for (const group of st.result.groups) if (group.items.every((id) => set.has(id))) sum += group.bytes;
    return sum;
  }

  // ── filters ────────────────────────────────────────────────────────────
  const FILTERS = [
    ['all', 'Everything', () => true],
    ['removable', 'Safe to remove', (i) => i.verdict === 'removable'],
    ['review', 'Needs a look', (i) => i.verdict === 'review'],
    ['blocked', 'In use', (i) => i.verdict === 'blocked'],
    ['worktree', 'Worktrees', (i) => i.kind === 'worktree'],
    ['scratch', 'Scratch', (i) => i.kind === 'scratch' || i.kind === 'temp'],
    ['session', 'Tool output, browser', (i) => i.kind === 'archive' || i.kind === 'browser'],
  ];
  const ICONS = {
    all: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    removable: '<path d="M20 6 9 17l-5-5"/>',
    review: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5v.01"/>',
    blocked: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    worktree: '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 7.5v9"/><path d="M18 10.5c0 4-6 3.5-11 6"/>',
    scratch: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    session: '<path d="M4 4h16v5H4z"/><path d="M6 9v11h12V9"/><path d="M10 13h4"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    arrow: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const kindIcon = (item) => icon(item.kind === 'temp' ? 'scratch' : ICONS[item.kind] ? item.kind : 'session');

  function visible() {
    if (!st.result) return [];
    const keep = FILTERS.find((f) => f[0] === st.filter)[2];
    const words = st.query.toLowerCase().split(/\s+/).filter(Boolean);
    return st.result.items.filter((item) => {
      if (!keep(item)) return false;
      if (!words.length) return true;
      const owner = session(ownerOf(item));
      const text = [item.name, item.path, item.branch, item.pull && `#${item.pull.number} ${item.pull.title}`,
        owner && owner.title].filter(Boolean).join(' ').toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }

  // ── rendering ──────────────────────────────────────────────────────────
  const $ = (name) => page.querySelector(`[data-f="${name}"]`);
  // The label is what a finger hits: the box itself stays small.
  const tickBox = (attributes) => `<label class="stm-pick"><input type="checkbox" ${attributes}></label>`;
  const box = (id, label, disabled) =>
    tickBox(`data-pick="${esc(id)}" aria-label="${esc(label)}"${st.selected.has(id) ? ' checked' : ''}${disabled ? ' disabled' : ''}`);
  const sessionUrl = (id) => (typeof _sessionUrlForSid === 'function' ? _sessionUrlForSid(id) : `/session/${encodeURIComponent(id)}`);
  function sessionLink(id, arrow) {
    const s = session(id);
    if (!s || s.gone) return `<span class="stm-gone">Deleted session ${esc(id)}</span>`;
    return `<a class="stm-session" href="${esc(sessionUrl(id))}" data-session="${esc(id)}"><span>${esc(s.title)}</span>${arrow ? icon('arrow') : ''}</a>`;
  }
  const link = (pull) => (/^https:\/\//.test(pull.url)
    ? `<a href="${esc(pull.url)}" target="_blank" rel="noopener">#${esc(pull.number)}</a>` : `#${esc(pull.number)}`);

  function row(item) {
    const open = st.open.has(item.id);
    const where = item.kind === 'worktree'
      ? `${esc(item.branch || `detached at ${item.head.slice(0, 9)}`)}${item.pull ? ` · ${link(item.pull)}` : ''}`
      : item.kind === 'temp' ? plural(item.entries, 'folder')
        : item.tree_name ? `belongs to ${esc(item.tree_name)}` : `${KIND[item.kind]} · ${plural(item.files, 'file')}`;
    const step = st.job && st.job.running && st.job.steps.find((s) => s.id === item.id);
    const why = st.kept.get(item.id);
    const state = step && step.state === 'removing' ? 'Removing…' : step && step.state === 'waiting' ? 'Waiting…' : verdict(item);
    return `<li class="stm-item" data-item="${esc(item.id)}">
      ${box(item.id, `Select ${item.name}`, item.verdict === 'blocked')}
      <button type="button" class="stm-name" data-open="${esc(item.id)}" aria-expanded="${open}">
        ${kindIcon(item)}<span class="stm-label">${esc(item.name)}</span></button>
      <span class="stm-where">${where}</span>
      <span class="stm-verdict stm-${esc(item.verdict)}">${esc(state)}</span>
      <span class="stm-size">${bytes(item.own)}</span>
      <button type="button" class="panel-head-btn stm-trash" data-remove="${esc(item.id)}" aria-label="Remove ${esc(item.name)}"${item.verdict === 'blocked' ? ' disabled' : ''}>${icon('trash')}</button>
      ${why ? `<p class="stm-why">Kept: ${esc(why)}.</p>` : ''}
      ${open ? details(item) : ''}
    </li>`;
  }

  function details(item) {
    const lines = [];
    const add = (name, html) => lines.push(`<dt>${name}</dt><dd>${html}</dd>`);
    add('Path', `<code>${esc(home(item.path))}</code>`);
    if (item.born) add('Created', `${esc(new Date(item.born * 1000).toLocaleString())}, last written ${ago(item.written)}`);
    else if (item.written) add('Last written', ago(item.written));
    if (item.owner) add('Session', `${sessionLink(item.owner.session)}. ${HOW[item.owner.how]}${item.owner.sub ? ' Made by one of its subagents.' : ''}`);
    const others = (item.users || []).filter((id) => id !== ownerOf(item));
    if (others.length) add('Also named by', others.map((id) => sessionLink(id)).join('<br>'));
    const elsewhere = item.total - item.own;
    if (elsewhere > SMALL) add('Size', `${bytes(item.total)} in all. ${bytes(elsewhere)} of it is hard-linked from other folders and stays until the last of them goes.`);
    if (item.pull) add('Pull request', `${link(item.pull)} ${esc(item.pull.title)} (${esc(item.pull.state.toLowerCase())})`);
    const git = item.git || {};
    if (git.local && item.branch) add('Commits', `${plural(git.local, 'commit')} on no remote. The branch stays in the clone.`);
    if (git.broken) add('Git', esc(git.broken));
    if (git.changed) add('Uncommitted', files(git.files, git.changed));
    if (git.ignored) add('Ignored by git', files(git.ignored_files, git.ignored));
    if (item.work) add('Clones inside', item.work.map((w) => (w.more ? `${plural(w.more, 'more clone')}, not checked`
      : `<code>${esc(home(w.path))}</code> ${w.unread ? 'git cannot read it' : [w.changed && plural(w.changed, 'uncommitted file'),
        w.commits && plural(w.commits, 'unpushed commit'), w.stashes && (w.stashes === 1 ? '1 stash' : `${Number(w.stashes)} stashes`)].filter(Boolean).join(', ')}`)).join('<br>'));
    if (item.holders) add('Processes', item.holders.slice(0, 8).map((h) => `${esc(h.name)} (${esc(h.pid)})`).join(', '));
    return `<dl class="stm-details">${lines.join('')}</dl>`;
  }
  const files = (names, count) => names.map((n) => `<code>${esc(n)}</code>`).join('<br>') + (count > names.length ? `<br>and ${count - names.length} more` : '');

  function group(id, items) {
    items.sort((a, b) => (st.sort === 'age' ? a.written - b.written : b.own - a.own));
    const small = items.filter((i) => i.own < SMALL);
    const fold = small.length > 1 && !st.query;
    const shown = fold ? items.filter((i) => i.own >= SMALL) : items;
    const open = st.openSmall.has(id);
    const s = session(id);
    const guessed = id && items.every((i) => i.owner && GUESSED.includes(i.owner.how));
    const when = !id ? '' : s && !s.gone ? (s.running ? '<span class="stm-live">working now</span>' : `last active ${ago(s.last)}`) : '';
    return `<section class="stm-group" data-group="${esc(id)}">
      <header>
        ${tickBox(`data-pick-group="${esc(id)}" aria-label="Select everything from this session"`)}
        <h3>${id ? sessionLink(id, true) : 'No session found'}${guessed ? ' <span class="stm-guess">probably</span>' : ''}</h3>
        <span class="stm-when">${when}</span>
        <span class="stm-size">${bytes(freed(items.map((i) => i.id)))}</span>
      </header>
      <ul>${shown.map(row).join('')}${fold ? `<li class="stm-small"><button type="button" data-small="${esc(id)}" aria-expanded="${open}">${icon('chevron')}${plural(small.length, 'small item')}, ${bytes(small.reduce((n, i) => n + i.own, 0))}</button></li>${open ? small.map(row).join('') : ''}` : ''}</ul>
    </section>`;
  }

  /* Redrawing replaces the focused control, and focus must not fall back to the document:
     Enter there is Core's "Allow once" for an approval waiting in the chat (see onKey). */
  const KEYS = ['data-pick', 'data-pick-group', 'data-open', 'data-remove', 'data-small', 'data-filter', 'data-session', 'data-act', 'data-f'];
  const attr = (name, value) => `[${name}="${String(value).replace(/["\\]/g, '\\$&')}"]`;
  function keepFocus(draw) {
    const had = document.activeElement;
    const root = [page, side].find((r) => r && r.contains(had));
    const name = root && KEYS.find((k) => had.hasAttribute(k));
    const key = name && attr(name, had.getAttribute(name));
    draw();
    if (!root || (had.isConnected && !had.disabled && !had.closest('[hidden]'))) return;
    const again = key && root.querySelector(key);
    (again && !again.disabled && !again.closest('[hidden]') ? again : page).focus({ preventScroll: true });
  }
  function render() { if (page) keepFocus(draw); }
  function draw() {
    renderStatus();
    renderSide();
    const list = $('list');
    if (!st.result) { list.innerHTML = ''; renderBar(); return; }
    const groups = new Map();
    visible().forEach((item) => {
      const id = ownerOf(item);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(item);
    });
    const weight = new Map([...groups].map(([id, items]) => [id, freed(items.map((i) => i.id))]));
    const last = (id) => (session(id) || {}).last || 0;
    const order = [...groups.keys()].sort((a, b) => (!a) - (!b)
      || (st.sort === 'age' ? last(a) - last(b) : weight.get(b) - weight.get(a)));
    list.innerHTML = order.map((id) => group(id, groups.get(id))).join('')
      || `<p class="stm-empty">${st.query ? 'Nothing matches this search.' : 'Nothing here.'}</p>`;
    renderBar();
  }

  function renderSide() {
    if (!side) return;
    const items = st.result ? st.result.items : [];
    side.querySelector('[data-f="filters"]').innerHTML = FILTERS.map(([key, label, keep]) => {
      const mine = items.filter(keep);
      return `<button type="button" class="side-menu-item${st.filter === key ? ' active' : ''}" data-filter="${key}" aria-pressed="${st.filter === key}">
        ${icon(key)}<span>${label}</span><span class="stm-count">${mine.length ? bytes(freed(mine.map((i) => i.id))) : '0'}</span></button>`;
    }).join('');
    const disk = side.querySelector('[data-f="disk"]');
    disk.hidden = !st.disk;
    if (st.disk) {
      const used = 1 - st.disk.free / st.disk.total;
      disk.innerHTML = `<div class="stm-meter${used > 0.95 ? ' stm-full' : ''}"><i style="width:${(used * 100).toFixed(1)}%"></i></div>
        ${bytes(st.disk.free)} free of ${bytes(st.disk.total)}`;
    }
    $('filter').value = st.filter;
  }

  function renderStatus() {
    const scan = st.scan || {};
    // Only the first part is read out: the second changes several times a second.
    const status = scan.running ? 'Scanning' : st.result ? `Scanned ${ago(st.result.at)}` : '';
    if ($('status').textContent !== status) $('status').textContent = status;
    $('where').textContent = scan.running && scan.total ? ` ${scan.done} of ${scan.total}: ${scan.label}` : '';
    $('progress').hidden = !scan.running;
    $('progress').firstElementChild.style.width = `${scan.total ? (scan.done * 100) / scan.total : 0}%`;
    $('scan').disabled = !!scan.running || !!(st.job && st.job.running) || !!st.error;
    const notice = $('notice');
    const left = st.result && st.result.left_out;
    const text = st.error ? problem(st.error) : scan.error ? `The scan failed: ${esc(scan.error)}`
      : left ? `${plural(left.items, 'more item')}, ${bytes(left.bytes)} together, did not fit in the answer: only the largest are listed.` : '';
    notice.hidden = !text;
    if (st.said !== text) notice.innerHTML = st.said = text;
  }

  /* What the proxy or the sidecar said, and the next step when the answer identifies it. */
  function problem(error) {
    const said = String(error.message || error);
    const low = said.toLowerCase();
    let step = '';
    if (error.status === 403 && low.includes('consent')) step = 'Allow the extension to reach its local service: <button type="button" class="logs-copy compact" data-act="settings">Open Settings → Extensions</button>, then Diagnostics → Loopback sidecars → Storage → Approve proxy consent.';
    else if (error.status === 403 && low.includes('auth')) step = 'Set a password in Settings: the WebUI only lets a protected instance reach a local service.';
    else if (error.status === 502 || error.status === 504) step = 'Its local service does not answer: <code>systemctl --user restart hermes-storage-manager</code>';
    else if (error.status === 401 || error.status === 503) step = 'Approve the proxy again in Settings → Extensions.';
    return `<strong>${esc(said)}.</strong> ${step}`;
  }

  function renderBar() {
    const bar = $('bar');
    const job = st.job;
    page.querySelectorAll('[data-pick]').forEach((input) => { input.checked = st.selected.has(input.dataset.pick); });
    page.querySelectorAll('[data-pick-group]').forEach((input) => {
      const ids = pickable(input.dataset.pickGroup);
      const chosen = ids.filter((id) => st.selected.has(id)).length;
      input.checked = !!ids.length && chosen === ids.length;
      input.indeterminate = chosen > 0 && chosen < ids.length;
      input.disabled = !ids.length;
    });
    const all = visible().filter((i) => i.verdict !== 'blocked');
    const chosen = all.filter((i) => st.selected.has(i.id)).length;
    const every = $('all');
    every.checked = !!all.length && chosen === all.length;
    every.indeterminate = chosen > 0 && chosen < all.length;
    every.disabled = !all.length;
    if (job && job.running) {
      const at = job.steps.filter((s) => s.state === 'removed' || s.state === 'kept').length;
      const now = job.steps.find((s) => s.state === 'removing');
      bar.hidden = false;
      bar.innerHTML = `<span>Removing ${Math.min(at + 1, job.steps.length)} of ${job.steps.length}${now ? `: ${esc(now.name)}` : ''}</span>`;
      return;
    }
    bar.hidden = !st.selected.size;
    if (!st.selected.size) return;
    bar.innerHTML = `<span><strong>${plural(st.selected.size, 'item')}</strong> selected, frees <strong>${bytes(freed(st.selected))}</strong></span>
      <button type="button" class="logs-copy" data-act="clear">Clear</button>
      <button type="button" class="logs-copy stm-danger" data-act="remove"${st.readonly ? ' disabled' : ''}>Remove…</button>`;
  }
  const pickable = (owner) => visible().filter((i) => ownerOf(i) === owner && i.verdict !== 'blocked').map((i) => i.id);

  // ── removal ────────────────────────────────────────────────────────────
  function lossOf(item) {
    const git = item.git || {};
    const parts = [];
    if (git.broken) parts.push('git cannot read it, so nobody knows what it holds');
    if (git.changed) parts.push(`${plural(git.changed, 'uncommitted file')} (${git.files.slice(0, 3).join(', ')}${git.changed > 3 ? ', …' : ''})`);
    if (git.orphans) parts.push(`${plural(git.orphans, 'commit')} on no branch`);
    if (item.work) {
      const found = item.work.filter((w) => !w.unread).map((w) => w.path.slice(item.path.length + 1) || item.name);
      if (found.length) parts.push(`unpushed work in ${found.slice(0, 3).join(', ')}${found.length > 3 ? ', …' : ''}`);
      if (unread(item.work)) parts.push(`whatever ${plural(unread(item.work), 'unchecked clone')} inside hold`);
    }
    return parts.join('; ');
  }
  const LOSS = ['broken', 'changed', 'orphans', 'work'];
  function cut(lines, max) {
    return lines.length > max ? [...lines.slice(0, max), `… and ${lines.length - max} more`] : lines;
  }

  async function ask(ids) {
    const items = ids.map((id) => st.items.get(id)).filter((i) => i && i.verdict !== 'blocked');
    if (!items.length) return;
    const seen = st.result.at;
    const lost = items.filter(lossOf);
    const risky = items.filter((i) => Object.keys(i.reasons).some((c) => !LOSS.includes(c)));
    const message = [cut(items.map((i) => `• ${i.name}${i.kind === 'worktree' && i.branch ? ` (branch ${i.branch} stays)` : ''}`), 10).join('\n')];
    if (lost.length) message.push(`Lost for good:\n${cut(lost.map((i) => `• ${i.name}: ${lossOf(i)}`), 8).join('\n')}`);
    const ignored = items.filter((i) => i.git && i.git.ignored);
    if (ignored.length) {
      message.push(`Files git ignores go too:\n${cut(ignored.map((i) => `• ${i.name}: ${i.git.ignored_files.slice(0, 4).join(', ')}${i.git.ignored > 4 ? ', …' : ''}`), 8).join('\n')}`);
    }
    if (risky.length) {
      message.push(`Possibly still needed:\n${cut(risky.map((i) => `• ${i.name}: ${Object.keys(i.reasons).filter((c) => !LOSS.includes(c)).map((c) => REASON[c](i.reasons[c])).join(', ')}`), 8).join('\n')}`);
    }
    const options = {
      title: `Remove ${items.length === 1 ? items[0].name : plural(items.length, 'item')} and free ${bytes(freed(ids))}?`,
      message: message.join('\n\n'), confirmLabel: lost.length ? 'Remove and lose this work' : 'Remove',
      danger: true, focusCancel: lost.length > 0 || risky.length > 0,
    };
    const yes = typeof showConfirmDialog === 'function' ? await showConfirmDialog(options) : window.confirm(`${options.title}\n\n${options.message}`);
    if (!yes) return;
    try {
      await call('POST', '/remove', { at: seen, items: items.map((i) => ({ id: i.id, accept: Object.keys(i.reasons) })) });
      items.forEach((i) => st.kept.delete(i.id));
      st.selected.clear();
    } catch (error) { toast(`Nothing was removed: ${error.message}`, 'error'); }
    tick();
  }

  function finished(job) {
    const kept = job.steps.filter((s) => s.state === 'kept');
    kept.forEach((s) => st.kept.set(s.id, s.why));
    const gone = job.steps.length - kept.length;
    const said = [];
    if (gone) said.push(`Removed ${plural(gone, 'item')}, ${bytes(job.freed)} freed.`);
    if (kept.length) said.push(`Kept ${kept.length === 1 ? `${kept[0].name}: ${kept[0].why}` : `${kept.length} items; the reason is on each line`}.`);
    toast(said.join(' '), kept.length ? 'error' : 'success');
  }
  function toast(text, type) { if (typeof showToast === 'function') showToast(text, undefined, type); }

  // ── sidecar ────────────────────────────────────────────────────────────
  async function call(method, path, body) {
    const answer = await fetch(BASE + path, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await answer.json().catch(() => null);
    if (!answer.ok || !data) throw Object.assign(new Error((data && data.error) || `HTTP ${answer.status}`), { status: answer.status });
    return data;
  }

  function take(data) {
    const before = st.job;
    st.scan = data.scan; st.job = data.job; st.disk = data.disk; st.readonly = data.readonly; st.error = null;
    if ('result' in data) {
      st.result = data.result;
      st.items = new Map((data.result ? data.result.items : []).map((i) => [i.id, i]));
      st.selected.forEach((id) => { const i = st.items.get(id); if (!i || i.verdict === 'blocked') st.selected.delete(id); });
    }
    return !!(before && before.running && !data.job.running);
  }

  /* While something runs only the light route is polled; the list is fetched once it is over. */
  async function tick() {
    clearTimeout(st.timer);
    if (!isActive()) return;
    const busy = (st.scan && st.scan.running) || (st.job && st.job.running);
    try {
      const wasScanning = st.scan && st.scan.running;
      const done = take(await call('GET', busy ? '/progress' : '/state'));
      if (done) finished(st.job);
      if (busy && !st.scan.running && !st.job.running) {
        if (wasScanning) st.kept.clear();
        take(await call('GET', '/state'));
        await released();
        render();
      } else if (busy) keepFocus(() => { renderStatus(); renderBar(); renderSteps(); });
      else { await released(); render(); }
    } catch (error) { st.error = error; keepFocus(renderStatus); }
    const running = !st.error && ((st.scan && st.scan.running) || (st.job && st.job.running));
    if (running) st.timer = setTimeout(tick, 700);
    else if (st.error) st.timer = setTimeout(tick, 5000);
  }
  function renderSteps() {
    if (!st.job || !st.job.running) return;
    st.job.steps.forEach((step) => {
      const line = page.querySelector(attr('data-item', step.id));
      if (!line) return;
      line.classList.toggle('stm-leaving', step.state === 'removed');
      const text = { waiting: 'Waiting…', removing: 'Removing…', removed: 'Removed', kept: 'Kept' }[step.state];
      line.querySelector('.stm-verdict').textContent = text;
    });
  }
  /* A list redrawn between press and release would give the click to another line. */
  let pressed = false, wake = null;
  const released = () => new Promise((go) => {
    if (!pressed) { go(); return; }
    wake = go;
    setTimeout(go, 3000);
  });
  function onPress(event) {
    pressed = event.type === 'pointerdown' && page.contains(event.target);
    if (!pressed && wake) { setTimeout(wake); wake = null; }  // after the click
  }

  async function scan() {
    try { await call('POST', '/scan'); } catch (error) { if (error.status !== 409) st.error = error; }
    await tick();
  }

  // ── page ───────────────────────────────────────────────────────────────
  const main = () => document.querySelector('main.main');
  const isActive = () => !!page && main().classList.contains(`showing-${PANEL}`);

  function build() {
    page = document.createElement('div');
    page.id = 'mainStorageManager';
    page.className = 'main-view';
    page.tabIndex = -1;
    page.innerHTML = `
      <div class="main-view-header">
        <div><div class="main-view-title">Storage</div><div class="logs-status"><span data-f="status" role="status"></span><span data-f="where" aria-hidden="true"></span></div></div>
        <div class="main-view-actions"><button type="button" class="logs-copy compact" data-f="scan" data-act="scan">Scan again</button></div>
        <div class="stm-progress" data-f="progress" hidden><i></i></div>
      </div>
      <div class="main-view-body stm-body">
        <div class="main-view-content stm-content">
          <div role="status"><div class="stm-notice" data-f="notice" hidden></div></div>
          <div class="stm-tools">
            ${tickBox('data-f="all" aria-label="Select everything shown"')}
            <input type="search" data-f="query" placeholder="Search a folder, branch or session" aria-label="Search" autocomplete="off" spellcheck="false">
            <select class="stm-narrow" data-f="filter" aria-label="Show">${FILTERS.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select>
            <select data-f="sort" aria-label="Order"><option value="size">Largest first</option><option value="age">Oldest first</option></select>
          </div>
          <div data-f="list"></div>
        </div>
      </div>
      <div class="stm-bar" data-f="bar" hidden></div>`;
    main().appendChild(page);

    side = document.createElement('div');
    side.id = 'panelStorageManager';
    side.className = 'panel-view';
    side.dataset.panelToken = EXT;
    side.innerHTML = `<div class="panel-head"><span>Storage</span></div>
      <div class="side-menu" data-f="filters"></div><div class="stm-disk" data-f="disk" hidden></div>`;
    document.getElementById('panelLogs').parentNode.appendChild(side);

    page.addEventListener('click', onClick);
    page.addEventListener('change', onChange);
    window.addEventListener('keydown', onKey, true);
    ['pointerdown', 'pointerup', 'pointercancel', 'blur'].forEach((type) => window.addEventListener(type, onPress, true));
    $('query').addEventListener('input', (e) => { st.query = e.target.value; render(); });
    side.addEventListener('click', (e) => {
      const button = e.target.closest('[data-filter]');
      if (!button) return;
      setFilter(button.dataset.filter);
      if (!wide() && typeof closeMobileSidebar === 'function') closeMobileSidebar();
    });
  }
  function setFilter(key) { st.filter = key; render(); page.querySelector('.stm-body').scrollTop = 0; }

  /* Core reads Enter as "Allow once" while an approval waits in the chat and no control has
     the focus. This page covers that card: nobody can mean to answer it from here. */
  function onKey(event) {
    if (event.key !== 'Enter' || !isActive()) return;
    if (typeof _isAppDialogOpen === 'function' && _isAppDialogOpen()) return;
    const at = event.target;
    const mine = page.contains(at) || side.contains(at);
    if (at === document.body || at === document.documentElement || (mine && !at.matches('button, a[href], input, select'))) event.stopImmediatePropagation();
  }

  function toggle(set, id) { if (set.has(id)) set.delete(id); else set.add(id); }
  function onClick(event) {
    const at = (sel) => event.target.closest(sel);
    let hit;
    if ((hit = at('[data-session]'))) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
      event.preventDefault();
      openSession(hit.dataset.session);
    } else if ((hit = at('[data-open]'))) {
      const id = hit.dataset.open;
      toggle(st.open, id);
      keepFocus(() => { hit.closest('.stm-item').outerHTML = row(st.items.get(id)); });
    } else if ((hit = at('[data-small]'))) {
      const id = hit.dataset.small;
      toggle(st.openSmall, id);
      render();
    } else if ((hit = at('[data-remove]'))) ask([hit.dataset.remove]);
    else if ((hit = at('[data-act]'))) {
      const act = hit.dataset.act;
      if (act === 'scan') scan();
      else if (act === 'clear') { st.selected.clear(); keepFocus(renderBar); } else if (act === 'remove') ask([...st.selected]);
      else if (act === 'settings') {
        window.switchPanel('settings');
        if (typeof switchSettingsSection === 'function') switchSettingsSection('extensions');
      }
    }
  }
  function onChange(event) {
    const input = event.target;
    const set = (ids, on) => { ids.forEach((id) => (on ? st.selected.add(id) : st.selected.delete(id))); renderBar(); };
    if (input.dataset.pick !== undefined) set([input.dataset.pick], input.checked);
    else if (input.dataset.pickGroup !== undefined) set(pickable(input.dataset.pickGroup), input.checked);
    else if (input.dataset.f === 'all') set(visible().filter((i) => i.verdict !== 'blocked').map((i) => i.id), input.checked);
    else if (input.dataset.f === 'sort') { st.sort = input.value; render(); } else if (input.dataset.f === 'filter') setFilter(input.value);
  }

  // ── navigation ─────────────────────────────────────────────────────────
  const wide = () => (typeof _isDesktopWidth === 'function' ? _isDesktopWidth() : window.innerWidth >= 641);
  const folded = () => typeof _isSidebarCollapsed === 'function' && _isSidebarCollapsed();
  let coreSwitch = null, turn = 0;

  async function show() {
    if (!isActive()) {
      // Core leaves its own panel first (timers, streams, unsaved settings), then this page
      // covers the chat view it falls back to. A navigation made meanwhile wins.
      const mine = ++turn;
      let left;
      try { left = await coreSwitch.call(window, 'chat'); } catch (error) {
        toast(`Could not open Storage: ${error.message}`, 'error');
        return;
      }
      if (left === false || mine !== turn) return;
    }
    [...main().classList].filter((c) => c.startsWith('showing-')).forEach((c) => main().classList.remove(c));
    main().classList.add(`showing-${PANEL}`);
    document.querySelectorAll('[data-panel]').forEach((t) => t.classList.toggle('active', t.dataset.panel === PANEL));
    document.querySelectorAll('.panel-view').forEach((p) => p.classList.toggle('active', p === side));
    title();
    render();
    await tick();
    const old = !st.result || Date.now() / 1000 - st.result.at > STALE;
    if (!st.error && old && !st.scan.running && !st.job.running) scan();
  }
  function hide() {
    if (!isActive()) return;
    main().classList.remove(`showing-${PANEL}`);
    side.classList.remove('active');
    document.querySelectorAll(`[data-panel="${PANEL}"]`).forEach((t) => t.classList.remove('active'));
    clearTimeout(st.timer);
  }
  function title() {
    if (!isActive()) return;
    const name = document.getElementById('appTitlebarTitle');
    const sub = document.getElementById('appTitlebarSub');
    if (name && !name.querySelector('input')) { name.textContent = 'Storage'; name.ondblclick = null; }
    if (sub) sub.hidden = true;
    document.title = 'Storage';
  }
  async function openSession(id) {
    await window.switchPanel('chat');
    if (typeof window.loadSession !== 'function') { window.location.href = sessionUrl(id); return; }
    await window.loadSession(id);
    if (typeof renderSessionListFromCache === 'function') renderSessionListFromCache();
  }
  function onNav(button) {
    if (isActive() && wide() && button.classList.contains('rail-btn')) {
      // Like Core's own icons: the active one folds the sidebar.
      if (folded()) expandSidebar(); else if (typeof toggleSidebar === 'function') toggleSidebar(true);
      return;
    }
    if (wide() && folded()) expandSidebar();
    show();
    if (!wide() && typeof closeMobileSidebar === 'function') closeMobileSidebar();
  }

  function addNav(bar, classes, size, before) {
    if (!bar) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = classes;
    button.dataset.panel = PANEL;
    button.dataset.tooltip = button.dataset.label = 'Storage';
    button.setAttribute('aria-label', 'Storage');
    button.innerHTML = icon('all').replace('<svg', `<svg width="${size}" height="${size}"`).replace('1.8', '1.5');
    button.addEventListener('click', (e) => { e.preventDefault(); onNav(button); });
    bar.insertBefore(button, bar.querySelector(before));
  }

  function wrap(name, make) {
    const core = window[name];
    if (typeof core === 'function') window[name] = make(core);
    return core;
  }
  function install(attempt) {
    if (!main() || !document.getElementById('panelLogs') || typeof window.switchPanel !== 'function') {
      if (attempt < 100) setTimeout(() => install(attempt + 1), 150);
      else console.warn('[storage-manager] WebUI shell not found');
      return;
    }
    build();
    addNav(document.querySelector('.rail'), 'rail-btn nav-tab has-tooltip', 20, '.rail-spacer');
    addNav(document.querySelector('.sidebar-nav'), 'nav-tab has-tooltip has-tooltip--bottom', 18, '[data-panel="settings"]');
    coreSwitch = wrap('switchPanel', (core) => function (name, opts) {
      turn++;
      if (isActive()) {
        hide();
        // Core thinks chat was showing: its icon must open it, not fold the sidebar.
        if (opts && opts.fromRailClick && name === 'chat' && wide()) {
          if (folded()) expandSidebar();
          opts = { ...opts, fromRailClick: false };
        }
      }
      return core.call(this, name, opts);
    });
    // A session opened from elsewhere (notification, palette) must not load behind this page.
    ['newSession', 'loadSession'].forEach((name) => wrap(name, (core) => function (...args) {
      if (isActive()) window.switchPanel('chat');
      return core.apply(this, args);
    }));
    wrap('syncAppTitlebar', (core) => function (...args) {
      const result = core.apply(this, args);
      title();
      return result;
    });
  }
  install(0);
})();
