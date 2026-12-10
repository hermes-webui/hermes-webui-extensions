(function () {
  if (window.__hermesMcqV5) return;
  window.__hermesMcqV5 = true;

  const OPT_RE = /^\s*\(?([A-Ea-eক-ঙ])[\)\.\:]\s+(.+)$/s;
  const OPT_PREFIX_RE = /^\s*\(?([A-Ea-eক-ঙ])[\)\.\:]\s+/;
  const Q_NUM_RE = /^\s*(?:Q(?:uestion)?|প্রশ্ন)?\s*(\d+)[\.\)\:\-]\s*/i;
  const INLINE_OPT_SPLIT_RE = /\s+(?=\(?[A-Eক-ঙ][\)\.]\s+)/;
  const BLOCK_TAGS = new Set(['P','DIV','HR','BLOCKQUOTE','UL','OL','LI','TABLE','PRE','H1','H2','H3','H4','H5','H6','SECTION','ARTICLE']);
  const bodyStates = new WeakMap();

  function injectStyles() {
    if (document.getElementById('hermes-mcq-style')) return;
    const s = document.createElement('style');
    s.id = 'hermes-mcq-style';
    s.textContent = `
      .h-mcq-group{display:flex;flex-direction:column;gap:6px;margin:8px 0 14px 0}
      .h-mcq-opt{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:9px 12px;border-radius:10px;border:1px solid rgba(130,130,170,.28);background:rgba(130,130,170,.08);color:inherit;font:inherit;font-size:14px;line-height:1.5;cursor:pointer;transition:all .15s ease}
      .h-mcq-opt:hover{background:rgba(99,102,241,.14);border-color:rgba(99,102,241,.55);transform:translateX(2px)}
      .h-mcq-opt.selected{background:rgba(99,102,241,.24);border-color:#6366f1;box-shadow:0 0 0 1px rgba(99,102,241,.45)}
      .h-mcq-badge{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;border-radius:6px;font-weight:700;font-size:12px;background:rgba(130,130,170,.22);flex-shrink:0}
      .h-mcq-opt.selected .h-mcq-badge{background:#6366f1;color:#fff}
      .h-mcq-text{flex:1;min-width:0;word-break:break-word}
      .h-mcq-text .katex{font-size:1.02em} .katex-mathml{display:none!important}
      .h-mcq-text-wrap{margin:6px 0 14px 0}
      .h-mcq-input{width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid rgba(130,130,170,.35);background:rgba(130,130,170,.08);color:inherit;font:inherit;font-size:14px;outline:none;transition:border-color .15s}
      .h-mcq-input:focus{border-color:#6366f1;box-shadow:0 0 0 1px rgba(99,102,241,.45)}
      .h-mcq-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;padding:10px 14px;border-radius:12px;border:1px solid rgba(99,102,241,.4);background:rgba(99,102,241,.12)}
      .h-mcq-count{font-size:13px;font-weight:600}
      .h-mcq-actions{display:flex;gap:8px}
      .h-mcq-btn{padding:7px 14px;border-radius:8px;border:none;font-size:13px;font-weight:600;cursor:pointer;transition:opacity .15s}
      .h-mcq-btn:hover{opacity:.9}
      .h-mcq-submit{background:#6366f1;color:#fff}
      .h-mcq-clear{background:rgba(130,130,170,.25);color:inherit}
    `;
    document.head.appendChild(s);
  }

  function getCleanText(nodeOrList) {
    const nodes = Array.isArray(nodeOrList) ? nodeOrList : [nodeOrList];
    let out = '';
    function walk(n) {
      if (!n) return;
      if (n.nodeType === Node.TEXT_NODE) {
        out += n.nodeValue || '';
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        if (n.classList && (n.classList.contains('katex-mathml') || n.tagName === 'ANNOTATION')) return;
        if (n.tagName === 'BR') { out += '\n'; return; }
        for (const c of n.childNodes) walk(c);
      }
    }
    nodes.forEach(walk);
    return out.replace(/\s+/g, ' ').trim();
  }

  function hasInlineOptions(text) {
    return (/(?:^|\s)\(?A[\)\.]\s+/.test(text) && /\s+\(?B[\)\.]\s+/.test(text)) ||
           (/(?:^|\s)\(?ক[\)\.]\s+/.test(text) && /\s+\(?খ[\)\.]\s+/.test(text));
  }

  // Split a list of inline DOM nodes by <br>, \n, and inline "A) ... B) ..." while preserving KaTeX
  function splitNodeListToChunks(nodeList) {
    let chunks = [[]];
    nodeList.forEach(node => {
      if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'BR') {
        chunks.push([]);
      } else if (node.nodeType === Node.TEXT_NODE && node.nodeValue.includes('\n')) {
        const parts = node.nodeValue.split('\n');
        parts.forEach((part, idx) => {
          if (idx > 0) chunks.push([]);
          if (part.length > 0) chunks[chunks.length - 1].push(document.createTextNode(part));
        });
      } else {
        chunks[chunks.length - 1].push(node);
      }
    });

    const finalChunks = [];
    chunks.forEach(ch => {
      const txt = getCleanText(ch);
      if (!hasInlineOptions(txt)) {
        finalChunks.push(ch);
        return;
      }
      let sub = [[]];
      ch.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) {
          const parts = node.nodeValue.split(INLINE_OPT_SPLIT_RE);
          parts.forEach((part, idx) => {
            if (idx > 0) sub.push([]);
            if (part.length > 0) sub[sub.length - 1].push(document.createTextNode(part));
          });
        } else {
          sub[sub.length - 1].push(node);
        }
      });
      sub.forEach(s => finalChunks.push(s));
    });

    return finalChunks.filter(ch => getCleanText(ch).length > 0);
  }

  // Handle bare text/span/strong nodes dumped directly inside .msg-body after <hr>
  function splitBareInlineRuns(bodyEl) {
    const runs = [];
    let cur = [];
    Array.from(bodyEl.childNodes).forEach(node => {
      const isBlock = node.nodeType === Node.ELEMENT_NODE && BLOCK_TAGS.has(node.tagName);
      if (isBlock) {
        if (cur.length) { runs.push(cur); cur = []; }
      } else {
        cur.push(node);
      }
    });
    if (cur.length) runs.push(cur);

    runs.forEach(run => {
      const chunks = splitNodeListToChunks(run);
      const optCount = chunks.filter(ch => OPT_RE.test(getCleanText(ch))).length;
      if (chunks.length >= 2 && optCount >= 2) {
        const frag = document.createDocumentFragment();
        chunks.forEach(ch => {
          const p = document.createElement('p');
          p.style.margin = '4px 0';
          p.dataset.mcqSplit = '1';
          ch.forEach(n => p.appendChild(n));
          frag.appendChild(p);
        });
        const anchor = run[0];
        if (anchor && anchor.parentNode === bodyEl) {
          bodyEl.insertBefore(frag, anchor);
          run.forEach(n => { if (n.parentNode === bodyEl) bodyEl.removeChild(n); });
        }
      }
    });
  }

  // Handle options inside existing <p> or <li> elements
  function splitOptionsInElement(root) {
    root.querySelectorAll('p, li').forEach(el => {
      if (el.dataset.mcqSplit === '1' || el.closest('.h-mcq-group, pre, code, blockquote')) return;
      if (el.querySelector('p, li, table, pre, button')) return;

      const chunks = splitNodeListToChunks(Array.from(el.childNodes));
      const optCount = chunks.filter(ch => OPT_RE.test(getCleanText(ch))).length;
      if (chunks.length >= 2 && optCount >= 2) {
        el.dataset.mcqSplit = '1';
        const frag = document.createDocumentFragment();
        chunks.forEach(ch => {
          const p = document.createElement('p');
          p.style.margin = '4px 0';
          p.dataset.mcqSplit = '1';
          ch.forEach(n => p.appendChild(n));
          frag.appendChild(p);
        });
        el.replaceWith(frag);
      }
    });
  }

  function stripOptionPrefixFromDom(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.parentElement && n.parentElement.closest('.katex, .katex-inline, .katex-block')) return NodeFilter.FILTER_REJECT;
        return n.nodeValue && n.nodeValue.trim().length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    const firstText = walker.nextNode();
    if (firstText) {
      firstText.nodeValue = firstText.nodeValue.replace(OPT_PREFIX_RE, '');
    }
  }

  function submitSelection(summaryText) {
    const ta = document.getElementById('msg');
    if (!ta) return;
    ta.value = summaryText;
    ta.focus();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => {
      if (typeof window.send === 'function') window.send();
      else {
        const sendBtn = document.querySelector('#sendBtn, button[type="submit"], .send-btn');
        if (sendBtn && !sendBtn.disabled) sendBtn.click();
      }
    }, 60);
  }

  function enhanceBody(bodyEl) {
    if (bodyEl.closest('.user-segment, .user-msg, .msg.user, [data-role="user"]')) return;
    splitBareInlineRuns(bodyEl);
    splitOptionsInElement(bodyEl);

    const candidates = Array.from(bodyEl.querySelectorAll('p, li')).filter(el => {
      if (el.closest('.h-mcq-group, pre, code, blockquote') || el.querySelector('p, li, button')) return false;
      return OPT_RE.test(getCleanText(el));
    });
    if (candidates.length < 2) return;

    const groups = [];
    let cur = [];
    candidates.forEach(el => {
      if (!cur.length) { cur.push(el); return; }
      const prev = cur[cur.length - 1];
      if (prev.nextElementSibling === el) cur.push(el);
      else { if (cur.length >= 2) groups.push(cur); cur = [el]; }
    });
    if (cur.length >= 2) groups.push(cur);
    if (!groups.length) return;

    injectStyles();
    let state = bodyStates.get(bodyEl);
    if (!state) {
      state = { selections: new Map(), bar: null, countEl: null };
      bodyStates.set(bodyEl, state);
    }

    const updateBar = () => {
      const total = bodyEl.querySelectorAll('.h-mcq-group').length;
      if (state.countEl) state.countEl.textContent = `Selected: ${state.selections.size} / ${total}`;
    };

    const existingCount = bodyEl.querySelectorAll('.h-mcq-group').length;

    groups.forEach((optEls, idx) => {
      let qLabel = `${existingCount + idx + 1}`;
      let isMulti = false;
      const firstParent = optEls[0].parentElement;
      const probe = optEls[0].previousElementSibling || (firstParent && firstParent.previousElementSibling);
      if (probe) {
        const txt = getCleanText(probe);
        const m = txt.match(Q_NUM_RE);
        if (m) qLabel = m[1];
        if (/multi[\s-]*(?:select|correct|choice|answer)|multiple\s+(?:correct|choice|answers?|options?)|একাধিক/i.test(txt)) isMulti = true;
      }

      const wrap = document.createElement('div');
      wrap.className = 'h-mcq-group';
      optEls.forEach(el => {
        const clean = getCleanText(el);
        const m = clean.match(OPT_RE);
        if (!m) return;
        const key = m[1].toUpperCase();

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'h-mcq-opt';

        const badge = document.createElement('span');
        badge.className = 'h-mcq-badge';
        badge.textContent = key;

        const textSpan = document.createElement('span');
        textSpan.className = 'h-mcq-text';
        while (el.firstChild) textSpan.appendChild(el.firstChild);
        stripOptionPrefixFromDom(textSpan);

        btn.appendChild(badge);
        btn.appendChild(textSpan);

        btn.onclick = () => {
          if (isMulti) {
            btn.classList.toggle('selected');
            const set = state.selections.get(qLabel) instanceof Set ? state.selections.get(qLabel) : new Set();
            if (btn.classList.contains('selected')) set.add(key); else set.delete(key);
            if (set.size) state.selections.set(qLabel, set); else state.selections.delete(qLabel);
          } else {
            wrap.querySelectorAll('.h-mcq-opt').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            state.selections.set(qLabel, key);
          }
          updateBar();
        };
        wrap.appendChild(btn);
      });

      optEls[0].replaceWith(wrap);
      optEls.slice(1).forEach(el => el.remove());
    });

    // Inject text input for optionless short-answer questions (e.g., Q3 without A/B/C/D)
    bodyEl.querySelectorAll('p, div, li, h3, h4').forEach(el => {
      if (el.dataset.shortAnsDone || el.closest('.h-mcq-group, .h-mcq-bar, .h-mcq-text-wrap, table, pre, code')) return;
      const txt = getCleanText(el);
      const m = txt.match(Q_NUM_RE);
      if (!m) return;
      const next = el.nextElementSibling;
      if (next && (next.classList.contains('h-mcq-group') || next.classList.contains('h-mcq-text-wrap'))) return;
      el.dataset.shortAnsDone = '1';
      const qNum = m[1];
      const boxWrap = document.createElement('div');
      boxWrap.className = 'h-mcq-text-wrap';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'h-mcq-input';
      inp.placeholder = `Type answer for Q${qNum}...`;
      inp.oninput = () => {
        const v = inp.value.trim();
        if (v) state.selections.set(qNum, v);
        else state.selections.delete(qNum);
        updateBar();
      };
      boxWrap.appendChild(inp);
      el.insertAdjacentElement('afterend', boxWrap);
    });

    if (!state.bar || !bodyEl.contains(state.bar)) {
      const bar = document.createElement('div');
      bar.className = 'h-mcq-bar';

      const countSpan = document.createElement('span');
      countSpan.className = 'h-mcq-count';

      const actions = document.createElement('div');
      actions.className = 'h-mcq-actions';

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'h-mcq-btn h-mcq-clear';
      clearBtn.textContent = 'Clear';

      const submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.className = 'h-mcq-btn h-mcq-submit';
      submitBtn.textContent = '🚀 Submit Answers';

      actions.appendChild(clearBtn);
      actions.appendChild(submitBtn);
      bar.appendChild(countSpan);
      bar.appendChild(actions);

      state.bar = bar;
      state.countEl = countSpan;
      clearBtn.onclick = () => {
        state.selections.clear();
        bodyEl.querySelectorAll('.h-mcq-opt').forEach(b => b.classList.remove('selected'));
        bodyEl.querySelectorAll('.h-mcq-input').forEach(i => { i.value = ''; });
        updateBar();
      };
      submitBtn.onclick = () => {
        if (!state.selections.size) return;
        const ordered = Array.from(state.selections.entries()).sort((a, b) => (parseInt(a[0], 10) || 0) - (parseInt(b[0], 10) || 0)).map(([q, ans]) =>
          `Q${q}: ${ans instanceof Set ? Array.from(ans).sort().join('+') : ans}`
        ).join(', ');
        submitSelection(`My MCQ Answers -> ${ordered}`);
      };
      bodyEl.appendChild(bar);
    } else {
      bodyEl.appendChild(state.bar);
    }
    updateBar();
  }

  let timer = null;
  let obsRoot = null;
  const obs = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scanAll, 300);
  });
  function observeScope() {
    obsRoot = document.getElementById('messages') || document.body;
    if (obsRoot) obs.observe(obsRoot, { childList: true, subtree: true });
  }
  function scanAll() {
    obs.disconnect();
    try {
      document.querySelectorAll('.msg-body').forEach(enhanceBody);
    } finally {
      observeScope();
    }
  }
  function boot() {
    observeScope();
    setTimeout(scanAll, 400);
  }
  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot);
})();

;(function () {
  if (window.__hermesPrioV2) return;
  window.__hermesPrioV2 = true;

  function injectPrioStyles() {
    if (document.getElementById('hermes-prio-style')) return;
    const s = document.createElement('style');
    s.id = 'hermes-prio-style';
    s.textContent = `
      .h-prio-1{background:rgba(16,185,129,.22)!important;border-left:4px solid #34d399!important;box-shadow:inset 0 0 12px rgba(52,211,153,.18);filter:brightness(1.12)}
      .h-prio-2{background:rgba(56,189,248,.14)!important;border-left:4px solid #38bdf8!important;filter:brightness(1.04)}
      .h-prio-3{background:rgba(148,163,184,.08)!important;border-left:3px solid rgba(148,163,184,.45)!important;opacity:.86}
      tr.h-prio-1 td,tr.h-prio-2 td,tr.h-prio-3 td{background:transparent!important}
      li.h-prio-1,li.h-prio-2,li.h-prio-3{padding:6px 10px;border-radius:8px;margin:4px 0;list-style-position:inside}
    `;
    document.head.appendChild(s);
  }

  function scanPrio() {
    injectPrioStyles();
    // 1. Tag-based highlight (P1/P2/P3 or emojis)
    document.querySelectorAll('.msg-body tr, .msg-body li').forEach(el => {
      if (el.dataset.prioDone || el.closest('thead, .h-mcq-group')) return;
      const t = el.textContent || '';
      if (/\bP1\b|🔥/.test(t)) { el.classList.add('h-prio-1'); el.dataset.prioDone = '1'; }
      else if (/\bP2\b|⚡/.test(t)) { el.classList.add('h-prio-2'); el.dataset.prioDone = '1'; }
      else if (/\bP3\b|📌/.test(t)) { el.classList.add('h-prio-3'); el.dataset.prioDone = '1'; }
    });

    // 2. Numeric Priority-column fallback (e.g., header "অগ্রাধিকার" / "Priority" / "Rank" with 1, 2, 3...)
    document.querySelectorAll('.msg-body table').forEach(tbl => {
      const th = tbl.querySelector('thead th:first-child, tr:first-child th:first-child');
      if (!th) return;
      const hdr = (th.textContent || '').replace(/\s+/g, '');
      if (!/priority|অগ্রাধিকার|প্রায়োরিটি|প্রায়োরিটি|rank|ক্রম/i.test(hdr)) return;
      tbl.querySelectorAll('tbody tr').forEach(tr => {
        if (tr.dataset.prioDone) return;
        const c1 = tr.querySelector('td:first-child');
        if (!c1) return;
        const m = (c1.textContent || '').trim().match(/^(\d+)$/);
        if (!m) return;
        const n = parseInt(m[1], 10);
        if (n <= 2) tr.classList.add('h-prio-1');
        else if (n <= 4) tr.classList.add('h-prio-2');
        else tr.classList.add('h-prio-3');
        tr.dataset.prioDone = '1';
      });
    });
  }

  let t = null;
  const o = new MutationObserver(() => { clearTimeout(t); t = setTimeout(scanPrio, 300); });
  function observePrio() {
    const scope = document.getElementById('messages') || document.body;
    if (scope) o.observe(scope, { childList: true, subtree: true });
  }
  const boot = () => { observePrio(); setTimeout(scanPrio, 400); };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();

/* === AUTO-KATEX-MESSAGE-FALLBACK === */
(function () {
  function renderMissedLatex(root) {
    if (!window.katex || !root) return;
    const targets = root.querySelectorAll ? root.querySelectorAll('.msg-body') : [];
    targets.forEach((msgRoot) => {
      const walker = document.createTreeWalker(msgRoot, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          if (!n.nodeValue || !n.nodeValue.includes('$')) return NodeFilter.FILTER_REJECT;
          const p = n.parentElement;
          if (!p || p.closest('.katex, .katex-inline, .katex-block, code, pre, script, style, textarea, input')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      const nodes = [];
      let cur;
      while ((cur = walker.nextNode())) nodes.push(cur);

      const MATH_RE = /(\$\$[^$\n]{1,500}\$\$|\$(?!\s)(?:\\.|[^$\\\n]){1,300}(?<!\s)\$)/g;

      nodes.forEach((textNode) => {
        const text = textNode.nodeValue;
        if (!MATH_RE.test(text)) return;
        MATH_RE.lastIndex = 0;

        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        let changed = false;
        let m;

        while ((m = MATH_RE.exec(text)) !== null) {
          const raw = m[0];
          const isBlock = raw.startsWith('$$') && raw.endsWith('$$');
          const expr = isBlock ? raw.slice(2, -2).trim() : raw.slice(1, -1).trim();

          if (!isBlock && /^\d[\d,.]*\s*(?:to|and|-|–)\s*\d/i.test(expr)) continue;

          if (m.index > lastIdx) {
            frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
          }
          const span = document.createElement('span');
          span.className = isBlock ? 'katex-block' : 'katex-inline';
          try {
            span.innerHTML = window.katex.renderToString(expr, {
              displayMode: isBlock,
              throwOnError: false,
              strict: false,
              output: 'html'
            });
            changed = true;
          } catch (_) {
            span.textContent = raw;
          }
          frag.appendChild(span);
          lastIdx = m.index + raw.length;
        }

        if (changed && textNode.parentNode) {
          if (lastIdx < text.length) {
            frag.appendChild(document.createTextNode(text.slice(lastIdx)));
          }
          textNode.parentNode.replaceChild(frag, textNode);
        }
      });
    });
  }

  let timer = null;
  const obs = new MutationObserver(scheduleScan);
  function observeLatex() {
    const scope = document.getElementById('messages') || document.body;
    if (scope) obs.observe(scope, { childList: true, subtree: true });
  }
  function scheduleScan() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      obs.disconnect();
      try {
        renderMissedLatex(document.getElementById('messages') || document.body);
      } finally {
        observeLatex();
      }
    }, 180);
  }

  if (document.body) {
    observeLatex();
    scheduleScan();
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      observeLatex();
      scheduleScan();
    });
  }
})();
