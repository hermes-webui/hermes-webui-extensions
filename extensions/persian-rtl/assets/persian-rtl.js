/**
 * Hermes WebUI — Persian RTL direction engine (chat-only)
 *
 * The old extension set dir on .msg-row and used "first 150 chars contain
 * Persian" as the test. A Persian sentence that starts with a Latin term
 * (e.g. "MD (Measured Depth): ...") was therefore treated as LTR, and list
 * and table rules scoped to .msg-body[dir="rtl"] never applied.
 *
 * This version classifies every prose block inside a .msg-body by letter
 * counts, sets dir on the block and on .msg-body, and leaves code, tables
 * and tool output to CSS. Discovery is confined to .msg-body elements (plus
 * the composer textarea): headings and paragraphs elsewhere in the shell
 * are never given a dir attribute.
 *
 * Activation follows the built-in "Right-to-left chat layout" toggle: the
 * extension is inert while <html> lacks the .chat-content-rtl class, and
 * when the class goes away it removes every dir attribute it owns. The
 * class observer also catches the toggle being applied after this script
 * boots (the app applies saved settings asynchronously).
 */
(() => {
  'use strict';

  const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
  // Same ranges without /g for single-character tests (a global regex
  // carries lastIndex between .test() calls).
  const RTL_CHAR_RE = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  const LETTER_RE = /\p{L}/u;
  const LATIN_RE = /[A-Za-z]/g;
  const BLOCK_SELECTOR = 'p, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, summary, td, th';
  const SKIP_SELECTOR = 'pre, code, kbd, samp, tt, .code-block, .code-header, .katex, .katex-display, .diff-block, .tool-call-group-body, .tool-result, .terminal-container, .xterm';
  const COMPOSER_SELECTOR = 'textarea#msg, .composer-box textarea';

  let active = false;

  // dir attributes this extension set, so the RTL-off path can restore
  // exactly those and leave attributes written by anything else alone.
  const ownedDir = new WeakMap();

  function setOwnedDir(el, dir) {
    ownedDir.set(el, dir);
    if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir);
  }

  function clearOwnedDirs() {
    document.querySelectorAll('.msg-body[dir], .msg-body [dir], textarea[dir]').forEach((el) => {
      if (ownedDir.get(el) === el.getAttribute('dir')) el.removeAttribute('dir');
    });
  }

  function rtlActive() {
    const root = document.documentElement;
    if (root && root.classList && root.classList.contains('chat-content-rtl')) return true;
    const body = document.body;
    return !!(body && body.classList && body.classList.contains('chat-content-rtl'));
  }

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
    // Chat-only boundary: never classify anything outside a message body.
    if (!el.closest('.msg-body')) return;
    if (el.closest(SKIP_SELECTOR)) return;
    const text = visibleText(el);
    if (!text.trim()) return;
    setOwnedDir(el, directionFor(text));
  }

  function processBody(body) {
    if (!body || body.nodeType !== 1 || !body.matches('.msg-body')) return;
    body.querySelectorAll(BLOCK_SELECTOR).forEach(applyDir);
    const text = visibleText(body);
    if (!text.trim()) return;
    setOwnedDir(body, directionFor(text));
  }

  // ---- Composer -----------------------------------------------------------
  // dir="auto" alone loses to Core's `.chat-content-rtl textarea#msg` rule,
  // so classify the draft ourselves: dir follows the first strong
  // character, exactly what dir="auto" would compute without the override.
  function firstStrongDir(text) {
    for (const ch of String(text || '')) {
      if (RTL_CHAR_RE.test(ch)) return 'rtl';
      if (LETTER_RE.test(ch)) return 'ltr';
    }
    return null;
  }

  function updateComposerDir(el) {
    if (!el || el.nodeType !== 1) return;
    const value = typeof el.value === 'string' ? el.value : el.textContent;
    const dir = firstStrongDir(value) || (active ? 'rtl' : 'ltr');
    setOwnedDir(el, dir);
  }

  function updateAllComposers() {
    document.querySelectorAll(COMPOSER_SELECTOR).forEach(updateComposerDir);
  }

  // ---- Mutation queue -----------------------------------------------------
  const queued = new Set();
  let flushTimer = null;

  function queue(el) {
    if (!active || !el || el.nodeType !== 1) return;
    queued.add(el);
    if (flushTimer) return;
    flushTimer = setTimeout(flush, 90);
  }

  function flush() {
    flushTimer = null;
    if (!active) {
      queued.clear();
      return;
    }
    const items = Array.from(queued);
    queued.clear();

    items.forEach((el) => {
      if (!el.isConnected) return;
      if (el.matches && el.matches('.msg-body')) {
        processBody(el);
        return;
      }
      // A container (chat root, message row) that holds whole messages.
      const bodies = el.querySelectorAll ? el.querySelectorAll('.msg-body') : [];
      if (bodies.length) {
        bodies.forEach(processBody);
        return;
      }
      // Anything else must live inside a message body to be classified.
      const body = el.closest ? el.closest('.msg-body') : null;
      if (!body) return;
      if (el.matches && el.matches(BLOCK_SELECTOR)) applyDir(el);
      processBody(body);
    });
  }

  // Queue the block (or body) that contains a mutation target. Targets can
  // be text nodes: appending a text node to a paragraph, replacing one, or
  // editing one with appendData all land here, and the paragraph's full
  // text is reclassified from its current content.
  function queueFromTarget(target) {
    if (!active || !target) return;
    const el = target.nodeType === 1 ? target : target.parentElement;
    if (!el || !el.closest) return;
    const body = el.closest('.msg-body');
    if (!body) return;
    const block = el.closest(BLOCK_SELECTOR);
    queue(block || body);
    if (block) queue(body);
  }

  function scanAll() {
    if (!active) return;
    document.querySelectorAll('.msg-body').forEach(processBody);
  }

  // ---- Activation ---------------------------------------------------------
  function syncActivation() {
    const now = rtlActive();
    if (now === active) return;
    active = now;
    queued.clear();
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (active) {
      scanAll();
      updateAllComposers();
    } else {
      clearOwnedDirs();
    }
  }

  function boot() {
    active = rtlActive();
    if (active) {
      scanAll();
      updateAllComposers();
    }

    if (window.MutationObserver) {
      const chat = document.querySelector('#chat') || document.querySelector('.messages') || document.body;
      if (chat) {
        new MutationObserver((mutations) => {
          if (!active) return;
          for (const mutation of mutations) {
            if (mutation.type === 'childList') {
              // Covers added/removed element nodes and text-node
              // additions/removals (target is the containing block).
              queueFromTarget(mutation.target);
              mutation.addedNodes.forEach((node) => {
                if (node.nodeType === 1) queue(node);
              });
            } else if (mutation.type === 'characterData') {
              queueFromTarget(mutation.target);
            }
          }
        }).observe(chat, { childList: true, subtree: true, characterData: true });
      }

      // The built-in toggle flips .chat-content-rtl on <html>; watch the
      // class so turning it off cleans up and turning it on re-scans,
      // including when the app applies the saved preference after boot.
      const rootObserver = new MutationObserver(syncActivation);
      rootObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      if (document.body) {
        rootObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      }
    }

    // Typing, paste, dictation and restored drafts all surface as input
    // (or focus) events on the composer; keep its dir on first-strong.
    const onComposerEvent = (event) => {
      if (!active) return;
      const target = event.target;
      if (target && target.matches && target.matches(COMPOSER_SELECTOR)) updateComposerDir(target);
    };
    document.addEventListener('input', onComposerEvent);
    document.addEventListener('focusin', onComposerEvent);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
