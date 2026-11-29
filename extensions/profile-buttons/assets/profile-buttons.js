/* Profile Buttons v1.4.3 — local Hermes WebUI extension, no host patches. */
(() => {
  'use strict';
  const ID = 'hermes-profile-buttons';
  const validName = name => typeof name === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(name);

  const COPY = {
    navLabel: ["Hermes profiles", "Профили Hermes"],
    chooseProfiles: ["Choose which profile buttons to show", "Выбрать профили для этой полосы"],
    storageRequired: ["Settings require a WebUI version with extension storage", "Настройка недоступна: требуется WebUI с хранилищем расширений"],
    dragCanceled: ["Reordering canceled", "Перенос отменён"],
    orderUnchanged: ["Profile order unchanged", "Порядок не изменён"],
    orderError: ["Could not save the profile order. Check that your browser allows site storage.", "Не удалось сохранить порядок профилей. Проверьте, разрешено ли браузеру сохранять данные сайта."],
    orderSaved: ["Profile order saved", "Порядок профилей сохранён"],
    moving: ["Moving {name}. Press Esc to cancel.", "Перенос профиля {name}. Escape — отмена."],
    title: ["Profile buttons", "Профили в полосе"],
    hint: ["Choose which profiles to show. Drag buttons in the row to reorder them. These settings stay in this browser. Hidden buttons do not disable profiles.", "Отметьте нужные профили. Порядок кнопок меняется перетаскиванием мышью в полосе. Выбор и порядок сохраняются только в этом браузере и не отключают остальные профили."],
    loading: ["Loading profiles…", "Загрузка профилей…"],
    all: ["Select all", "Выбрать все"],
    none: ["Clear selection", "Снять все"],
    newProfile: ["+ New profile", "+ Новый профиль"],
    newProfileUnavailable: ["This WebUI version does not support creating profiles from here.", "Создание профиля недоступно в этой версии WebUI."],
    newProfileHint: ["Open the WebUI profile form. Unsaved selections will be discarded.", "Открыть штатную форму WebUI. Несохранённые галочки не применяются."],
    cancel: ["Cancel", "Отмена"],
    save: ["Save", "Сохранить"],
    selectionError: ["Could not save the selection. Check that your browser allows site storage.", "Не удалось сохранить выбор. Проверьте, разрешено ли браузеру сохранять данные сайта."],
    formError: ["Could not open the profile creation form.", "Не удалось открыть форму создания профиля."],
    profilesError: ["Could not load profiles. Close this dialog and try again.", "Не удалось загрузить профили. Закройте окно и попробуйте ещё раз."],
    chatsError: ["Could not load chats for this profile", "Не удалось получить список чатов профиля"],
    crossProfileUnavailable: ["Opening chats across profiles is unavailable", "Открытие чата между профилями недоступно"],
    switching: ["Switching to profile {name}", "Переключение на профиль {name}"],
    openChatUnavailable: ["Opening chats is unavailable", "Открытие чата недоступно"],
    switchError: ["Could not switch profiles", "Не удалось переключить профиль"],
    openChatError: ["Could not open the chat for this profile", "Не удалось открыть чат профиля"],
    newChatUnavailable: ["Creating chats is unavailable", "Создание чата недоступно"],
    openProfileError: ["Could not open this profile", "Не удалось открыть профиль"],
    active: ["Active profile: {name}", "Активный профиль: {name}"],
    retry: ["Could not open this profile. Try again.", "Не удалось открыть профиль. Повторите попытку."],
    profileTip: ["Switch to profile {name}", "Переключить на профиль {name}"],
    dragTip: ["Drag to reorder", "Перетащите мышью, чтобы изменить порядок"],
    refreshError: ["Could not refresh the profile list", "Не удалось обновить список профилей"],
  };
  // WebUI updates <html lang> when its language preference changes.
  // English is the default for missing or unsupported languages.
  function languageIndex() {
    return /^ru(?:-|$)/i.test(document.documentElement.lang) ? 1 : 0;
  }

  function text(key, name) {
    const value = COPY[key][languageIndex()];
    return name === undefined ? value : value.replace('{name}', () => name);
  }

  function init() {
    if (document.getElementById(ID)) return;
    const composer = document.getElementById('composerBox');
    if (!composer || !composer.parentElement) return;
    const nav = document.createElement('nav');
    nav.id = ID;
    nav.hidden = true;
    const list = document.createElement('div');
    list.className = 'hpb-list';
    const sessions = document.getElementById('sessionList');
    const extension = window.hermesExt?.register?.('profile-buttons');
    const storage = extension?.settings?.storageOwned ? extension.storage : null;
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'hpb-configure';
    gear.textContent = '\u2699\uFE0E';
    gear.setAttribute('aria-haspopup', 'dialog');
    gear.disabled = !storage;
    const status = document.createElement('span');
    status.className = 'hpb-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    nav.append(list, gear, status);
    composer.insertAdjacentElement('beforebegin', nav);

    let data = null;
    let lastFetch = 0;
    let loading = null;
    let pending = '';
    let renderedKey = '';
    let lastActive = '';
    let editor = null;
    let drag = null;
    let suppressClick = false;
    const recentSessionInTab = new Map();
    const textBindings = new WeakMap();

    function renderText(node) {
      const binding = textBindings.get(node);
      if (!binding) return;
      const next = text(...binding);
      if (node.textContent !== next) node.textContent = next;
    }

    function setText(node, key, name) {
      if (key === undefined) {
        textBindings.delete(node);
        node.textContent = '';
      } else {
        textBindings.set(node, [key, name]);
        renderText(node);
      }
    }

    function localizeButton(button) {
      const tip = text('profileTip', button.dataset.profile);
      button.title = storage ? `${tip}. ${text('dragTip')}` : tip;
    }

    function localize() {
      nav.setAttribute('aria-label', text('navLabel'));
      gear.setAttribute('aria-label', text('chooseProfiles'));
      gear.title = text(storage ? 'chooseProfiles' : 'storageRequired');
      for (const button of list.children) localizeButton(button);
      renderText(status);
      editor?.localize();
    }

    let language = languageIndex();
    localize();
    new MutationObserver(() => {
      const next = languageIndex();
      if (next !== language) {
        language = next;
        localize();
      }
    }).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});

    function selection() {
      const value = storage?.get('selectedProfiles', null);
      return Array.isArray(value) ? new Set(value.filter(validName)) : null;
    }

    function availableProfiles() {
      const active = activeProfile();
      const seen = new Set();
      return (data?.profiles || []).filter(p => {
        if (!p || !validName(p.name) || seen.has(p.name)) return false;
        seen.add(p.name);
        return p.visible !== false || p.name === active;
      });
    }

    function orderedProfiles(profiles) {
      const saved = storage?.get('profileOrder', null);
      const names = Array.isArray(saved) ? [...new Set(saved.filter(validName))] : [];
      const rank = new Map(names.map((name, index) => [name, index]));
      return [...profiles].sort((a, b) => (rank.get(a.name) ?? names.length) - (rank.get(b.name) ?? names.length));
    }

    function clearDropMark() {
      for (const button of list.children) button.classList.remove('hpb-drop-before', 'hpb-drop-after');
    }

    function updateDropMark() {
      if (!drag?.started) return;
      clearDropMark();
      const box = list.getBoundingClientRect();
      drag.inside = drag.x >= box.left && drag.x <= box.right && drag.y >= box.top && drag.y <= box.bottom;
      drag.before = null;
      if (!drag.inside) return;
      const others = [...list.children].filter(button => button !== drag.button);
      const next = others.find(button => {
        const rect = button.getBoundingClientRect();
        return drag.x < rect.left + rect.width / 2;
      });
      if (next) { drag.before = next.dataset.profile; next.classList.add('hpb-drop-before'); }
      else others.at(-1)?.classList.add('hpb-drop-after');
    }

    function scrollDrag() {
      if (!drag?.started) return;
      const box = list.getBoundingClientRect();
      if (drag.y >= box.top && drag.y <= box.bottom && drag.x >= box.left - 24 && drag.x <= box.right + 24) {
        const left = Math.max(0, 28 - (drag.x - box.left));
        const right = Math.max(0, 28 - (box.right - drag.x));
        list.scrollLeft += Math.max(-12, Math.min(12, (right - left) / 2));
      }
      updateDropMark();
      drag.frame = requestAnimationFrame(scrollDrag);
    }

    function finishDrag(commit = false) {
      const current = drag;
      if (!current) return;
      drag = null;
      cancelAnimationFrame(current.frame);
      current.button.classList.remove('hpb-dragging');
      nav.classList.remove('hpb-reordering');
      clearDropMark();
      try {
        if (list.hasPointerCapture?.(current.pointerId)) list.releasePointerCapture(current.pointerId);
      } catch (_) { /* The browser may already have invalidated the pointer. */ }
      if (!current.started) return;
      if (!commit || !current.inside || busy()) { setText(status, 'dragCanceled'); return; }
      // Reorder only visible slots; retain the position of unchecked profiles.
      const saved = storage.get('profileOrder', null);
      const names = [...new Set([
        ...(Array.isArray(saved) ? saved.filter(validName) : []),
        ...availableProfiles().map(profile => profile.name),
      ])];
      const original = [...list.children].map(button => button.dataset.profile);
      const moved = original.filter(name => name !== current.button.dataset.profile);
      const index = current.before === null ? moved.length : moved.indexOf(current.before);
      if (index < 0) return;
      moved.splice(index, 0, current.button.dataset.profile);
      if (JSON.stringify(moved) === JSON.stringify(original)) { setText(status, 'orderUnchanged'); return; }
      const visible = new Set(original);
      let slot = 0;
      const order = names.map(name => visible.has(name) ? moved[slot++] : name);
      let ok = false;
      try {
        ok = storage.set('profileOrder', order) && JSON.stringify(storage.get('profileOrder', null)) === JSON.stringify(order);
      } catch (_) { /* A failed write must never pretend to persist the preview. */ }
      if (!ok) {
        setText(status, 'orderError');
        try { if (typeof showToast === 'function') showToast(status.textContent); } catch (_) { /* Keep pointer cleanup independent of host notifications. */ }
        return;
      }
      setText(status, 'orderSaved');
      sync();
      list.querySelector(`[data-profile="${current.button.dataset.profile}"]`)?.focus({preventScroll: true});
    }

    list.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      finishDrag();
      suppressClick = false;
      if (event.pointerType !== 'mouse') return;
      const button = event.target.closest('.hpb-button');
      if (!button || !storage || busy() || button.disabled || editor || list.children.length < 2) return;
      drag = {button, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        x: event.clientX, y: event.clientY, started: false, inside: false, frame: 0};
    });
    window.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (event.pointerType !== 'mouse' || !(event.buttons & 1) || busy()) { finishDrag(); return; }
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.started && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
      if (!drag.started) {
        drag.started = true;
        suppressClick = true;
        try { list.setPointerCapture(event.pointerId); } catch (_) { finishDrag(); return; }
        drag.button.classList.add('hpb-dragging');
        nav.classList.add('hpb-reordering');
        setText(status, 'moving', drag.button.dataset.profile);
        drag.frame = requestAnimationFrame(scrollDrag);
      }
      event.preventDefault();
      updateDropMark();
    }, {passive: false});
    window.addEventListener('pointerup', event => {
      if (drag && event.pointerId === drag.pointerId) {
        if (event.pointerType !== 'mouse') { finishDrag(); return; }
        if (event.button !== 0) return;
        drag.x = event.clientX;
        drag.y = event.clientY;
        updateDropMark();
        finishDrag(true);
      }
      // The compatibility click follows pointerup before the next task.
      setTimeout(() => { suppressClick = false; }, 0);
    });
    window.addEventListener('pointercancel', event => { if (drag?.pointerId === event.pointerId) finishDrag(); });
    list.addEventListener('lostpointercapture', event => { if (drag?.pointerId === event.pointerId) finishDrag(); });
    list.addEventListener('click', event => {
      if (suppressClick && event.detail !== 0) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
    list.addEventListener('dragstart', event => event.preventDefault());
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drag) {
        if (drag.started) event.preventDefault();
        finishDrag();
      }
    });
    window.addEventListener('blur', () => finishDrag());
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishDrag(); });

    function openEditor(context = {}) {
      if (!storage) return Promise.resolve();
      finishDrag();
      if (editor) { editor.dialog.focus(); return editor.closed; }
      const dialog = document.createElement('dialog');
      dialog.id = 'hpb-config-dialog';
      dialog.setAttribute('aria-labelledby', 'hpb-config-title');
      dialog.setAttribute('aria-describedby', 'hpb-config-description');
      const title = document.createElement('h2');
      title.id = 'hpb-config-title';
      setText(title, 'title');
      const hint = document.createElement('p');
      hint.id = 'hpb-config-description';
      setText(hint, 'hint');
      const tools = document.createElement('div');
      tools.className = 'hpb-dialog-tools';
      const choices = document.createElement('div');
      choices.className = 'hpb-choices';
      setText(choices, 'loading');
      const error = document.createElement('p');
      error.className = 'hpb-dialog-error';
      error.setAttribute('role', 'alert');
      error.hidden = true;
      const footer = document.createElement('div');
      footer.className = 'hpb-dialog-footer';
      const additions = document.createElement('div');
      additions.className = 'hpb-dialog-add';
      function action(label, name, parent, handler) {
        const button = document.createElement('button');
        button.type = 'button';
        setText(button, label);
        button.dataset.action = name;
        button.addEventListener('click', handler);
        parent.appendChild(button);
        return button;
      }
      const all = action('all', 'all', tools, () => {
        for (const box of choices.querySelectorAll('input[data-profile]')) box.checked = true;
      });
      const none = action('none', 'none', tools, () => {
        for (const box of choices.querySelectorAll('input[data-profile]')) box.checked = false;
      });
      const create = action('newProfile', 'create-profile', additions, () => {
        if (typeof openProfileCreate !== 'function') {
          setText(error, 'newProfileUnavailable');
          error.hidden = false;
          return;
        }
        dialog.close('create-profile');
      });
      create.disabled = typeof openProfileCreate !== 'function';
      const localizeCreateTitle = () => {
        create.title = text(create.disabled ? 'newProfileUnavailable' : 'newProfileHint');
      };
      localizeCreateTitle();
      action('cancel', 'cancel', footer, () => dialog.close());
      const save = action('save', 'save', footer, () => {
        const names = [...choices.querySelectorAll('input[data-profile]:checked')].map(box => box.dataset.profile);
        const ok = storage.set('selectedProfiles', names);
        const persisted = storage.get('selectedProfiles', null);
        if (!ok || JSON.stringify(persisted) !== JSON.stringify(names)) {
          setText(error, 'selectionError');
          error.hidden = false;
          return;
        }
        lastActive = '';
        sync();
        dialog.close();
      });
      all.disabled = none.disabled = save.disabled = true;
      dialog.append(title, hint, tools, choices, additions, error, footer);
      document.body.appendChild(dialog);
      let finish;
      const closed = new Promise(resolve => { finish = resolve; });
      editor = {dialog, closed, localize() {
        [title, hint, choices, error, ...dialog.querySelectorAll('button[data-action]')].forEach(renderText);
        localizeCreateTitle();
      }};
      gear.setAttribute('aria-expanded', 'true');
      dialog.addEventListener('close', () => {
        const creating = dialog.returnValue === 'create-profile';
        dialog.remove();
        editor = null;
        gear.setAttribute('aria-expanded', 'false');
        if (!context.restoreFocus && context.opener?.isConnected) context.opener.focus({preventScroll: true});
        finish();
        // Let native Configure release its pending/focus state before navigation.
        if (creating) setTimeout(() => {
          try { openProfileCreate(); }
          catch (_) {
            setText(status, 'formError');
            try { if (typeof showToast === 'function') showToast(status.textContent); } catch (_) { /* Host notification is optional. */ }
          }
        }, 0);
      }, {once: true});
      try { dialog.showModal(); } catch (_) { dialog.remove(); editor = null; gear.setAttribute('aria-expanded', 'false'); finish(); return closed; }
      refresh(true).then(() => {
        if (!dialog.isConnected || !dialog.open) return;
        if (!data) { setText(choices, 'profilesError'); return; }
        const selected = selection();
        textBindings.delete(choices);
        choices.replaceChildren();
        for (const profile of availableProfiles()) {
          const label = document.createElement('label');
          label.className = 'hpb-choice';
          const box = document.createElement('input');
          box.type = 'checkbox';
          box.dataset.profile = profile.name;
          box.checked = selected === null || selected.has(profile.name);
          const name = document.createElement('span');
          name.textContent = profile.name;
          label.append(box, name);
          choices.appendChild(label);
        }
        all.disabled = none.disabled = save.disabled = false;
        choices.querySelector('input')?.focus({preventScroll: true});
      });
      return closed;
    }

    gear.addEventListener('click', () => openEditor({opener: gear}));
    extension?.settings?.registerConfigure?.(openEditor);

    function activeProfile() {
      // S is a classic-script lexical global, not necessarily window.S.
      if (typeof S !== 'undefined' && S && validName(S.activeProfile)) return S.activeProfile;
      const label = document.getElementById('profileChipLabel') || document.getElementById('titlebarProfileLabel');
      return label && validName(label.textContent.trim()) ? label.textContent.trim() : '';
    }

    function nativeBusy() {
      return (typeof _profileSwitchInFlight === 'number' && _profileSwitchInFlight > 0) ||
        (typeof _profileSwitchListEmbargo === 'boolean' && _profileSwitchListEmbargo) ||
        (typeof _sessionListSkeletonActive === 'boolean' && _sessionListSkeletonActive) ||
        ['profileChip', 'titlebarProfileBtn'].some(id => document.getElementById(id)?.classList.contains('switching'));
    }

    function busy() {
      return !!pending || nativeBusy();
    }

    const sessionStorageKey = name => `lastSession:${name}`;
    const validSessionId = sid => typeof sid === 'string' && /^[A-Za-z0-9_-]+$/.test(sid);
    const sessionProfile = session => session.profile || 'default';
    const currentSession = () => typeof S !== 'undefined' ? S.session : null;
    const loadGeneration = () => typeof _loadSessionGeneration === 'number' ? _loadSessionGeneration : null;
    const sidebarRowSelector = '.session-item[data-sid], .session-child-session[data-sid]';
    const renderedRowOwners = new WeakMap();

    function syncSidebarScope() {
      if (!sessions || typeof _showAllProfiles !== 'boolean' ||
          typeof _profileMatchesActiveProfile !== 'function') return;
      if (_showAllProfiles) {
        sessions.querySelectorAll('.hpb-foreign-profile-row').forEach(row => row.classList.remove('hpb-foreign-profile-row'));
        return;
      }
      const active = activeProfile();
      if (!validName(active)) return;
      const rows = sessions.querySelectorAll(sidebarRowSelector);
      if (!rows.length) return;
      // A scoped server list can still acquire locally injected rows while a
      // turn starts, or while the previous chat is mounted during a switch.
      // Never prune host caches: the source turn and its state belong to WebUI.
      const owners = new Map();
      if (typeof _allSessions !== 'undefined' && Array.isArray(_allSessions)) {
        for (const row of _allSessions) {
          if (row?.session_id && validName(row.profile)) owners.set(row.session_id, row.profile);
        }
      }
      const shown = currentSession();
      if (shown?.session_id && validName(shown.profile) && !owners.has(shown.session_id)) {
        owners.set(shown.session_id, shown.profile);
      }
      for (const row of rows) {
        const sid = row.dataset.sid;
        const previous = renderedRowOwners.get(row);
        const owner = owners.get(sid) || (previous?.sid === sid ? previous.owner : '');
        if (owner) renderedRowOwners.set(row, {sid, owner});
        row.classList.toggle('hpb-foreign-profile-row', Boolean(owner && !_profileMatchesActiveProfile(owner, active)));
      }
    }

    function usableSession(session, hasMessages = false) {
      return session && validSessionId(session.session_id) && !session.archived && !session.default_hidden &&
        !session.read_only && !session.is_read_only &&
        !(typeof _isExternalSession === 'function' && _isExternalSession(session)) &&
        (hasMessages || Number(session.message_count) > 0 || session.active_stream_id ||
          session.has_pending_user_message || session.pending_user_message);
    }

    function rememberCurrentSession(session) {
      const name = activeProfile();
      if (!validName(name) || session !== currentSession() ||
          !usableSession(session, typeof S !== 'undefined' && S.messages?.length > 0)) return;
      if (sessionProfile(session) !== name &&
          !(sessionProfile(session) === 'default' && S.activeProfileIsDefault)) return;
      const sid = session.session_id;
      const key = sessionStorageKey(name);
      if (storage?.get(key, null) === sid) recentSessionInTab.delete(name);
      else if (storage?.set(key, sid) && storage.get(key, null) === sid) recentSessionInTab.delete(name);
      else recentSessionInTab.set(name, sid);
    }

    window.registerHermesSessionOpenHandler?.((_sid, session, event) => {
      // The native cross-profile retry uses force + skipProfileResolve. Normal
      // background refreshes should not count as the user visiting a chat.
      const opts = event.opts || {};
      if (event.loaded && (!opts.force || opts.skipProfileResolve) && !opts.externalRefreshReason) {
        rememberCurrentSession(session);
      }
    });

    function chooseExistingSession(sessions, name, saved) {
      const root = availableProfiles().some(profile => profile.name === name && profile.is_default === true);
      const time = row => Number(row.last_message_at || row.updated_at || row.created_at) || 0;
      let newest = null;
      for (const row of sessions) {
        if (!usableSession(row) || (sessionProfile(row) !== name && !(root && sessionProfile(row) === 'default'))) continue;
        if (row.session_id === saved) return row;
        if (!newest || time(row) > time(newest)) newest = row;
      }
      return newest;
    }

    const sessionListOptions = {timeoutMs: 10000, timeoutToast: false, retries: 0};
    const sidebarRows = () => typeof _allSessions !== 'undefined' && Array.isArray(_allSessions) ? _allSessions : null;

    async function sessionsAfterSwitch(name, before) {
      const rows = sidebarRows();
      const scope = typeof _allSessionsScope !== 'undefined' ? _allSessionsScope : null;
      // The full native switch already awaited a sidebar refresh. Reuse only
      // a newly applied, successful WebUI payload scoped to the destination.
      if (rows && rows !== before && scope?.profile === name && scope.allProfiles === false &&
          scope.sidebarSource === 'webui' && typeof _sessionListLoadError !== 'undefined' && !_sessionListLoadError) {
        return rows;
      }
      // The sidebar may be showing the CLI tab, or its refresh may have failed.
      const payload = await api('/api/sessions?sidebar_source=webui&exclude_hidden=1', sessionListOptions);
      if (payload?.active_profile !== name || payload.all_profiles !== false || !Array.isArray(payload.sessions)) {
        throw new Error(text('chatsError'));
      }
      return payload.sessions;
    }

    function switchForExistingChat(name) {
      // Same native branch as opening a row in the All profiles sidebar.
      // WebUI captures this intent synchronously, before its first await.
      if (typeof _profileSwitchOpeningExistingSession !== 'boolean') {
        throw new Error(text('crossProfileUnavailable'));
      }
      const previous = _profileSwitchOpeningExistingSession;
      _profileSwitchOpeningExistingSession = true;
      try { return switchToProfile(name); }
      finally { _profileSwitchOpeningExistingSession = previous; }
    }

    function saveDepartingDraft(sid) {
      if (!sid || typeof _saveComposerDraftNow !== 'function' ||
          currentSession()?.read_only || currentSession()?.is_read_only) return;
      const text = document.getElementById('msg')?.value || '';
      const binding = typeof _peekRestoredGoalContinuationDraft === 'function'
        ? _peekRestoredGoalContinuationDraft() : null;
      const continuation = binding?.id && String(binding.text || '').trim() === text.trim()
        ? binding.id : '';
      return _saveComposerDraftNow(sid, text, S.pendingFiles, continuation);
    }

    async function choose(name) {
      if (busy() || name === activeProfile() || typeof switchToProfile !== 'function' ||
          (typeof _loadingSessionId !== 'undefined' && _loadingSessionId) ||
          (typeof _newSessionInFlight !== 'undefined' && _newSessionInFlight)) return;
      const from = activeProfile();
      const sourceSid = currentSession()?.session_id;
      const loadGen = loadGeneration();
      const switchGen = typeof _profileSwitchGeneration === 'number' ? _profileSwitchGeneration : null;
      const replaced = (gen) => currentSession()?.session_id !== sourceSid || loadGeneration() !== loadGen ||
        (gen !== null && _profileSwitchGeneration !== gen) ||
        (typeof _newSessionInFlight !== 'undefined' && _newSessionInFlight);
      const overtaken = () => nativeBusy() || activeProfile() !== from || replaced(switchGen);
      pending = name;
      setText(status, 'switching', name);
      sync();
      try {
        if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
        const saved = recentSessionInTab.get(name) ?? storage?.get(sessionStorageKey(name), null);
        const hasSaved = validSessionId(saved);
        let target = null;
        if (!hasSaved) {
          const payload = await api('/api/sessions?all_profiles=1&sidebar_source=webui&exclude_hidden=1', sessionListOptions);
          if (overtaken()) {
            setText(status);
            return;
          }
          if (payload?.all_profiles !== true || !Array.isArray(payload.sessions)) {
            throw new Error(text('chatsError'));
          }
          target = chooseExistingSession(payload.sessions, name, null);
        }
        rememberCurrentSession(currentSession());
        if (target || hasSaved) {
          if (typeof loadSession !== 'function') throw new Error(text('openChatUnavailable'));
          // The loader's own draft write would run under the destination profile.
          // Flush before switching, while WebUI still authorizes the source SID.
          await saveDepartingDraft(sourceSid);
          if (overtaken()) {
            setText(status);
            return;
          }
          const before = sidebarRows();
          const nextGen = switchGen === null ? null : switchGen + 1;
          const ok = await switchForExistingChat(name);
          if (replaced(nextGen)) {
            setText(status);
            return;
          }
          if (ok !== true || activeProfile() !== name) throw new Error(text('switchError'));

          if (hasSaved) {
            let rows;
            try {
              rows = await sessionsAfterSwitch(name, before);
            } catch (error) {
              // A failed read is not an empty profile. Restore the departing
              // profile if its chat is still mounted and no newer intent won.
              if (!replaced(nextGen) && !nativeBusy() && activeProfile() === name) {
                await switchForExistingChat(from);
              }
              throw error;
            }
            if (replaced(nextGen) || nativeBusy() || activeProfile() !== name) {
              setText(status);
              return;
            }
            target = chooseExistingSession(rows, name, saved);
          }

          if (target) {
            await loadSession(target.session_id, {skipProfileResolve: true});
            if (activeProfile() !== name || currentSession()?.session_id === sourceSid || !currentSession()) {
              throw new Error(text('openChatError'));
            }
            rememberCurrentSession(currentSession());
          } else if (sourceSid) {
            // Only a confirmed successful scoped list may take the same
            // new-chat fallback that a normal WebUI profile switch would use.
            if (typeof newSession !== 'function') throw new Error(text('newChatUnavailable'));
            const workspaceVisible = typeof _workspacePanelMode !== 'undefined' && _workspacePanelMode !== 'closed';
            await newSession(false, {awaitWorkspaceLoad: workspaceVisible, worktree: false});
            if (activeProfile() !== name || currentSession()?.session_id === sourceSid || !currentSession()) {
              throw new Error(text('openProfileError'));
            }
          }
        } else {
          await switchToProfile(name);
          if (activeProfile() !== name) {
            setText(status, 'switchError');
            return;
          }
        }
        setText(status, 'active', activeProfile());
      } catch (_) {
        setText(status, 'retry');
        if (typeof showToast === 'function') showToast(status.textContent);
      } finally {
        pending = '';
        sync();
      }
    }

    function sync() {
      syncSidebarScope();
      if (!data || !Array.isArray(data.profiles)) return;
      const active = activeProfile();
      const selected = selection();
      const profiles = orderedProfiles(availableProfiles()).filter(p => selected === null || selected.has(p.name));
      nav.hidden = data.single_profile_mode === true;
      const key = JSON.stringify(profiles.map(p => p.name));
      if (drag && (key !== renderedKey || nav.hidden || busy())) finishDrag();
      if (key !== renderedKey) {
        renderedKey = key;
        list.replaceChildren();
        for (const p of profiles) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'hpb-button';
          button.dataset.profile = p.name;
          button.textContent = p.name;
          localizeButton(button);
          button.addEventListener('click', () => choose(p.name));
          list.appendChild(button);
        }
      }
      const switching = busy();
      nav.setAttribute('aria-busy', String(switching));
      for (const button of list.children) {
        const selected = button.dataset.profile === active;
        button.setAttribute('aria-pressed', String(selected));
        button.disabled = switching || typeof switchToProfile !== 'function';
        button.classList.toggle('hpb-pending', button.dataset.profile === pending);
      }
      // Only scroll this row; never scroll the conversation or the page.
      if (active !== lastActive && !nav.hidden && nav.getClientRects().length) {
        lastActive = active;
        const selected = [...list.children].find(b => b.dataset.profile === active);
        if (selected) {
          const r = selected.getBoundingClientRect();
          const box = list.getBoundingClientRect();
          if (r.left < box.left) list.scrollLeft -= box.left - r.left;
          else if (r.right > box.right) list.scrollLeft += r.right - box.right;
        }
      }
    }

    async function refresh(force = false) {
      if (loading || (!force && Date.now() - lastFetch < 60000)) return loading;
      loading = (async () => {
        try {
          const result = typeof _profileDropdownFetchFresh === 'function'
            ? await _profileDropdownFetchFresh()
            : (typeof api === 'function' ? await api('/api/profiles', {timeoutToast: false}) : null);
          if (!result || !Array.isArray(result.profiles)) return;
          data = result;
          lastFetch = Date.now();
          sync();
        } catch (_) {
          // Do not invent profile names or fall back to unauthenticated requests.
          setText(status, 'refreshError');
        }
      })().finally(() => { loading = null; });
      return loading;
    }

    // Observe profile controls and the list root, never streaming message subtrees.
    const observer = new MutationObserver(sync);
    for (const id of ['profileChipLabel', 'titlebarProfileLabel']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {childList: true, characterData: true, subtree: true});
    }
    for (const id of ['profileChip', 'titlebarProfileBtn']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {attributes: true, attributeFilter: ['class', 'disabled']});
    }
    if (sessions) {
      observer.observe(sessions, {childList: true});
      // Scrolling a virtualized sidebar can mount new rows below the root.
      new MutationObserver(records => {
        if (records.some(record => record.target !== sessions && [...record.addedNodes].some(node =>
          node.nodeType === 1 && (node.matches(sidebarRowSelector) || node.querySelector(sidebarRowSelector))))) {
          syncSidebarScope();
        }
      }).observe(sessions, {childList: true, subtree: true});
    }

    function align() {
      const width = composer.getBoundingClientRect().width;
      if (width > 0) nav.style.width = `${width}px`;
      sync();
    }
    // Follow the actual composer width, including host themes and future changes.
    if (typeof ResizeObserver === 'function') new ResizeObserver(align).observe(composer);
    else window.addEventListener('resize', align);
    align();
    document.getElementById('msg')?.addEventListener('focus', () => refresh(true));
    const chat = document.getElementById('mainChat');
    if (chat) new MutationObserver(() => {
      if (chat.getClientRects().length) { align(); refresh(true); }
    }).observe(chat, {attributes: true, attributeFilter: ['class', 'style', 'hidden']});
    window.addEventListener('focus', () => refresh(true));
    window.addEventListener('storage', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    nav.addEventListener('pointerenter', () => refresh());
    refresh(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
