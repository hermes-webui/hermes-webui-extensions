(() => {
  'use strict';

  if (window.__hermesMessageFeedbackLoaded) return;
  window.__hermesMessageFeedbackLoaded = true;

  const CHOICES = [
    { value: 'like', emoji: '👍', label: 'Like' },
    { value: 'dislike', emoji: '👎', label: 'Dislike' },
    { value: 'love', emoji: '❤️', label: 'Love' },
    { value: 'confused', emoji: '😕', label: 'Confused' },
    { value: 'skeptical', emoji: '🤨', label: 'Skeptical' }
  ];
  const VALID_VALUES = new Set(CHOICES.map((c) => c.value));
  const STORAGE_KEY = 'hermes-webui-message-feedback-v1';

  let observer = null;
  let timer = null;

  function currentSessionId() {
    const tagged = document.querySelector('#messages [data-session-id]');
    if (tagged && tagged.dataset.sessionId) return tagged.dataset.sessionId;
    const m = location.pathname.match(/\/session\/([^/?#]+)/);
    return m ? decodeURIComponent(m[1]) : 'default-session';
  }

  function getStore() {
    const extSettings = window.HermesExtensionSettings;
    if (extSettings && typeof extSettings.storageForExtension === 'function') {
      const store = extSettings.storageForExtension('message-feedback');
      if (store && typeof store.get === 'function' && typeof store.set === 'function') return store;
    }
    return null;
  }

  function loadAll() {
    try {
      const store = getStore();
      const raw = store ? store.get('reactions') : localStorage.getItem(STORAGE_KEY);
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
      const parsed = JSON.parse(raw || '{}');
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveSessionMap(sid, sessionMap) {
    try {
      const all = loadAll();
      if (Object.keys(sessionMap).length) all[sid] = sessionMap;
      else delete all[sid];
      const store = getStore();
      if (store) {
        store.set('reactions', all);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function getSelected(sid, msgIdx) {
    const all = loadAll();
    const sm = all[sid];
    if (!sm || typeof sm !== 'object' || Array.isArray(sm)) return '';
    const v = sm[String(msgIdx)];
    return VALID_VALUES.has(v) ? v : '';
  }

  function isEligibleAssistantRow(row) {
    if (!row || !row.classList) return false;
    if (row.dataset.role !== 'assistant') return false;
    if (row.hidden || row.getAttribute('aria-hidden') === 'true') return false;
    if (row.classList.contains('assistant-segment-anchor') ||
        row.classList.contains('assistant-segment-worklog-source')) return false;
    return Boolean(row.querySelector('.msg-foot .msg-actions'));
  }

  function wireRow(row) {
    if (!isEligibleAssistantRow(row)) return;
    const actions = row.querySelector('.msg-foot .msg-actions');
    if (!actions || actions.querySelector('[data-hwx-feedback="1"]')) return;

    const msgIdx = row.dataset.sessionMsgIdx || row.dataset.msgIdx;
    if (msgIdx == null || msgIdx === '') return;

    const sid = currentSessionId();
    const selected = getSelected(sid, msgIdx);

    const group = document.createElement('span');
    group.className = 'hwx-feedback-group';
    group.dataset.hwxFeedback = '1';
    group.dataset.sessionId = sid;
    group.dataset.messageIndex = String(msgIdx);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Response feedback');

    for (const choice of CHOICES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'msg-action-btn hwx-feedback-btn';
      btn.dataset.feedbackValue = choice.value;
      btn.title = choice.label;
      btn.setAttribute('aria-label', choice.label);
      btn.setAttribute('aria-pressed', selected === choice.value ? 'true' : 'false');
      btn.textContent = choice.emoji;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const curSid = group.dataset.sessionId;
        const curIdx = group.dataset.messageIndex;
        const prev = getSelected(curSid, curIdx);
        const next = prev === choice.value ? '' : choice.value;

        const all = loadAll();
        const sm = (all[curSid] && typeof all[curSid] === 'object' && !Array.isArray(all[curSid])) ? { ...all[curSid] } : {};
        if (next) sm[String(curIdx)] = next;
        else delete sm[String(curIdx)];
        saveSessionMap(curSid, sm);

        for (const sib of group.querySelectorAll('.hwx-feedback-btn')) {
          sib.setAttribute('aria-pressed', sib.dataset.feedbackValue === next ? 'true' : 'false');
        }
      });
      group.appendChild(btn);
    }

    const slot = actions.querySelector('[data-extension-message-actions]') || actions;
    slot.appendChild(group);
  }

  function scan() {
    const container = document.getElementById('messages');
    if (!container) return;
    if (observer) observer.disconnect();
    try {
      container.querySelectorAll('.msg-row[data-role="assistant"]').forEach(wireRow);
    } finally {
      observeContainer(container);
    }
  }

  function scheduleScan() {
    clearTimeout(timer);
    timer = setTimeout(scan, 100);
  }

  function observeContainer(container) {
    if (!container) return;
    if (!observer) observer = new MutationObserver(scheduleScan);
    observer.observe(container, { childList: true, subtree: true });
  }

  function boot() {
    const container = document.getElementById('messages');
    if (container) {
      scan();
    } else {
      const rootObs = new MutationObserver(() => {
        const msgBox = document.getElementById('messages');
        if (msgBox) {
          rootObs.disconnect();
          scan();
        }
      });
      if (document.body) rootObs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
