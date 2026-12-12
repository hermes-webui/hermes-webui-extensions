/**
 * Hermes WebUI — Persian RTL direction engine (chat-only)
 *
 * The old extension set dir on .msg-row and used "first 150 chars contain
 * Persian" as the test. A Persian sentence that starts with a Latin term
 * (e.g. "MD (Measured Depth): ...") was therefore treated as LTR, and list
 * and table rules scoped to .msg-body[dir="rtl"] never applied.
 *
 * This version classifies every prose block by letter counts, sets dir on the
 * block and on .msg-body, and leaves code, tables and tool output to CSS.
 */
(() => {
  'use strict';

  const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
  const LATIN_RE = /[A-Za-z]/g;
  const BLOCK_SELECTOR = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, td, th, summary';
  const SKIP_SELECTOR = 'pre, code, kbd, samp, tt, .code-block, .code-header, .katex, .katex-display, .diff-block, .tool-call-group-body, .tool-result, .terminal-container, .xterm';

  const count = (text, re) => {
    const matches = text.match(re);
    return matches ? matches.length : 0;
  };

  function visibleText(el) {
    let out = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || parent.closest(SKIP_SELECTOR)) continue;
      out += node.nodeValue + ' ';
    }
    // Long URLs and e-mail addresses should not decide a paragraph's direction.
    return out.replace(/https?:\/\/\S+/g, ' ').replace(/\S+@\S+\.\S+/g, ' ');
  }

  function directionFor(text) {
    const rtl = count(text, RTL_RE);
    if (!rtl) return 'ltr';
    const latin = count(text, LATIN_RE);
    if (!latin) return 'rtl';
    return rtl >= Math.max(2, latin * 0.25) ? 'rtl' : 'ltr';
  }

  function applyDir(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.closest(SKIP_SELECTOR)) return;
    const text = visibleText(el);
    if (!text.trim()) return;
    const dir = directionFor(text);
    if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir);
  }

  function processBody(body) {
    if (!body || body.nodeType !== 1) return;
    body.querySelectorAll(BLOCK_SELECTOR).forEach(applyDir);
    const text = visibleText(body);
    if (!text.trim()) return;
    const dir = directionFor(text);
    if (body.getAttribute('dir') !== dir) body.setAttribute('dir', dir);
  }

  const queued = new Set();
  let flushTimer = null;

  function queue(el) {
    if (!el || el.nodeType !== 1) return;
    queued.add(el);
    if (flushTimer) return;
    flushTimer = setTimeout(flush, 90);
  }

  function flush() {
    flushTimer = null;
    const items = Array.from(queued);
    queued.clear();

    items.forEach((el) => {
      if (!el.isConnected) return;
      if (el.matches && el.matches('.msg-body')) {
        processBody(el);
        return;
      }
      if (el.matches && el.matches(BLOCK_SELECTOR)) {
        applyDir(el);
        const body = el.closest('.msg-body');
        if (body) processBody(body);
        return;
      }
      const bodies = el.querySelectorAll ? el.querySelectorAll('.msg-body') : [];
      bodies.forEach(processBody);
      if (!bodies.length && el.querySelectorAll) {
        el.querySelectorAll(BLOCK_SELECTOR).forEach(applyDir);
      }
    });
  }

  function scanAll() {
    document.querySelectorAll('.msg-body').forEach(processBody);
    document.querySelectorAll(BLOCK_SELECTOR).forEach(applyDir);
  }

  function boot() {
    scanAll();

    document.querySelectorAll('textarea#msg, .composer-box textarea').forEach((el) => {
      if (!el.hasAttribute('dir')) el.setAttribute('dir', 'auto');
    });

    const chat = document.querySelector('#chat') || document.querySelector('.messages') || document.body;
    if (!chat || !window.MutationObserver) return;

    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType !== 1) return;
            queue(node);
            const parent = node.parentElement;
            if (parent && parent.closest) {
              const body = parent.closest('.msg-body');
              if (body) queue(body);
            }
          });
        } else if (mutation.type === 'characterData') {
          const parent = mutation.target.parentElement;
          if (!parent || !parent.closest) continue;
          const block = parent.closest(BLOCK_SELECTOR);
          if (block) queue(block);
          else {
            const body = parent.closest('.msg-body');
            if (body) queue(body);
          }
        }
      }
    }).observe(chat, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
