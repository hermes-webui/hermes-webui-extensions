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
 * when the class goes away it restores the original dir attribute on every
 * element it changed. The
 * class observer also catches the toggle being applied after this script
 * boots (the app applies saved settings asynchronously).
 */
(() => {
  'use strict';

  const RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
  // Letters in right-to-left scripts, by Unicode Script property. Used only
  // together with a letter test (see firstStrongDir), so digits and
  // punctuation inside those blocks (e.g. U+06F1, U+060C) stay neutral.
  const RTL_SCRIPT_RE = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}\p{Script=Hanifi_Rohingya}\p{Script=Old_Hungarian}]/u;
  const LETTER_RE = /\p{L}/u;
  // Strong LTR characters that are not letters: letter numbers (Roman
  // numerals, bidi class L) and circled/squared Latin letters (bidi class
  // L), each full A–Z range. Used both by the fallback classifier and as
  // the candidate signal that lets firstStrongDir trust the native probe.
  const STRONG_NONLETTER_RE = /[\p{Nl}\u24B6-\u24E9\u{1F130}-\u{1F149}\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}]/u;
  const LATIN_RE = /[A-Za-z]/g;
  const HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6';
  const BLOCK_SELECTOR = 'p, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, summary, td, th';
  const SKIP_SELECTOR = 'pre, code, kbd, samp, tt, .code-block, .code-header, .katex, .katex-display, .diff-block, .tool-call-group-body, .tool-result, .terminal-container, .xterm, .csv-table, .csv-table-wrap, .skill-file-path';
  const COMPOSER_SELECTOR = 'textarea#msg, .composer-box textarea';

  let active = false;

  // Changes this extension made to dir attributes, keyed by element with
  // the value it wrote and the pre-existing attribute state to restore.
  // An entry is recorded only when the extension actually changes the
  // attribute — an element whose existing dir already matches the
  // classification is never marked owned. Restoration iterates this map
  // rather than querying the DOM, so nodes moved out of .msg-body or
  // detached and reinserted while inactive are still restored. Entries
  // are dropped on toggle-off, and also when their node leaves the
  // transcript (see releaseSubtree), so discarded transcript generations
  // are not retained by the map while RTL stays enabled.
  const ownedDir = new Map();

  function setOwnedDir(el, dir) {
    const current = el.getAttribute('dir');
    if (current === dir) return;
    const entry = ownedDir.get(el);
    if (entry) {
      entry.written = dir;
    } else {
      ownedDir.set(el, {
        written: dir,
        originalPresent: el.hasAttribute('dir'),
        originalValue: current,
      });
    }
    el.setAttribute('dir', dir);
  }

  // Undo one element's owned change, if the attribute still holds the
  // value this extension wrote. A later value written by someone else is
  // preserved as-is.
  function clearOwnedDir(el) {
    const entry = ownedDir.get(el);
    if (!entry) return;
    ownedDir.delete(el);
    if (el.getAttribute('dir') !== entry.written) return;
    if (entry.originalPresent) el.setAttribute('dir', entry.originalValue);
    else el.removeAttribute('dir');
  }

  function clearOwnedDirs() {
    Array.from(ownedDir.keys()).forEach(clearOwnedDir);
  }

  // A node (and its owned descendants) left the transcript — removed,
  // replaced via innerHTML, or moved out. Restore each owned change and
  // release the entries so discarded generations can be collected. A
  // node deliberately retained and reinserted later is reclassified from
  // its restored original state at that point.
  function releaseSubtree(root) {
    if (!root || root.nodeType !== 1) return;
    // The observer sees removals across the whole document now. Panels,
    // sidebars and workspace lists never carry owned dirs; skip their
    // subtrees unless this node is, contains, or sits inside a .msg-body.
    const ownedRoot = ownedDir.has(root);
    if (!ownedRoot
        && !(root.closest && root.closest('.msg-body'))
        && !(root.querySelector && root.querySelector('.msg-body'))) {
      return;
    }
    if (ownedRoot) clearOwnedDir(root);
    if (root.querySelectorAll) {
      root.querySelectorAll('*').forEach((el) => {
        if (ownedDir.has(el)) clearOwnedDir(el);
      });
    }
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

  function applyDir(el, bodyDir) {
    if (!el || el.nodeType !== 1) return;
    // Chat-only boundary: never classify anything outside a message body.
    if (!el.closest('.msg-body')) return;
    if (el.closest(SKIP_SELECTOR)) return;
    const text = visibleText(el);
    if (!text.trim()) {
      // Text was removed from this block; restore its original dir
      // instead of leaving a stale owned value behind.
      clearOwnedDir(el);
      return;
    }
    let dir = directionFor(text);
    // Section headings in a Persian message often pair a Persian number with
    // an English title ("۳. Time Series — ..."). Letter counts alone keep that
    // heading LTR while its siblings sit RTL, so follow the message when the
    // heading carries any character from an RTL range.
    if (dir === 'ltr' && el.matches(HEADING_SELECTOR)) {
      const body = el.closest('.msg-body');
      const parentDir = bodyDir || (body ? body.getAttribute('dir') : null);
      if (parentDir === 'rtl' && count(text, RTL_RE) > 0) dir = 'rtl';
    }
    setOwnedDir(el, dir);
  }

  function processBody(body) {
    if (!body || body.nodeType !== 1 || !body.matches('.msg-body')) return;
    const text = visibleText(body);
    const bodyDir = text.trim() ? directionFor(text) : null;
    body.querySelectorAll(BLOCK_SELECTOR).forEach((el) => applyDir(el, bodyDir));
    if (!bodyDir) {
      clearOwnedDir(body);
      return;
    }
    setOwnedDir(body, bodyDir);
  }

  // ---- Composer -----------------------------------------------------------
  // dir="auto" alone loses to Core's `.chat-content-rtl textarea#msg` rule,
  // so classify the draft ourselves following the native first-strong
  // contract. Where the engine demonstrably computes dir="auto" direction
  // (verified once on a reusable probe textarea), ask it directly for
  // drafts containing a decisive character — that avoids a hand-maintained
  // range list, covering strong non-letters (U+061C ALM, U+05BE maqaf),
  // embedding controls (not decisive), and supplementary scripts alike.
  // Weak-only drafts keep the caller's default instead of an inherited
  // native value. Where the probe does not work (jsdom, older engines),
  // fall back to
  // a bidi-direction classifier: strong marks are decisive, letters of
  // right-to-left scripts are strong RTL and other letters strong LTR,
  // and embedding controls, digits and punctuation are skipped.
  let nativeProbe = null;
  let nativeProbeWorks = null;

  function nativeFirstStrongDir(text) {
    if (nativeProbeWorks === false) return null;
    try {
      if (!nativeProbe) {
        if (!window.getComputedStyle || !document.body) return null;
        nativeProbe = document.createElement('textarea');
        nativeProbe.setAttribute('dir', 'auto');
        nativeProbe.setAttribute('aria-hidden', 'true');
        nativeProbe.tabIndex = -1;
        nativeProbe.setAttribute('style', 'position:fixed;left:-9999px;top:0;width:1px;height:1px;visibility:hidden;');
        document.body.appendChild(nativeProbe);
        nativeProbe.value = 'hello';
        const en = window.getComputedStyle(nativeProbe).direction;
        nativeProbe.value = '\u0633\u0644\u0627\u0645';
        const fa = window.getComputedStyle(nativeProbe).direction;
        nativeProbeWorks = en === 'ltr' && fa === 'rtl';
        if (!nativeProbeWorks) {
          nativeProbe.remove();
          nativeProbe = null;
          return null;
        }
      }
      nativeProbe.value = String(text || '');
      const dir = window.getComputedStyle(nativeProbe).direction;
      return dir === 'rtl' || dir === 'ltr' ? dir : null;
    } catch (err) {
      nativeProbeWorks = false;
      return null;
    }
  }

  function fallbackFirstStrongDir(text) {
    for (const ch of String(text || '')) {
      // Strong direction marks / non-letter strongs: ARABIC LETTER MARK
      // (AL), RIGHT-TO-LEFT MARK (R), Hebrew maqaf (R), LEFT-TO-RIGHT
      // MARK (L). Embedding controls (U+202A-U+202E, U+2066-U+2069) are
      // deliberately not decisive here.
      if (ch === '\u061C' || ch === '\u200F' || ch === '\u05BE') return 'rtl';
      if (ch === '\u200E') return 'ltr';
      // Letter numbers and circled/squared Latin letters are strong LTR
      // despite not being Unicode letters.
      if (STRONG_NONLETTER_RE.test(ch)) return 'ltr';
      if (!LETTER_RE.test(ch)) continue;
      return RTL_SCRIPT_RE.test(ch) ? 'rtl' : 'ltr';
    }
    return null;
  }

  function firstStrongDir(text) {
    const value = String(text || '');
    if (!value) return null;
    const fallback = fallbackFirstStrongDir(value);
    if (fallback) return nativeFirstStrongDir(value) || fallback;
    // The approximate classifier found nothing decisive. Accept the
    // native result only when the draft contains a character that can be
    // strong without being a letter (see STRONG_NONLETTER_RE); truly
    // weak-only drafts (digits, punctuation, controls) return null so
    // the caller applies its active-mode default, as for empty drafts.
    if (STRONG_NONLETTER_RE.test(value)) return nativeFirstStrongDir(value);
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
      if (!el.isConnected) {
        // Queued, then discarded before the flush: release its subtree
        // instead of retaining it in the ownership map.
        releaseSubtree(el);
        return;
      }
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
      // Watch the whole document, not a specific chat container. The app can
      // replace #chat (session load, hydration, soft navigation) or render the
      // transcript into a different element after boot; an observer bound to
      // the old node goes silent and every later message stays LTR.
      const root = document.body || document.documentElement;
      if (root) {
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
              // Nodes leaving the transcript (removal, innerHTML
              // replacement, reparenting out) release their ownership
              // entries and restore their original dir state.
              mutation.removedNodes.forEach(releaseSubtree);
            } else if (mutation.type === 'characterData') {
              queueFromTarget(mutation.target);
            }
          }
        }).observe(root, { childList: true, subtree: true, characterData: true });
      }

      // Safety net for transcript work the observer could not see, such as a
      // page restored from the back/forward cache. Re-scan when the page is
      // shown or the tab becomes visible again.
      window.addEventListener('pageshow', scanAll);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) scanAll();
      });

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
    document.addEventListener('change', onComposerEvent);
    document.addEventListener('focusin', onComposerEvent);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
