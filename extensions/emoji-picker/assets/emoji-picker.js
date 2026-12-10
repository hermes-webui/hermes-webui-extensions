(function () {
  'use strict';

  if (window.__hermesEmojiPickerLoaded) return;
  window.__hermesEmojiPickerLoaded = true;

  const CATEGORIES = [
    { id: 'recent', icon: '🕒', label: 'Recent', items: [] },
    {
      id: 'smileys', icon: '😀', label: 'Smileys',
      items: [
        ['😀', 'grin smile happy'], ['😂', 'joy laugh lol'], ['😊', 'blush smile warm'], ['🙂', 'slight smile'],
        ['😉', 'wink'], ['😍', 'heart eyes love'], ['🤔', 'think hmm wonder'], ['🧐', 'monocle inspect'],
        ['😎', 'cool sunglasses'], ['🥳', 'party celebrate'], ['😅', 'sweat nervous'], ['😭', 'cry sad'],
        ['😤', 'triumph focus'], ['🤯', 'mind blown'], ['😴', 'sleep tired'], ['🙏', 'pray thanks namaste']
      ]
    },
    {
      id: 'hands', icon: '👍', label: 'Hands',
      items: [
        ['👍', 'thumbs up yes ok'], ['👎', 'thumbs down no'], ['👏', 'clap bravo'], ['🙌', 'hands up hooray'],
        ['🤝', 'handshake deal'], ['✌️', 'peace victory'], ['🤞', 'fingers crossed luck'], ['👌', 'ok perfect'],
        ['💪', 'strong muscle power'], ['✍️', 'write note pen'], ['👀', 'eyes look check'], ['🧠', 'brain mind think']
      ]
    },
    {
      id: 'symbols', icon: '📌', label: 'Symbols',
      items: [
        ['✅', 'check done verified'], ['❌', 'cross error wrong'], ['⚠️', 'warning alert caution'], ['💡', 'idea tip bulb'],
        ['📌', 'pin note important'], ['🔥', 'fire hot lit'], ['⚡', 'zap fast bolt'], ['🎯', 'target goal bullseye'],
        ['🚀', 'rocket launch fast'], ['🎉', 'tada party success'], ['🔍', 'search inspect lens'], ['🛠️', 'tools fix config'],
        ['⚙️', 'gear settings'], ['🔒', 'lock secure'], ['🔓', 'unlock open'], ['♻️', 'recycle sync refresh']
      ]
    },
    {
      id: 'study', icon: '📚', label: 'Study & Tech',
      items: [
        ['📚', 'books study exam'], ['📖', 'open book read'], ['📝', 'memo note write'], ['📊', 'bar chart stats'],
        ['📈', 'chart up growth'], ['📉', 'chart down'], ['💻', 'laptop code pc'], ['🖥️', 'desktop monitor'],
        ['📂', 'folder files'], ['📄', 'document page pdf'], ['🧪', 'test lab experiment'], ['🧮', 'abacus math calc'],
        ['⏰', 'alarm clock cron'], ['📅', 'calendar schedule'], ['🪐', 'saturn planet space'], ['✨', 'sparkles magic']
      ]
    }
  ];

  const STORAGE_KEY = 'hermes-webui-recent-emojis';
  function getOwnedStorage() {
    const extSettings = window.HermesExtensionSettings;
    if (extSettings && typeof extSettings.storageForExtension === 'function') {
      const store = extSettings.storageForExtension('emoji-picker');
      if (store && typeof store.get === 'function' && typeof store.set === 'function') return store;
    }
    return null;
  }

  function getRecent() {
    try {
      const store = getOwnedStorage();
      const raw = store ? store.get('recent') : localStorage.getItem(STORAGE_KEY);
      if (Array.isArray(raw)) return raw;
      return JSON.parse(raw || '[]');
    } catch (_) {
      return [];
    }
  }

  function saveRecent(emoji) {
    const list = [emoji, ...getRecent().filter((e) => e !== emoji)].slice(0, 16);
    try {
      const store = getOwnedStorage();
      if (store) {
        store.set('recent', list);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function injectStyles() {
    if (document.getElementById('hermes-emoji-style')) return;
    const style = document.createElement('style');
    style.id = 'hermes-emoji-style';
    style.textContent = `
      .h-emoji-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:1px solid transparent;background:transparent;color:inherit;font-size:16px;cursor:pointer;transition:background .15s,border-color .15s;flex-shrink:0}
      .h-emoji-btn:hover,.h-emoji-btn.active{background:rgba(128,128,160,.18);border-color:rgba(128,128,160,.35)}
      .h-emoji-popover{position:fixed;z-index:9999;width:300px;max-width:calc(100vw - 24px);background:var(--surface,var(--sidebar,#1a1a2e));color:var(--text,#f0f0f5);border:1px solid var(--border,rgba(255,255,255,.15));border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.45);padding:8px;display:none;flex-direction:column;gap:6px;font-family:inherit}
      .h-emoji-popover.open{display:flex}
      .h-emoji-search{width:100%;box-sizing:border-box;padding:6px 10px;border-radius:8px;border:1px solid var(--border,rgba(255,255,255,.16));background:rgba(0,0,0,.22);color:inherit;font-size:13px;outline:none}
      .h-emoji-tabs{display:flex;gap:4px;border-bottom:1px solid var(--border,rgba(255,255,255,.1));padding-bottom:4px}
      .h-emoji-tab{flex:1;padding:4px 0;border:none;border-radius:6px;background:transparent;cursor:pointer;font-size:15px;opacity:.7;transition:opacity .15s,background .15s}
      .h-emoji-tab:hover,.h-emoji-tab.active{opacity:1;background:rgba(128,128,160,.22)}
      .h-emoji-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;max-height:190px;overflow-y:auto;padding:2px}
      .h-emoji-item{display:flex;align-items:center;justify-content:center;height:32px;border:none;border-radius:6px;background:transparent;font-size:18px;cursor:pointer;transition:transform .1s,background .1s}
      .h-emoji-item:hover{background:rgba(128,128,160,.25);transform:scale(1.15)}
      .h-emoji-empty{grid-column:1/-1;text-align:center;opacity:.6;font-size:12px;padding:16px 0}
    `;
    document.head.appendChild(style);
  }

  function insertAtCursor(emoji) {
    const ta = document.getElementById('msg');
    if (!ta) return;
    const start = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length;
    const end = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : ta.value.length;
    ta.value = ta.value.slice(0, start) + emoji + ta.value.slice(end);
    const pos = start + emoji.length;
    ta.focus();
    try { ta.setSelectionRange(pos, pos); } catch (_) {}
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    saveRecent(emoji);
  }

  let obs = null;

  function mount() {
    const ta = document.getElementById('msg');
    if (!ta || document.getElementById('hermesEmojiBtn')) return;
    if (obs) obs.disconnect();

    injectStyles();

    const btn = document.createElement('button');
    btn.id = 'hermesEmojiBtn';
    btn.type = 'button';
    btn.className = 'h-emoji-btn';
    btn.title = 'Insert Emoji (Alt + E)';
    btn.setAttribute('aria-label', 'Insert Emoji');
    btn.textContent = '😊';

    const box = ta.closest('.composer, .composer-box, .input-box, .chat-input-wrap, form') || ta.parentElement;
    const anyBtn = box && box.querySelector('button:not(#hermesEmojiBtn)');
    const toolbar = (box && box.querySelector('.composer-actions, .composer-toolbar, .input-actions, .composer-footer, .composer-controls'))
      || (anyBtn && anyBtn.parentElement !== box ? anyBtn.parentElement : null);

    if (toolbar) {
      toolbar.insertBefore(btn, toolbar.firstChild);
    } else if (ta.parentElement) {
      ta.parentElement.style.position = ta.parentElement.style.position || 'relative';
      Object.assign(btn.style, { position: 'absolute', right: '44px', bottom: '8px' });
      ta.parentElement.appendChild(btn);
    }

    const pop = document.createElement('div');
    pop.id = 'hermesEmojiPopover';
    pop.className = 'h-emoji-popover';

    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'h-emoji-search';
    search.placeholder = 'Search emoji (check, fire, study)...';

    const tabs = document.createElement('div');
    tabs.className = 'h-emoji-tabs';

    const grid = document.createElement('div');
    grid.className = 'h-emoji-grid';

    pop.appendChild(search);
    pop.appendChild(tabs);
    pop.appendChild(grid);
    pop.onclick = (e) => e.stopPropagation();
    document.body.appendChild(pop);

    let activeCat = getRecent().length ? 'recent' : 'smileys';

    function renderGrid(query) {
      grid.replaceChildren();
      const q = (query || '').trim().toLowerCase();
      let list = [];
      if (q) {
        CATEGORIES.forEach((c) => c.items.forEach(([em, kw]) => {
          if (kw.includes(q) && !list.includes(em)) list.push(em);
        }));
      } else if (activeCat === 'recent') {
        list = getRecent();
      } else {
        list = (CATEGORIES.find((c) => c.id === activeCat) || CATEGORIES[1]).items.map((x) => x[0]);
      }
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'h-emoji-empty';
        empty.textContent = 'No emojis found';
        grid.appendChild(empty);
        return;
      }
      list.forEach((em) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'h-emoji-item';
        item.textContent = em;
        item.onclick = (e) => {
          e.stopPropagation();
          insertAtCursor(em);
          if (activeCat === 'recent' && !search.value) renderGrid('');
        };
        grid.appendChild(item);
      });
    }

    function renderTabs() {
      tabs.replaceChildren();
      CATEGORIES.forEach((c) => {
        const t = document.createElement('button');
        t.type = 'button';
        t.className = 'h-emoji-tab' + (c.id === activeCat && !search.value ? ' active' : '');
        t.title = c.label;
        t.textContent = c.icon;
        t.onclick = (e) => {
          e.stopPropagation();
          activeCat = c.id;
          search.value = '';
          renderTabs();
          renderGrid('');
        };
        tabs.appendChild(t);
      });
    }

    function toggle(force) {
      const next = typeof force === 'boolean' ? force : !pop.classList.contains('open');
      pop.classList.toggle('open', next);
      btn.classList.toggle('active', next);
      if (next) {
        if (activeCat === 'recent' && !getRecent().length) activeCat = 'smileys';
        renderTabs();
        renderGrid(search.value);
        const r = btn.getBoundingClientRect();
        pop.style.top = `${r.top - 298 > 10 ? r.top - 298 : r.bottom + 8}px`;
        pop.style.left = `${Math.min(Math.max(12, r.left - 120), window.innerWidth - 312)}px`;
        setTimeout(() => search.focus(), 20);
      }
    }

    btn.onclick = (e) => { e.stopPropagation(); toggle(); };
    search.oninput = () => { renderTabs(); renderGrid(search.value); };
    document.addEventListener('click', (e) => {
      if (pop.classList.contains('open') && !(e.composedPath && e.composedPath().includes(pop)) && !pop.contains(e.target) && e.target !== btn) {
        toggle(false);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Escape' && pop.classList.contains('open')) {
        toggle(false);
        ta.focus();
      }
    });
  }

  function boot() {
    mount();
    if (!document.getElementById('hermesEmojiBtn')) {
      obs = new MutationObserver(mount);
      const scope = document.getElementById('composerBox') || document.body;
      if (scope) obs.observe(scope, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
