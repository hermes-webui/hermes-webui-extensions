/* Profile Buttons — Hermes WebUI extension. */
(() => {
  'use strict';
  const ID = 'hermes-profile-buttons';
  const NAVIGATION_FAILED = Symbol('Profile Buttons navigation failed');
  const validName = name => typeof name === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(name);

  const COPY = {
    en: {
      navLabel: "Hermes profiles",
      chooseProfiles: "Choose which profile buttons to show",
      storageRequired: "Settings require a WebUI version with extension storage",
      dragCanceled: "Reordering canceled",
      orderUnchanged: "Profile order unchanged",
      orderError: "Could not save the profile order. Check that your browser allows site storage.",
      orderSaved: "Profile order saved",
      moving: "Moving {name}. Press Esc to cancel.",
      title: "Profile buttons",
      loading: "Loading profiles…",
      all: "Select all",
      none: "Clear selection",
      newProfile: "+ New profile",
      newProfileUnavailable: "This WebUI version does not support creating profiles from here.",
      newProfileHint: "Open the WebUI profile form. Unsaved selections will be discarded.",
      cancel: "Cancel",
      save: "Save",
      selectionError: "Could not save the selection. Check that your browser allows site storage.",
      formError: "Could not open the profile creation form.",
      profilesError: "Could not load profiles. Close this dialog and try again.",
      switching: "Switching to profile {name}",
      active: "Active profile: {name}",
      profileTip: "Switch to profile {name}",
      dragTip: "Drag to reorder",
      refreshError: "Could not refresh the profile list",
      longWait: "Still opening the chat for profile {name}… Choose another conversation, start a new chat, or switch with the profile buttons above the message box.",
      composerPaused: "The message box is paused until a chat loads safely.",
      draftRestoreFailed: "Profile Buttons could not restore the draft for this chat. Reopen the conversation or start a new chat.",
      profileUnverified: "Profile Buttons could not confirm the profile for this chat. Choose the conversation again, start a new chat, or switch with the profile buttons above the message box.",
      recoveryGeneric: "Profile Buttons could not finish opening a chat safely. Choose a conversation or start a new chat.",
      rollbackRestoreFailed: "Profile Buttons could not open profile {name} or restore the previous chat. Choose a conversation or start a new chat.",
    },
    it: {
      navLabel: "Profili Hermes",
      chooseProfiles: "Scegli quali pulsanti dei profili mostrare",
      storageRequired: "Le impostazioni richiedono una versione di WebUI con archiviazione per le estensioni",
      dragCanceled: "Riordino annullato",
      orderUnchanged: "Ordine dei profili invariato",
      orderError: "Impossibile salvare l’ordine dei profili. Verifica che il browser consenta l’archiviazione dei dati del sito.",
      orderSaved: "Ordine dei profili salvato",
      moving: "Spostamento di {name}. Premi Esc per annullare.",
      title: "Pulsanti dei profili",
      loading: "Caricamento dei profili…",
      all: "Seleziona tutto",
      none: "Deseleziona tutto",
      newProfile: "+ Nuovo profilo",
      newProfileUnavailable: "Questa versione di WebUI non consente di creare profili da qui.",
      newProfileHint: "Apri il modulo dei profili di WebUI. Le selezioni non salvate andranno perse.",
      cancel: "Annulla",
      save: "Salva",
      selectionError: "Impossibile salvare la selezione. Verifica che il browser consenta l’archiviazione dei dati del sito.",
      formError: "Impossibile aprire il modulo di creazione del profilo.",
      profilesError: "Impossibile caricare i profili. Chiudi questa finestra e riprova.",
      switching: "Passaggio al profilo {name}",
      active: "Profilo attivo: {name}",
      profileTip: "Passa al profilo {name}",
      dragTip: "Trascina per riordinare",
      refreshError: "Impossibile aggiornare l’elenco dei profili",
      longWait: "La chat del profilo {name} si sta ancora aprendo… Scegli un’altra conversazione, avvia una nuova chat oppure cambia profilo con i pulsanti dei profili sopra la casella del messaggio.",
      composerPaused: "La casella dei messaggi è sospesa finché una chat non viene caricata in sicurezza.",
      draftRestoreFailed: "Profile Buttons non ha potuto ripristinare la bozza di questa chat. Riapri la conversazione o avvia una nuova chat.",
      profileUnverified: "Profile Buttons non ha potuto confermare il profilo di questa chat. Scegli di nuovo la conversazione, avvia una nuova chat oppure cambia profilo con i pulsanti dei profili sopra la casella del messaggio.",
      recoveryGeneric: "Profile Buttons non ha potuto completare l’apertura sicura di una chat. Scegli una conversazione o avvia una nuova chat.",
      rollbackRestoreFailed: "Profile Buttons non ha potuto aprire il profilo {name} o ripristinare la chat precedente. Scegli una conversazione o avvia una nuova chat.",
    },
    ja: {
      navLabel: "Hermes のプロフィール",
      chooseProfiles: "表示するプロフィールボタンを選択",
      storageRequired: "設定には拡張機能のストレージに対応した WebUI が必要です",
      dragCanceled: "並べ替えをキャンセルしました",
      orderUnchanged: "プロフィールの順序は変更されていません",
      orderError: "プロフィールの順序を保存できませんでした。ブラウザーでサイトデータの保存が許可されているか確認してください。",
      orderSaved: "プロフィールの順序を保存しました",
      moving: "{name} を移動中です。Esc キーでキャンセルできます。",
      title: "プロフィールボタン",
      loading: "プロフィールを読み込み中…",
      all: "すべて選択",
      none: "選択を解除",
      newProfile: "+ 新しいプロフィール",
      newProfileUnavailable: "このバージョンの WebUI では、ここからプロフィールを作成できません。",
      newProfileHint: "WebUI のプロフィール作成フォームを開きます。保存していない選択内容は破棄されます。",
      cancel: "キャンセル",
      save: "保存",
      selectionError: "選択内容を保存できませんでした。ブラウザーでサイトデータの保存が許可されているか確認してください。",
      formError: "プロフィール作成フォームを開けませんでした。",
      profilesError: "プロフィールを読み込めませんでした。この画面を閉じて、もう一度お試しください。",
      switching: "プロフィール {name} に切り替え中",
      active: "使用中のプロフィール: {name}",
      profileTip: "プロフィール {name} に切り替え",
      dragTip: "ドラッグして並べ替え",
      refreshError: "プロフィール一覧を更新できませんでした",
      longWait: "プロフィール {name} のチャットを引き続き開いています… 別の会話を選ぶ、新しいチャットを開始する、またはメッセージ欄の上のプロフィールボタンで切り替えてください。",
      composerPaused: "チャットが安全に読み込まれるまで、メッセージ入力は一時停止しています。",
      draftRestoreFailed: "Profile Buttons はこのチャットの下書きを復元できませんでした。会話を開き直すか、新しいチャットを開始してください。",
      profileUnverified: "Profile Buttons はこのチャットのプロフィールを確認できませんでした。会話をもう一度選ぶ、新しいチャットを開始する、またはメッセージ欄の上のプロフィールボタンで切り替えてください。",
      recoveryGeneric: "Profile Buttons はチャットを安全に開く処理を完了できませんでした。会話を選ぶか、新しいチャットを開始してください。",
      rollbackRestoreFailed: "Profile Buttons はプロフィール「{name}」を開けず、前のチャットも復元できませんでした。会話を選ぶか、新しいチャットを開始してください。",
    },
    ru: {
      navLabel: "Профили Hermes",
      chooseProfiles: "Выбрать профили для этой полосы",
      storageRequired: "Настройка недоступна: требуется WebUI с хранилищем расширений",
      dragCanceled: "Перенос отменён",
      orderUnchanged: "Порядок не изменён",
      orderError: "Не удалось сохранить порядок профилей. Проверьте, разрешено ли браузеру сохранять данные сайта.",
      orderSaved: "Порядок профилей сохранён",
      moving: "Перенос профиля {name}. Escape — отмена.",
      title: "Профили в полосе",
      loading: "Загрузка профилей…",
      all: "Выбрать все",
      none: "Снять все",
      newProfile: "+ Новый профиль",
      newProfileUnavailable: "Создание профиля недоступно в этой версии WebUI.",
      newProfileHint: "Открыть штатную форму WebUI. Несохранённые галочки не применяются.",
      cancel: "Отмена",
      save: "Сохранить",
      selectionError: "Не удалось сохранить выбор. Проверьте, разрешено ли браузеру сохранять данные сайта.",
      formError: "Не удалось открыть форму создания профиля.",
      profilesError: "Не удалось загрузить профили. Закройте окно и попробуйте ещё раз.",
      switching: "Переключение на профиль {name}",
      active: "Активный профиль: {name}",
      profileTip: "Переключить на профиль {name}",
      dragTip: "Перетащите мышью, чтобы изменить порядок",
      refreshError: "Не удалось обновить список профилей",
      longWait: "Чат профиля {name} всё ещё открывается… Выберите другой разговор, начните новый чат или переключитесь кнопками профилей над полем сообщения.",
      composerPaused: "Ввод приостановлен до безопасной загрузки чата.",
      draftRestoreFailed: "Profile Buttons не удалось восстановить черновик этого чата. Откройте разговор заново или начните новый чат.",
      profileUnverified: "Profile Buttons не удалось подтвердить профиль этого чата. Выберите разговор ещё раз, начните новый чат или переключитесь кнопками профилей над полем сообщения.",
      recoveryGeneric: "Profile Buttons не удалось безопасно открыть чат. Выберите разговор или начните новый чат.",
      rollbackRestoreFailed: "Profile Buttons не удалось открыть профиль {name} и восстановить предыдущий чат. Выберите разговор или начните новый чат.",
    },
    es: {
      navLabel: "Perfiles de Hermes",
      chooseProfiles: "Elige qué botones de perfil mostrar",
      storageRequired: "Los ajustes requieren una versión de WebUI con almacenamiento para extensiones",
      dragCanceled: "Reordenación cancelada",
      orderUnchanged: "El orden de los perfiles no ha cambiado",
      orderError: "No se pudo guardar el orden de los perfiles. Comprueba que el navegador permita almacenar datos del sitio.",
      orderSaved: "Orden de los perfiles guardado",
      moving: "Moviendo {name}. Pulsa Esc para cancelar.",
      title: "Botones de perfil",
      loading: "Cargando perfiles…",
      all: "Seleccionar todo",
      none: "Borrar selección",
      newProfile: "+ Nuevo perfil",
      newProfileUnavailable: "Esta versión de WebUI no permite crear perfiles desde aquí.",
      newProfileHint: "Abre el formulario de perfiles de WebUI. Se perderán las selecciones sin guardar.",
      cancel: "Cancelar",
      save: "Guardar",
      selectionError: "No se pudo guardar la selección. Comprueba que el navegador permita almacenar datos del sitio.",
      formError: "No se pudo abrir el formulario para crear perfiles.",
      profilesError: "No se pudieron cargar los perfiles. Cierra este cuadro de diálogo y vuelve a intentarlo.",
      switching: "Cambiando al perfil {name}",
      active: "Perfil activo: {name}",
      profileTip: "Cambiar al perfil {name}",
      dragTip: "Arrastra para reordenar",
      refreshError: "No se pudo actualizar la lista de perfiles",
      longWait: "La apertura del chat del perfil {name} continúa… Elige otra conversación, inicia un chat nuevo o cambia con los botones de perfil encima del cuadro de mensaje.",
      composerPaused: "La entrada de mensajes está en pausa hasta que un chat se cargue de forma segura.",
      draftRestoreFailed: "Profile Buttons no pudo restaurar el borrador de este chat. Vuelve a abrir la conversación o inicia un chat nuevo.",
      profileUnverified: "Profile Buttons no pudo confirmar el perfil de este chat. Elige la conversación de nuevo, inicia un chat nuevo o cambia con los botones de perfil encima del cuadro de mensaje.",
      recoveryGeneric: "Profile Buttons no pudo terminar de abrir un chat de forma segura. Elige una conversación o inicia un chat nuevo.",
      rollbackRestoreFailed: "Profile Buttons no pudo abrir el perfil {name} ni restaurar el chat anterior. Elige una conversación o inicia un chat nuevo.",
    },
    de: {
      navLabel: "Hermes-Profile",
      chooseProfiles: "Angezeigte Profilschaltflächen auswählen",
      storageRequired: "Die Einstellungen benötigen eine WebUI-Version mit Erweiterungsspeicher",
      dragCanceled: "Umsortieren abgebrochen",
      orderUnchanged: "Profilreihenfolge unverändert",
      orderError: "Die Profilreihenfolge konnte nicht gespeichert werden. Prüfen Sie, ob Ihr Browser das Speichern von Websitedaten zulässt.",
      orderSaved: "Profilreihenfolge gespeichert",
      moving: "{name} wird verschoben. Drücken Sie Esc zum Abbrechen.",
      title: "Profilschaltflächen",
      loading: "Profile werden geladen…",
      all: "Alle auswählen",
      none: "Auswahl aufheben",
      newProfile: "+ Neues Profil",
      newProfileUnavailable: "In dieser WebUI-Version lassen sich hier keine Profile erstellen.",
      newProfileHint: "WebUI-Profilformular öffnen. Nicht gespeicherte Auswahlen gehen verloren.",
      cancel: "Abbrechen",
      save: "Speichern",
      selectionError: "Die Auswahl konnte nicht gespeichert werden. Prüfen Sie, ob Ihr Browser das Speichern von Websitedaten zulässt.",
      formError: "Das Formular zum Erstellen eines Profils konnte nicht geöffnet werden.",
      profilesError: "Die Profile konnten nicht geladen werden. Schließen Sie dieses Fenster und versuchen Sie es erneut.",
      switching: "Wechsel zu Profil {name}",
      active: "Aktives Profil: {name}",
      profileTip: "Zu Profil {name} wechseln",
      dragTip: "Zum Umsortieren ziehen",
      refreshError: "Die Profilliste konnte nicht aktualisiert werden",
      longWait: "Der Chat für Profil {name} wird noch geöffnet… Wähle eine andere Unterhaltung, starte einen neuen Chat oder wechsle mit den Profilschaltflächen über dem Nachrichtenfeld.",
      composerPaused: "Die Nachrichteneingabe bleibt pausiert, bis ein Chat sicher geladen ist.",
      draftRestoreFailed: "Profile Buttons konnte den Entwurf dieses Chats nicht wiederherstellen. Öffne die Unterhaltung erneut oder starte einen neuen Chat.",
      profileUnverified: "Profile Buttons konnte das Profil dieses Chats nicht bestätigen. Wähle die Unterhaltung erneut, starte einen neuen Chat oder wechsle mit den Profilschaltflächen über dem Nachrichtenfeld.",
      recoveryGeneric: "Profile Buttons konnte einen Chat nicht sicher öffnen. Wähle eine Unterhaltung oder starte einen neuen Chat.",
      rollbackRestoreFailed: "Profile Buttons konnte Profil {name} nicht öffnen und den vorherigen Chat nicht wiederherstellen. Wähle eine Unterhaltung oder starte einen neuen Chat.",
    },
    zh: {
      navLabel: "Hermes 个人配置",
      chooseProfiles: "选择要显示的个人配置按钮",
      storageRequired: "设置需要支持扩展存储的 WebUI 版本",
      dragCanceled: "已取消排序",
      orderUnchanged: "个人配置顺序未更改",
      orderError: "无法保存个人配置顺序。请检查浏览器是否允许保存站点数据。",
      orderSaved: "已保存个人配置顺序",
      moving: "正在移动 {name}。按 Esc 取消。",
      title: "个人配置按钮",
      loading: "正在加载个人配置…",
      all: "全选",
      none: "取消全选",
      newProfile: "+ 新建个人配置",
      newProfileUnavailable: "此版本的 WebUI 不支持从这里新建个人配置。",
      newProfileHint: "打开 WebUI 的个人配置创建表单。未保存的选择将被丢弃。",
      cancel: "取消",
      save: "保存",
      selectionError: "无法保存选择。请检查浏览器是否允许保存站点数据。",
      formError: "无法打开个人配置创建表单。",
      profilesError: "无法加载个人配置。请关闭此窗口后重试。",
      switching: "正在切换到个人配置 {name}",
      active: "当前个人配置：{name}",
      profileTip: "切换到个人配置 {name}",
      dragTip: "拖动以调整顺序",
      refreshError: "无法刷新个人配置列表",
      longWait: "仍在打开个人配置 {name} 的聊天… 请选择其他会话、开始新聊天，或使用消息框上方的个人配置按钮切换。",
      composerPaused: "在聊天安全加载之前，消息输入将暂停。",
      draftRestoreFailed: "Profile Buttons 无法恢复此聊天的草稿。请重新打开会话或开始新聊天。",
      profileUnverified: "Profile Buttons 无法确认此聊天所属的个人配置。请重新选择会话、开始新聊天，或使用消息框上方的个人配置按钮切换。",
      recoveryGeneric: "Profile Buttons 无法安全完成聊天打开。请选择一个会话或开始新聊天。",
      rollbackRestoreFailed: "Profile Buttons 无法打开个人配置 {name}，也无法恢复之前的聊天。请选择一个会话或开始新聊天。",
    },
    'zh-Hant': {
      navLabel: "Hermes 設定檔",
      chooseProfiles: "選擇要顯示的設定檔按鈕",
      storageRequired: "此設定需要支援擴充功能儲存空間的 WebUI 版本",
      dragCanceled: "已取消重新排序",
      orderUnchanged: "設定檔順序未變更",
      orderError: "無法儲存設定檔順序。請確認瀏覽器允許儲存網站資料。",
      orderSaved: "已儲存設定檔順序",
      moving: "正在移動 {name}。按 Esc 取消。",
      title: "設定檔按鈕",
      loading: "正在載入設定檔…",
      all: "全選",
      none: "取消全選",
      newProfile: "+ 新增設定檔",
      newProfileUnavailable: "此版本的 WebUI 不支援從這裡新增設定檔。",
      newProfileHint: "開啟 WebUI 的設定檔建立表單。未儲存的選擇將被捨棄。",
      cancel: "取消",
      save: "儲存",
      selectionError: "無法儲存選擇。請確認瀏覽器允許儲存網站資料。",
      formError: "無法開啟設定檔建立表單。",
      profilesError: "無法載入設定檔。請關閉此視窗後再試一次。",
      switching: "正在切換至設定檔 {name}",
      active: "目前的設定檔：{name}",
      profileTip: "切換至設定檔 {name}",
      dragTip: "拖曳以調整順序",
      refreshError: "無法重新整理設定檔清單",
      longWait: "仍在開啟設定檔 {name} 的聊天… 請選擇其他對話、開始新聊天，或使用訊息框上方的設定檔按鈕切換。",
      composerPaused: "在聊天安全載入之前，訊息輸入將暫停。",
      draftRestoreFailed: "Profile Buttons 無法還原此聊天的草稿。請重新開啟對話或開始新聊天。",
      profileUnverified: "Profile Buttons 無法確認此聊天所屬的設定檔。請重新選擇對話、開始新聊天，或使用訊息框上方的設定檔按鈕切換。",
      recoveryGeneric: "Profile Buttons 無法安全完成聊天開啟。請選擇一個對話或開始新聊天。",
      rollbackRestoreFailed: "Profile Buttons 無法開啟設定檔 {name}，也無法還原先前的聊天。請選擇一個對話或開始新聊天。",
    },
    pt: {
      navLabel: "Perfis do Hermes",
      chooseProfiles: "Escolha quais botões de perfil mostrar",
      storageRequired: "As configurações exigem uma versão do WebUI com armazenamento para extensões",
      dragCanceled: "Reordenação cancelada",
      orderUnchanged: "Ordem dos perfis inalterada",
      orderError: "Não foi possível salvar a ordem dos perfis. Verifique se o navegador permite armazenar dados do site.",
      orderSaved: "Ordem dos perfis salva",
      moving: "Movendo {name}. Pressione Esc para cancelar.",
      title: "Botões de perfil",
      loading: "Carregando perfis…",
      all: "Selecionar todos",
      none: "Limpar seleção",
      newProfile: "+ Novo perfil",
      newProfileUnavailable: "Esta versão do WebUI não permite criar perfis por aqui.",
      newProfileHint: "Abra o formulário de perfil do WebUI. Seleções não salvas serão descartadas.",
      cancel: "Cancelar",
      save: "Salvar",
      selectionError: "Não foi possível salvar a seleção. Verifique se o navegador permite armazenar dados do site.",
      formError: "Não foi possível abrir o formulário de criação de perfil.",
      profilesError: "Não foi possível carregar os perfis. Feche esta janela e tente novamente.",
      switching: "Alternando para o perfil {name}",
      active: "Perfil ativo: {name}",
      profileTip: "Alternar para o perfil {name}",
      dragTip: "Arraste para reordenar",
      refreshError: "Não foi possível atualizar a lista de perfis",
      longWait: "A conversa do perfil {name} ainda está abrindo… Escolha outra conversa, inicie um novo chat ou troque pelos botões de perfil acima da caixa de mensagem.",
      composerPaused: "A entrada de mensagens fica pausada até que uma conversa seja carregada com segurança.",
      draftRestoreFailed: "O Profile Buttons não conseguiu restaurar o rascunho desta conversa. Abra a conversa novamente ou inicie um novo chat.",
      profileUnverified: "O Profile Buttons não conseguiu confirmar o perfil desta conversa. Escolha a conversa novamente, inicie um novo chat ou troque pelos botões de perfil acima da caixa de mensagem.",
      recoveryGeneric: "O Profile Buttons não conseguiu concluir a abertura segura de um chat. Escolha uma conversa ou inicie um novo chat.",
      rollbackRestoreFailed: "O Profile Buttons não conseguiu abrir o perfil {name} nem restaurar a conversa anterior. Escolha uma conversa ou inicie um novo chat.",
    },
    ko: {
      navLabel: "Hermes 프로필",
      chooseProfiles: "표시할 프로필 버튼 선택",
      storageRequired: "설정을 사용하려면 확장 프로그램 저장소를 지원하는 WebUI 버전이 필요합니다",
      dragCanceled: "순서 변경을 취소했습니다",
      orderUnchanged: "프로필 순서가 변경되지 않았습니다",
      orderError: "프로필 순서를 저장하지 못했습니다. 브라우저에서 사이트 데이터 저장을 허용하는지 확인하세요.",
      orderSaved: "프로필 순서를 저장했습니다",
      moving: "{name} 이동 중입니다. 취소하려면 Esc 키를 누르세요.",
      title: "프로필 버튼",
      loading: "프로필 불러오는 중…",
      all: "모두 선택",
      none: "선택 해제",
      newProfile: "+ 새 프로필",
      newProfileUnavailable: "이 버전의 WebUI에서는 여기서 프로필을 만들 수 없습니다.",
      newProfileHint: "WebUI의 프로필 생성 양식을 엽니다. 저장하지 않은 선택 사항은 사라집니다.",
      cancel: "취소",
      save: "저장",
      selectionError: "선택 사항을 저장하지 못했습니다. 브라우저에서 사이트 데이터 저장을 허용하는지 확인하세요.",
      formError: "프로필 생성 양식을 열지 못했습니다.",
      profilesError: "프로필을 불러오지 못했습니다. 이 창을 닫고 다시 시도하세요.",
      switching: "{name} 프로필로 전환 중",
      active: "활성 프로필: {name}",
      profileTip: "{name} 프로필로 전환",
      dragTip: "드래그하여 순서 변경",
      refreshError: "프로필 목록을 새로 고치지 못했습니다",
      longWait: "{name} 프로필의 채팅을 여는 중입니다… 다른 대화를 선택하거나, 새 채팅을 시작하거나, 메시지 상자 위의 프로필 버튼으로 전환하세요.",
      composerPaused: "채팅을 안전하게 불러올 때까지 메시지 입력이 일시 중지됩니다.",
      draftRestoreFailed: "Profile Buttons가 이 채팅의 초안을 복원하지 못했습니다. 대화를 다시 열거나 새 채팅을 시작하세요.",
      profileUnverified: "Profile Buttons가 이 채팅의 프로필을 확인하지 못했습니다. 대화를 다시 선택하거나, 새 채팅을 시작하거나, 메시지 상자 위의 프로필 버튼으로 전환하세요.",
      recoveryGeneric: "Profile Buttons가 채팅을 안전하게 여는 작업을 완료하지 못했습니다. 대화를 선택하거나 새 채팅을 시작하세요.",
      rollbackRestoreFailed: "Profile Buttons가 {name} 프로필을 열거나 이전 채팅을 복원하지 못했습니다. 대화를 선택하거나 새 채팅을 시작하세요.",
    },
    fr: {
      navLabel: "Profils Hermes",
      chooseProfiles: "Choisir les boutons de profil à afficher",
      storageRequired: "Les réglages nécessitent une version de WebUI qui gère le stockage des extensions",
      dragCanceled: "Réorganisation annulée",
      orderUnchanged: "Ordre des profils inchangé",
      orderError: "Impossible d’enregistrer l’ordre des profils. Vérifiez que votre navigateur autorise le stockage des données du site.",
      orderSaved: "Ordre des profils enregistré",
      moving: "Déplacement de {name}. Appuyez sur Échap pour annuler.",
      title: "Boutons de profil",
      loading: "Chargement des profils…",
      all: "Tout sélectionner",
      none: "Effacer la sélection",
      newProfile: "+ Nouveau profil",
      newProfileUnavailable: "Cette version de WebUI ne permet pas de créer de profils depuis cette fenêtre.",
      newProfileHint: "Ouvrir le formulaire de profil de WebUI. Les sélections non enregistrées seront perdues.",
      cancel: "Annuler",
      save: "Enregistrer",
      selectionError: "Impossible d’enregistrer la sélection. Vérifiez que votre navigateur autorise le stockage des données du site.",
      formError: "Impossible d’ouvrir le formulaire de création de profil.",
      profilesError: "Impossible de charger les profils. Fermez cette fenêtre et réessayez.",
      switching: "Passage au profil {name}",
      active: "Profil actif : {name}",
      profileTip: "Passer au profil {name}",
      dragTip: "Faire glisser pour réorganiser",
      refreshError: "Impossible d’actualiser la liste des profils",
      longWait: "La discussion du profil {name} est toujours en cours d’ouverture… Choisissez une autre conversation, démarrez une nouvelle discussion ou changez avec les boutons de profil au-dessus de la zone de message.",
      composerPaused: "La saisie est suspendue jusqu’au chargement sûr d’une discussion.",
      draftRestoreFailed: "Profile Buttons n’a pas pu restaurer le brouillon de cette discussion. Rouvrez la conversation ou démarrez une nouvelle discussion.",
      profileUnverified: "Profile Buttons n’a pas pu confirmer le profil de cette discussion. Choisissez à nouveau la conversation, démarrez une nouvelle discussion ou changez avec les boutons de profil au-dessus de la zone de message.",
      recoveryGeneric: "Profile Buttons n’a pas pu terminer l’ouverture sûre d’une discussion. Choisissez une conversation ou démarrez une nouvelle discussion.",
      rollbackRestoreFailed: "Profile Buttons n’a pas pu ouvrir le profil {name} ni restaurer la discussion précédente. Choisissez une conversation ou démarrez une nouvelle discussion.",
    },
    cs: {
      navLabel: "Profily Hermes",
      chooseProfiles: "Vyberte, která tlačítka profilů se mají zobrazit",
      storageRequired: "Nastavení vyžaduje verzi WebUI s úložištěm pro rozšíření",
      dragCanceled: "Změna pořadí zrušena",
      orderUnchanged: "Pořadí profilů se nezměnilo",
      orderError: "Pořadí profilů se nepodařilo uložit. Zkontrolujte, zda prohlížeč povoluje ukládání dat webu.",
      orderSaved: "Pořadí profilů uloženo",
      moving: "Přesouvá se {name}. Stisknutím Esc přesun zrušíte.",
      title: "Tlačítka profilů",
      loading: "Načítání profilů…",
      all: "Vybrat vše",
      none: "Zrušit výběr",
      newProfile: "+ Nový profil",
      newProfileUnavailable: "Tato verze WebUI zde neumožňuje vytvářet profily.",
      newProfileHint: "Otevře formulář profilu ve WebUI. Neuložený výběr se zahodí.",
      cancel: "Zrušit",
      save: "Uložit",
      selectionError: "Výběr se nepodařilo uložit. Zkontrolujte, zda prohlížeč povoluje ukládání dat webu.",
      formError: "Formulář pro vytvoření profilu se nepodařilo otevřít.",
      profilesError: "Profily se nepodařilo načíst. Zavřete toto okno a zkuste to znovu.",
      switching: "Přepínání na profil {name}",
      active: "Aktivní profil: {name}",
      profileTip: "Přepnout na profil {name}",
      dragTip: "Přetažením změníte pořadí",
      refreshError: "Seznam profilů se nepodařilo obnovit",
      longWait: "Chat profilu {name} se stále otevírá… Vyberte jinou konverzaci, začněte nový chat nebo přepněte pomocí tlačítek profilů nad polem zprávy.",
      composerPaused: "Zadávání zpráv je pozastaveno, dokud se chat bezpečně nenačte.",
      draftRestoreFailed: "Profile Buttons nedokázal obnovit koncept tohoto chatu. Otevřete konverzaci znovu nebo začněte nový chat.",
      profileUnverified: "Profile Buttons nedokázal potvrdit profil tohoto chatu. Vyberte konverzaci znovu, začněte nový chat nebo přepněte pomocí tlačítek profilů nad polem zprávy.",
      recoveryGeneric: "Profile Buttons nedokázal bezpečně dokončit otevření chatu. Vyberte konverzaci nebo začněte nový chat.",
      rollbackRestoreFailed: "Profile Buttons nedokázal otevřít profil {name} ani obnovit předchozí chat. Vyberte konverzaci nebo začněte nový chat.",
    },
    tr: {
      navLabel: "Hermes profilleri",
      chooseProfiles: "Gösterilecek profil düğmelerini seçin",
      storageRequired: "Ayarlar için uzantı depolamasını destekleyen bir WebUI sürümü gerekir",
      dragCanceled: "Sıralama iptal edildi",
      orderUnchanged: "Profil sırası değişmedi",
      orderError: "Profil sırası kaydedilemedi. Tarayıcınızın site verilerini depolamaya izin verdiğini kontrol edin.",
      orderSaved: "Profil sırası kaydedildi",
      moving: "{name} taşınıyor. İptal etmek için Esc tuşuna basın.",
      title: "Profil düğmeleri",
      loading: "Profiller yükleniyor…",
      all: "Tümünü seç",
      none: "Seçimi temizle",
      newProfile: "+ Yeni profil",
      newProfileUnavailable: "Bu WebUI sürümü buradan profil oluşturmayı desteklemiyor.",
      newProfileHint: "WebUI profil oluşturma formunu açar. Kaydedilmemiş seçimler silinir.",
      cancel: "İptal",
      save: "Kaydet",
      selectionError: "Seçim kaydedilemedi. Tarayıcınızın site verilerini depolamaya izin verdiğini kontrol edin.",
      formError: "Profil oluşturma formu açılamadı.",
      profilesError: "Profiller yüklenemedi. Bu pencereyi kapatıp tekrar deneyin.",
      switching: "{name} profiline geçiliyor",
      active: "Etkin profil: {name}",
      profileTip: "{name} profiline geç",
      dragTip: "Sırayı değiştirmek için sürükleyin",
      refreshError: "Profil listesi yenilenemedi",
      longWait: "{name} profilinin sohbeti hâlâ açılıyor… Başka bir konuşma seçin, yeni bir sohbet başlatın veya mesaj kutusunun üzerindeki profil düğmeleriyle geçiş yapın.",
      composerPaused: "Bir sohbet güvenle yüklenene kadar mesaj girişi duraklatılır.",
      draftRestoreFailed: "Profile Buttons bu sohbetin taslağını geri yükleyemedi. Konuşmayı yeniden açın veya yeni bir sohbet başlatın.",
      profileUnverified: "Profile Buttons bu sohbetin profilini doğrulayamadı. Konuşmayı yeniden seçin, yeni bir sohbet başlatın veya mesaj kutusunun üzerindeki profil düğmeleriyle geçiş yapın.",
      recoveryGeneric: "Profile Buttons bir sohbeti güvenle açmayı tamamlayamadı. Bir konuşma seçin veya yeni bir sohbet başlatın.",
      rollbackRestoreFailed: "Profile Buttons {name} profilini açamadı ve önceki sohbeti geri yükleyemedi. Bir konuşma seçin veya yeni bir sohbet başlatın.",
    },
    pl: {
      navLabel: "Profile Hermesa",
      chooseProfiles: "Wybierz przyciski profili, które mają być widoczne",
      storageRequired: "Ustawienia wymagają wersji WebUI z obsługą pamięci rozszerzeń",
      dragCanceled: "Anulowano zmianę kolejności",
      orderUnchanged: "Kolejność profili bez zmian",
      orderError: "Nie udało się zapisać kolejności profili. Sprawdź, czy przeglądarka pozwala zapisywać dane witryny.",
      orderSaved: "Zapisano kolejność profili",
      moving: "Przenoszenie {name}. Naciśnij Esc, aby anulować.",
      title: "Przyciski profili",
      loading: "Wczytywanie profili…",
      all: "Zaznacz wszystko",
      none: "Wyczyść zaznaczenie",
      newProfile: "+ Nowy profil",
      newProfileUnavailable: "Ta wersja WebUI nie pozwala tworzyć profili z tego miejsca.",
      newProfileHint: "Otwiera formularz profilu WebUI. Niezapisane zmiany zaznaczenia zostaną pominięte.",
      cancel: "Anuluj",
      save: "Zapisz",
      selectionError: "Nie udało się zapisać zaznaczenia. Sprawdź, czy przeglądarka pozwala zapisywać dane witryny.",
      formError: "Nie udało się otworzyć formularza tworzenia profilu.",
      profilesError: "Nie udało się wczytać profili. Zamknij to okno i spróbuj ponownie.",
      switching: "Przełączanie na profil {name}",
      active: "Aktywny profil: {name}",
      profileTip: "Przełącz na profil {name}",
      dragTip: "Przeciągnij, aby zmienić kolejność",
      refreshError: "Nie udało się odświeżyć listy profili",
      longWait: "Czat profilu {name} nadal się otwiera… Wybierz inną rozmowę, rozpocznij nowy czat lub przełącz się przyciskami profili nad polem wiadomości.",
      composerPaused: "Wprowadzanie wiadomości jest wstrzymane do bezpiecznego załadowania czatu.",
      draftRestoreFailed: "Profile Buttons nie zdołał przywrócić wersji roboczej tego czatu. Otwórz rozmowę ponownie lub rozpocznij nowy czat.",
      profileUnverified: "Profile Buttons nie zdołał potwierdzić profilu tego czatu. Wybierz rozmowę ponownie, rozpocznij nowy czat lub przełącz się przyciskami profili nad polem wiadomości.",
      recoveryGeneric: "Profile Buttons nie zdołał bezpiecznie dokończyć otwierania czatu. Wybierz rozmowę lub rozpocznij nowy czat.",
      rollbackRestoreFailed: "Profile Buttons nie zdołał otworzyć profilu {name} ani przywrócić poprzedniego czatu. Wybierz rozmowę lub rozpocznij nowy czat.",
    },
    vi: {
      navLabel: "Hồ sơ Hermes",
      chooseProfiles: "Chọn các nút hồ sơ muốn hiển thị",
      storageRequired: "Cài đặt yêu cầu phiên bản WebUI hỗ trợ bộ nhớ cho tiện ích mở rộng",
      dragCanceled: "Đã hủy sắp xếp lại",
      orderUnchanged: "Thứ tự hồ sơ không thay đổi",
      orderError: "Không thể lưu thứ tự hồ sơ. Hãy kiểm tra xem trình duyệt có cho phép lưu dữ liệu trang web hay không.",
      orderSaved: "Đã lưu thứ tự hồ sơ",
      moving: "Đang di chuyển {name}. Nhấn Esc để hủy.",
      title: "Nút hồ sơ",
      loading: "Đang tải hồ sơ…",
      all: "Chọn tất cả",
      none: "Bỏ chọn tất cả",
      newProfile: "+ Hồ sơ mới",
      newProfileUnavailable: "Phiên bản WebUI này không hỗ trợ tạo hồ sơ từ đây.",
      newProfileHint: "Mở biểu mẫu tạo hồ sơ của WebUI. Các lựa chọn chưa lưu sẽ bị bỏ qua.",
      cancel: "Hủy",
      save: "Lưu",
      selectionError: "Không thể lưu lựa chọn. Hãy kiểm tra xem trình duyệt có cho phép lưu dữ liệu trang web hay không.",
      formError: "Không thể mở biểu mẫu tạo hồ sơ.",
      profilesError: "Không thể tải hồ sơ. Hãy đóng hộp thoại này rồi thử lại.",
      switching: "Đang chuyển sang hồ sơ {name}",
      active: "Hồ sơ đang dùng: {name}",
      profileTip: "Chuyển sang hồ sơ {name}",
      dragTip: "Kéo để đổi thứ tự",
      refreshError: "Không thể làm mới danh sách hồ sơ",
      longWait: "Vẫn đang mở cuộc trò chuyện của hồ sơ {name}… Chọn cuộc trò chuyện khác, bắt đầu cuộc trò chuyện mới hoặc chuyển bằng nút hồ sơ phía trên ô tin nhắn.",
      composerPaused: "Ô nhập tin nhắn tạm dừng cho đến khi cuộc trò chuyện được tải an toàn.",
      draftRestoreFailed: "Profile Buttons không thể khôi phục bản nháp của cuộc trò chuyện này. Hãy mở lại cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.",
      profileUnverified: "Profile Buttons không thể xác nhận hồ sơ của cuộc trò chuyện này. Hãy chọn lại cuộc trò chuyện, bắt đầu cuộc trò chuyện mới hoặc chuyển bằng nút hồ sơ phía trên ô tin nhắn.",
      recoveryGeneric: "Profile Buttons không thể hoàn tất việc mở cuộc trò chuyện an toàn. Hãy chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.",
      rollbackRestoreFailed: "Profile Buttons không thể mở hồ sơ {name} hoặc khôi phục cuộc trò chuyện trước đó. Hãy chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.",
    },
  };

  const EDITOR_KEYS = ['editorHint', 'moveUp', 'moveDown', 'emptySelection', 'switchFailedFor', 'recoveryNeeded', 'singleProfileSettings', 'rollbackFailed'];
  const EDITOR_COPY = {
    en: ['Choose which profiles to show and use the arrows to reorder them. Settings stay in this browser.', 'Move up', 'Move down', 'Select at least one profile.', 'Could not open profile {name}.', "The chat for profile {name} could not be opened. Choose a conversation or start a new chat.", "Profile Buttons settings cannot be edited in single-profile mode.", "Could not open profile {name} or restore the previous chat. Choose a conversation or start a new chat."],
    it: ['Scegli i profili da mostrare e usa le frecce per riordinarli. Le impostazioni restano in questo browser.', 'Sposta su', 'Sposta giù', 'Seleziona almeno un profilo.', 'Impossibile aprire il profilo {name}.', "Impossibile aprire la chat del profilo {name}. Scegli una conversazione o avvia una nuova chat.", "Le impostazioni di Profile Buttons non sono modificabili in modalità profilo singolo.", "Impossibile aprire il profilo {name} o ripristinare la chat precedente. Scegli una conversazione o avvia una nuova chat."],
    ja: ['表示するプロフィールを選び、矢印で並べ替えます。設定はこのブラウザーに保存されます。', '上へ移動', '下へ移動', 'プロフィールを1つ以上選んでください。', 'プロフィール「{name}」を開けませんでした。', "プロフィール {name} のチャットを開けませんでした。会話を選ぶか、新しいチャットを開始してください。", "単一プロフィールモードでは Profile Buttons の設定を変更できません。", "プロフィール「{name}」を開けず、前のチャットも復元できませんでした。会話を選ぶか、新しいチャットを開始してください。"],
    ru: ['Выберите профили для показа и меняйте их порядок стрелками. Настройки сохраняются в этом браузере.', 'Переместить выше', 'Переместить ниже', 'Выберите хотя бы один профиль.', 'Не удалось открыть профиль {name}.', "Не удалось открыть чат профиля {name}. Выберите разговор или начните новый чат.", "В режиме одного профиля настройки Profile Buttons нельзя изменить.", "Не удалось открыть профиль {name} и восстановить предыдущий чат. Выберите разговор или начните новый чат."],
    es: ['Elige qué perfiles mostrar y usa las flechas para reordenarlos. Los ajustes se guardan en este navegador.', 'Subir', 'Bajar', 'Selecciona al menos un perfil.', 'No se pudo abrir el perfil {name}.', "No se pudo abrir el chat del perfil {name}. Elige una conversación o inicia un chat nuevo.", "Los ajustes de Profile Buttons no se pueden editar en el modo de perfil único.", "No se pudo abrir el perfil {name} ni restaurar el chat anterior. Elige una conversación o inicia un chat nuevo."],
    de: ['Wähle die sichtbaren Profile aus und sortiere sie mit den Pfeilen. Die Einstellungen bleiben in diesem Browser.', 'Nach oben', 'Nach unten', 'Wähle mindestens ein Profil aus.', 'Profil {name} konnte nicht geöffnet werden.', "Der Chat für Profil {name} konnte nicht geöffnet werden. Wähle eine Unterhaltung oder starte einen neuen Chat.", "Die Einstellungen von Profile Buttons lassen sich im Einzelprofilmodus nicht ändern.", "Das Profil {name} konnte nicht geöffnet und der vorherige Chat nicht wiederhergestellt werden. Wähle eine Unterhaltung oder starte einen neuen Chat."],
    zh: ['选择要显示的个人配置，并使用箭头调整顺序。设置仅保存在此浏览器中。', '上移', '下移', '请至少选择一个个人配置。', '无法打开个人配置 {name}。', "无法打开个人配置 {name} 的聊天。请选择一个会话或开始新聊天。", "单配置模式下无法编辑 Profile Buttons 的设置。", "无法打开个人配置 {name}，也无法恢复之前的聊天。请选择一个会话或开始新聊天。"],
    'zh-Hant': ['選擇要顯示的設定檔，並使用箭頭調整順序。設定只儲存在此瀏覽器。', '上移', '下移', '請至少選擇一個設定檔。', '無法開啟設定檔 {name}。', "無法開啟設定檔 {name} 的聊天。請選擇一段對話或開始新聊天。", "單一設定檔模式下無法編輯 Profile Buttons 的設定。", "無法開啟設定檔 {name}，也無法還原先前的聊天。請選擇一個對話或開始新聊天。"],
    pt: ['Escolha quais perfis mostrar e use as setas para mudar a ordem. As configurações ficam neste navegador.', 'Mover para cima', 'Mover para baixo', 'Selecione pelo menos um perfil.', 'Não foi possível abrir o perfil {name}.', "Não foi possível abrir o chat do perfil {name}. Escolha uma conversa ou inicie um novo chat.", "As configurações do Profile Buttons não podem ser alteradas no modo de perfil único.", "Não foi possível abrir o perfil {name} nem restaurar a conversa anterior. Escolha uma conversa ou inicie um novo chat."],
    ko: ['표시할 프로필을 선택하고 화살표로 순서를 바꾸세요. 설정은 이 브라우저에 저장됩니다.', '위로 이동', '아래로 이동', '프로필을 하나 이상 선택하세요.', '프로필 {name}을(를) 열 수 없습니다.', "{name} 프로필의 채팅을 열 수 없습니다. 대화를 선택하거나 새 채팅을 시작하세요.", "단일 프로필 모드에서는 Profile Buttons 설정을 변경할 수 없습니다.", "{name} 프로필을 열거나 이전 채팅을 복원하지 못했습니다. 대화를 선택하거나 새 채팅을 시작하세요."],
    fr: ['Choisissez les profils à afficher et utilisez les flèches pour les réordonner. Les réglages restent dans ce navigateur.', 'Monter', 'Descendre', 'Sélectionnez au moins un profil.', 'Impossible d’ouvrir le profil {name}.', "Impossible d’ouvrir la discussion du profil {name}. Choisissez une conversation ou démarrez une nouvelle discussion.", "Les réglages de Profile Buttons ne peuvent pas être modifiés en mode profil unique.", "Impossible d’ouvrir le profil {name} ni de restaurer la discussion précédente. Choisissez une conversation ou démarrez un nouveau chat."],
    cs: ['Vyberte profily k zobrazení a seřaďte je pomocí šipek. Nastavení zůstane v tomto prohlížeči.', 'Posunout nahoru', 'Posunout dolů', 'Vyberte alespoň jeden profil.', 'Profil {name} se nepodařilo otevřít.', "Chat profilu {name} se nepodařilo otevřít. Vyberte konverzaci nebo začněte nový chat.", "V režimu jednoho profilu nelze měnit nastavení Profile Buttons.", "Profil {name} se nepodařilo otevřít ani obnovit předchozí chat. Vyberte konverzaci nebo začněte nový chat."],
    tr: ['Gösterilecek profilleri seçin ve sıralarını oklarla değiştirin. Ayarlar bu tarayıcıda saklanır.', 'Yukarı taşı', 'Aşağı taşı', 'En az bir profil seçin.', '{name} profili açılamadı.', "{name} profilinin sohbeti açılamadı. Bir konuşma seçin veya yeni bir sohbet başlatın.", "Tek profil modunda Profile Buttons ayarları düzenlenemez.", "{name} profili açılamadı ve önceki sohbet geri yüklenemedi. Bir konuşma seçin veya yeni bir sohbet başlatın."],
    pl: ['Wybierz profile do wyświetlenia i zmień ich kolejność strzałkami. Ustawienia pozostają w tej przeglądarce.', 'Przenieś w górę', 'Przenieś w dół', 'Wybierz co najmniej jeden profil.', 'Nie udało się otworzyć profilu {name}.', "Nie udało się otworzyć czatu profilu {name}. Wybierz rozmowę lub rozpocznij nowy czat.", "Ustawień Profile Buttons nie można zmieniać w trybie jednego profilu.", "Nie udało się otworzyć profilu {name} ani przywrócić poprzedniego czatu. Wybierz rozmowę lub rozpocznij nowy czat."],
    vi: ['Chọn hồ sơ muốn hiển thị và dùng các mũi tên để đổi thứ tự. Cài đặt được lưu trong trình duyệt này.', 'Chuyển lên', 'Chuyển xuống', 'Chọn ít nhất một hồ sơ.', 'Không thể mở hồ sơ {name}.', "Không thể mở cuộc trò chuyện của hồ sơ {name}. Chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới.", "Không thể chỉnh sửa cài đặt Profile Buttons trong chế độ một hồ sơ.", "Không thể mở hồ sơ {name} hoặc khôi phục cuộc trò chuyện trước đó. Hãy chọn một cuộc trò chuyện hoặc bắt đầu cuộc trò chuyện mới."],
  };

  // WebUI sets <html lang> to the active locale's speech tag (for example,
  // zh-CN or zh-TW), which can differ from the key in its language menu.
  function languageKey() {
    const [language, ...subtags] = document.documentElement.lang.toLowerCase().split('-');
    if (language === 'zh') {
      const traditional = subtags.includes('hant') || (!subtags.includes('hans') &&
        subtags.some(part => ['tw', 'hk', 'mo'].includes(part)));
      return traditional ? 'zh-Hant' : 'zh';
    }
    return Object.hasOwn(COPY, language) ? language : 'en';
  }

  function text(key, name, actual) {
    const locale = languageKey();
    const index = EDITOR_KEYS.indexOf(key);
    const value = index < 0 ? (COPY[locale][key] ?? COPY.en[key]) : EDITOR_COPY[locale][index];
    const message = name === undefined ? value : value.replace('{name}', () => name);
    const result = actual === undefined ? message : `${message} ${text('active', actual)}`;
    if (['recoveryNeeded', 'rollbackFailed', 'draftRestoreFailed', 'profileUnverified', 'recoveryGeneric', 'rollbackRestoreFailed'].includes(key)) {
      return `${result} ${COPY[locale].composerPaused}`;
    }
    return result;
  }

  function init() {
    if (document.getElementById(ID)) return;
    const composer = document.getElementById('composerBox');
    if (!composer || !composer.parentElement) return;
    const flyout = composer.parentElement.querySelector(':scope > .composer-flyout');
    const nav = document.createElement('div');
    nav.id = ID;
    nav.hidden = true;
    nav.setAttribute('role', 'toolbar');
    const list = document.createElement('div');
    list.className = 'hpb-list';
    list.tabIndex = -1;

    const extension = window.hermesExt?.register?.('profile-buttons');
    const storage = extension?.settings?.storageOwned ? extension.storage : null;
    const gear = document.createElement('button');
    gear.type = 'button';
    gear.className = 'hpb-configure';
    const svgNS = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(svgNS, 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    const teeth = document.createElementNS(svgNS, 'polygon');
    teeth.setAttribute('points', '10 2 14 2 15 5 17 6 20 5 22 9 20 11 20 13 22 15 20 19 17 18 15 19 14 22 10 22 9 19 7 18 4 19 2 15 4 13 4 11 2 9 4 5 7 6 9 5');
    const hub = document.createElementNS(svgNS, 'circle');
    hub.setAttribute('cx', '12');
    hub.setAttribute('cy', '12');
    hub.setAttribute('r', '3');
    icon.append(teeth, hub);
    gear.append(icon);
    gear.setAttribute('aria-haspopup', 'dialog');
    gear.disabled = !storage;
    const status = document.createElement('span');
    status.className = 'hpb-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const scrollTrack = document.createElement('div');
    scrollTrack.className = 'hpb-scroll-track';
    scrollTrack.hidden = true;
    scrollTrack.setAttribute('aria-hidden', 'true');
    const scrollThumb = document.createElement('div');
    scrollThumb.className = 'hpb-scroll-thumb';
    scrollTrack.append(scrollThumb);
    nav.append(list, gear, status, scrollTrack);
    (flyout || composer).insertAdjacentElement('beforebegin', nav);
    const recovery = document.createElement('p');
    recovery.id = 'hpb-recovery';
    recovery.hidden = true;
    recovery.setAttribute('role', 'status');
    composer.insertAdjacentElement('afterend', recovery);

    let data = null;
    let lastFetch = 0;
    let loading = null;
    let pending = '';
    let transition = null;
    let profileChange = null;
    let cancellableProfile = null;
    let cancellableCreate = null;
    let handoffTarget = '';
    let waitStartedAt = 0;
    let renderedKey = '';
    let lastActive = '';
    let toolbarFocus = null;
    let editor = null;
    let drag = null;
    let dragClick = null;
    let composerLocked = false;
    let draftOwner = null;
    let failedChat = null;
    let ownedLoad = null;
    let handoff = false;
    let handoffTimer = null;
    let ready = null;
    let watchedCreate = null;
    let pendingFrom = '';
    let switchToast = null;
    let handoffCheck = null;
    let statusKind = '';
    const mouse = window.matchMedia('(pointer: fine) and (hover: hover)');
    const recentSessionInTab = new Map();
    const fallbackInTab = new Map();
    const textBindings = new WeakMap();

    function renderText(node) {
      const binding = textBindings.get(node);
      if (!binding) return;
      const next = text(...binding);
      if (node.textContent !== next) node.textContent = next;
    }

    function setText(node, key, ...args) {
      if (node === status) statusKind = key || '';
      if (key === undefined) {
        textBindings.delete(node);
        node.textContent = '';
      } else {
        textBindings.set(node, [key, ...args]);
        renderText(node);
      }
    }

    function localizeButton(button) {
      const tip = text('profileTip', button.dataset.profile);
      button.title = storage && mouse.matches ? `${tip}. ${text('dragTip')}` : tip;
    }

    function localize() {
      nav.setAttribute('aria-label', text('navLabel'));
      gear.setAttribute('aria-label', text('chooseProfiles'));
      gear.title = text(storage ? 'chooseProfiles' : 'storageRequired');
      for (const button of list.children) localizeButton(button);
      renderText(status);
      renderText(recovery);
      editor?.localize();
    }

    let language = languageKey();
    localize();
    mouse.addEventListener('change', localize);
    new MutationObserver(() => {
      const next = languageKey();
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
        return p.visible !== false || p.name === active || ((pending || handoff) && p.name === pendingFrom);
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
      clearTimeout(current.hold);
      cancelAnimationFrame(current.frame);
      current.button.classList.remove('hpb-dragging');
      nav.classList.remove('hpb-reordering');
      clearDropMark();
      if (current.kind === 'mouse') {
        try {
          if (list.hasPointerCapture?.(current.pointerId)) list.releasePointerCapture(current.pointerId);
        } catch (_) { /* The browser may already have invalidated the pointer. */ }
      }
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

    function trackDrag(kind, target, contact, pointerId) {
      const button = target.closest('.hpb-button');
      if (!button || !storage || busy() || button.disabled || editor || list.children.length < 2) return;
      drag = {kind, button, pointerId, startX: contact.clientX, startY: contact.clientY,
        x: contact.clientX, y: contact.clientY, started: false, inside: false, frame: 0};
    }

    function beginDrag() {
      if (!drag.button.isConnected || !list.getClientRects().length || drag.button.disabled || busy() || editor) {
        finishDrag();
        return;
      }
      if (drag.kind === 'mouse') {
        try { list.setPointerCapture(drag.pointerId); } catch (_) { finishDrag(); return; }
      }
      drag.started = true;
      drag.button.classList.add('hpb-dragging');
      nav.classList.add('hpb-reordering');
      setText(status, 'moving', drag.button.dataset.profile);
    }

    function aimDrag() {
      updateDropMark();
      if (!drag.frame) drag.frame = requestAnimationFrame(scrollDrag);
    }

    function moveContact(contact) {
      drag.x = contact.clientX;
      drag.y = contact.clientY;
      return Math.hypot(drag.x - drag.startX, drag.y - drag.startY);
    }

    function guardDragClick(kind, pointerId) {
      const guard = {kind, pointerId};
      dragClick = guard;
      // Suppress only the compatibility click from this release.
      setTimeout(() => { if (dragClick === guard) dragClick = null; }, 0);
    }

    list.addEventListener('pointerdown', event => {
      dragClick = null;
      if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary) return;
      finishDrag();
      trackDrag('mouse', event.target, event, event.pointerId);
    });
    window.addEventListener('pointermove', event => {
      if (drag?.kind !== 'mouse' || event.pointerId !== drag.pointerId) return;
      if (!(event.buttons & 1) || busy()) { finishDrag(); return; }
      if (moveContact(event) < 6 && !drag.started) return;
      if (!drag.started) beginDrag();
      if (!drag?.started) return;
      event.preventDefault();
      aimDrag();
    }, {passive: false});
    window.addEventListener('pointerup', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (drag?.kind === 'mouse' && event.pointerId === drag.pointerId) {
        if (drag.started) guardDragClick('mouse', event.pointerId);
        moveContact(event);
        updateDropMark();
        finishDrag(true);
      }
    });
    const cancelMouseDrag = event => {
      if (drag?.kind === 'mouse' && drag.pointerId === event.pointerId) {
        dragClick = null;
        finishDrag();
      }
    };
    window.addEventListener('pointercancel', cancelMouseDrag);
    list.addEventListener('lostpointercapture', cancelMouseDrag);

    // Let Chrome own a swipe until the user deliberately holds the pill.
    // touch-action cannot change after a gesture starts; cancel only touchmove
    // events belonging to a held pill instead of disabling native scrolling.
    const heldTouch = event => drag?.kind === 'touch' &&
      Array.from(event.changedTouches).find(touch => touch.identifier === drag.pointerId);
    document.addEventListener('touchstart', event => {
      if (event.touches.length > 1 && drag?.kind === 'touch') finishDrag();
    }, {capture: true, passive: true});
    list.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) return;
      finishDrag();
      dragClick = null;
      const contact = event.changedTouches[0];
      trackDrag('touch', event.target, contact, contact.identifier);
      if (drag) drag.hold = setTimeout(beginDrag, 500);
    }, {passive: true});
    list.addEventListener('touchmove', event => {
      const contact = heldTouch(event);
      if (!contact) return;
      const distance = moveContact(contact);
      if (!drag.started) {
        if (distance >= 8) finishDrag();
        return;
      }
      if (!event.cancelable || busy()) { finishDrag(); return; }
      event.preventDefault();
      // Do not nudge the list or relocate a pill during a stationary hold.
      if (drag.frame || distance >= 8) aimDrag();
    }, {passive: false});
    list.addEventListener('touchend', event => {
      const contact = heldTouch(event);
      if (!contact) return;
      if (drag.started) {
        event.preventDefault();
        guardDragClick('touch');
      }
      moveContact(contact);
      const moved = !!drag.frame;
      if (moved) updateDropMark();
      finishDrag(moved);
    }, {passive: false});
    list.addEventListener('touchcancel', event => { dragClick = null; if (heldTouch(event)) finishDrag(); });
    list.addEventListener('contextmenu', event => {
      if (drag?.kind === 'touch') event.preventDefault();
    });
    list.addEventListener('click', event => {
      if (!dragClick || event.detail === 0) return;
      const fromTouch = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents;
      const matches = dragClick.kind === 'touch' ? fromTouch : !fromTouch &&
        (!event.pointerType || (event.pointerType === 'mouse' && event.pointerId === dragClick.pointerId));
      if (matches) { dragClick = null; event.preventDefault(); event.stopImmediatePropagation(); }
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
      setText(hint, 'editorHint');
      const tools = document.createElement('div');
      tools.className = 'hpb-dialog-tools';
      const choices = document.createElement('div');
      choices.className = 'hpb-choices';
      setText(choices, 'loading');
      const error = document.createElement('p');
      error.className = 'hpb-dialog-error';
      error.setAttribute('role', 'alert');
      error.hidden = true;
      function clearEmptyWarning() {
        if (textBindings.get(error)?.[0] === 'emptySelection' && choices.querySelector('input:checked')) {
          error.hidden = true;
          setText(error);
        }
      }
      choices.addEventListener('change', clearEmptyWarning);
      const footer = document.createElement('div');
      footer.className = 'hpb-dialog-footer';
      const additions = document.createElement('div');
      additions.className = 'hpb-dialog-add';
      const createNote = document.createElement('p');
      const rows = () => [...choices.children];
      const rosterKey = names => JSON.stringify([...names].sort());
      let editorRoster = null;
      const fail = key => { setText(error, key); error.hidden = false; };
      function updateMoveControls() {
        const ordered = rows();
        ordered.forEach((row, i) => {
          row.querySelector('[data-move="up"]').disabled = i === 0;
          row.querySelector('[data-move="down"]').disabled = i === ordered.length - 1;
        });
      }
      function localizeMove(button) {
        const label = `${text(button.dataset.move === 'up' ? 'moveUp' : 'moveDown')}: ${button.dataset.name}`;
        button.title = label;
        button.setAttribute('aria-label', label);
      }
      function moveButton(row, direction, name) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.move = direction;
        button.dataset.name = name;
        button.textContent = direction === 'up' ? '\u2191' : '\u2193';
        localizeMove(button);
        button.addEventListener('click', () => {
          const neighbor = direction === 'up' ? row.previousElementSibling : row.nextElementSibling;
          if (!neighbor) return;
          choices.insertBefore(row, direction === 'up' ? neighbor : neighbor.nextElementSibling);
          updateMoveControls();
          (button.disabled ? row.querySelector('button:not(:disabled)') : button)?.focus();
        });
        return button;
      }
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
        clearEmptyWarning();
      });
      const none = action('none', 'none', tools, () => {
        for (const box of choices.querySelectorAll('input[data-profile]')) box.checked = false;
      });
      const create = action('newProfile', 'create-profile', additions, () => {
        if (!editorRoster || !editableProfileList(data)) return fail('profilesError');
        if (typeof openProfileCreate !== 'function') {
          setText(error, 'newProfileUnavailable');
          error.hidden = false;
          return;
        }
        dialog.close('create-profile');
      });
      create.disabled = true;
      const localizeCreateTitle = () => {
        const key = typeof openProfileCreate !== 'function' ? 'newProfileUnavailable' : 'newProfileHint';
        create.title = text(key);
        setText(createNote, key);
      };
      localizeCreateTitle();
      additions.append(createNote);
      action('cancel', 'cancel', footer, () => dialog.close());
      const save = action('save', 'save', footer, async () => {
        if (!editorRoster || save.disabled) return;
        if (!choices.querySelector('input:checked')) return fail('emptySelection');
        save.disabled = true;
        // A fresh, full response is required at the write boundary, not just
        // when the modal opens. Do not validate against a cached partial list.
        if (loading) await loading;
        if (!dialog.open) return;
        const latest = await refresh(true);
        if (!dialog.open) return;
        if (!editableProfileList(latest) || latest !== data ||
            rosterKey(availableProfiles().map(profile => profile.name)) !== editorRoster) {
          editorRoster = null;
          all.disabled = none.disabled = create.disabled = true;
          return fail(latest?.single_profile_mode === true ? 'singleProfileSettings' : 'profilesError');
        }
        save.disabled = false;
        const names = [...choices.querySelectorAll('input[data-profile]:checked')].map(box => box.dataset.profile);
        if (!names.length) return fail('emptySelection');
        const oldOrder = storage.get('profileOrder', null);
        const shown = rows().map(row => row.querySelector('input').dataset.profile);
        const order = [...new Set([...shown, ...(Array.isArray(oldOrder) ? oldOrder : [])])];
        const changed = JSON.stringify(oldOrder) !== JSON.stringify(order);
        const persist = (key, value) => storage.set(key, value) &&
          JSON.stringify(storage.get(key, null)) === JSON.stringify(value);
        if (changed && !persist('profileOrder', order)) return fail('orderError');
        if (!persist('selectedProfiles', names)) {
          if (changed) {
            if (oldOrder === null) storage.remove('profileOrder');
            else storage.set('profileOrder', oldOrder);
          }
          return fail('selectionError');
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
        dialog.querySelectorAll('button[data-move]').forEach(localizeMove);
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
      refresh(true).then(result => {
        if (!dialog.isConnected || !dialog.open) return;
        if (result?.single_profile_mode === true) {
          dialog.close();
          if (typeof showToast === 'function') showToast(text('singleProfileSettings'));
          return;
        }
        if (!editableProfileList(result) || result !== data) { setText(choices, 'profilesError'); return; }
        const selected = selection();
        const profiles = orderedProfiles(availableProfiles());
        editorRoster = rosterKey(profiles.map(profile => profile.name));
        textBindings.delete(choices);
        choices.replaceChildren();
        for (const profile of profiles) {
          const row = document.createElement('div');
          row.className = 'hpb-choice-row';
          const label = document.createElement('label');
          label.className = 'hpb-choice';
          const box = document.createElement('input');
          box.type = 'checkbox';
          box.dataset.profile = profile.name;
          box.checked = selected === null || selected.has(profile.name);
          const name = document.createElement('span');
          name.textContent = profile.name;
          label.append(box, name);
          row.append(label, moveButton(row, 'up', profile.name), moveButton(row, 'down', profile.name));
          choices.appendChild(row);
        }
        updateMoveControls();
        all.disabled = none.disabled = save.disabled = false;
        create.disabled = typeof openProfileCreate !== 'function';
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
      return !!pending || handoff || nativeBusy();
    }

    function longWait() {
      return !!(pending || handoff) && Date.now() - waitStartedAt >= 5000;
    }

    function canLeaveWait() {
      return longWait() && ((!creatingSession() && !nativeBusy()) || transition?.canCancel());
    }

    const sessionStorageKey = name => `lastSession:${name}`;
    const fallbackKey = name => `temporaryFallback:${name}`;
    const savedSession = name => recentSessionInTab.get(name) ?? storage?.get(sessionStorageKey(name), null);
    const validSessionId = sid => typeof sid === 'string' && /^[A-Za-z0-9_-]+$/.test(sid);
    const sessionProfile = session => session.profile || 'default';
    const currentSession = () => typeof S !== 'undefined' ? S.session : null;
    const loadGeneration = () => typeof _loadSessionGeneration === 'number' ? _loadSessionGeneration : null;
    const switchGeneration = () => typeof _profileSwitchGeneration === 'number' ? _profileSwitchGeneration : null;
    const nextGeneration = gen => gen === null ? null : gen + 1;
    const loadingSession = () => typeof _loadingSessionId !== 'undefined' && !!_loadingSessionId;
    const creatingSession = () => typeof _newSessionInFlight !== 'undefined' && !!_newSessionInFlight;
    // Only the two native requests explicitly claimed by this extension get
    // a signal. Native navigation and unrelated requests remain untouched.
    const hostApi = api;
    api = function (path, opts = {}) {
      const claim = path === '/api/profile/switch' ? cancellableProfile :
        path === '/api/session/new' ? cancellableCreate : null;
      if (!claim || transition !== claim.operation || opts.signal || opts.method !== 'POST') return hostApi.call(this, path, opts);
      let body;
      try { body = JSON.parse(opts.body); } catch (_) { /* Not an owned JSON request. */ }
      if (path === '/api/profile/switch' ? switchGeneration() !== claim.generation || body?.name !== claim.name
          : !claim.operation.calling || body?.profile !== claim.name) return hostApi.call(this, path, opts);
      claim.inFlight = true;
      return Promise.resolve(hostApi.call(this, path, {...opts, signal: claim.controller.signal}))
        .finally(() => { claim.inFlight = false; });
    };
    // A handoff releases input only after the server's active profile agrees
    // with the mounted chat. A failed or timed-out read is unknown, not a pass.
    async function authoritativeProfile() {
      try {
        const payload = await api('/api/profiles', {timeoutMs: 2500, timeoutToast: false, retries: 0});
        return validName(payload?.active) ? payload.active : null;
      } catch (_) { return null; }
    }
    const ownsSession = (session, name) => !!session && (sessionProfile(session) === name ||
      (sessionProfile(session) === 'default' && (data?.profiles || []).some(p => p?.name === name && p.is_default === true)));

    // Both supported host loaders flush #msg before adopting a different SID.
    // After metadata-only adoption #msg can still hold the previous chat's draft.
    // Keep the host flush for a verified owner; do not replace or clear any
    // stored draft for an unconfirmed chat. Outside a transition this is a no-op.
    if (typeof _saveComposerDraftNow === 'function') {
      const saveHostDraft = _saveComposerDraftNow;
      _saveComposerDraftNow = function (sid, ...args) {
        if (draftOwner !== null && (sid !== draftOwner || !ownsSession(currentSession(), activeProfile()))) {
          return Promise.resolve();
        }
        return saveHostDraft.call(this, sid, ...args);
      };
    }

    function adoptEmptyChat(session) {
      const sid = session.session_id;
      if (isReady(session) && (draftOwner === sid || draftOwner === null)) return;
      if (draftOwner !== null && draftOwner !== sid && typeof _restoreComposerDraft === 'function') {
        _restoreComposerDraft(null, sid);
      }
      draftOwner = pending || handoff ? sid : null;
      ready = {session, generation: loadGeneration()};
    }

    function isReady(session) {
      return !!ready && ready.session === session && ready.generation === loadGeneration();
    }

    // New Chat has no session-open event. Observe its native creation receipt
    // separately from its promise: other loads can advance the generation
    // before the created session is installed.
    if (typeof _rememberNewChatDraftSession === 'function') {
      const rememberNativeNewChat = _rememberNewChatDraftSession;
      _rememberNewChatDraftSession = function (session, ...args) {
        const result = rememberNativeNewChat.call(this, session, ...args);
        if (session === currentSession() && !loadingSession() && !usableSession(session)) {
          if (transition?.creation === _newSessionInFlight) transition.acceptCreation();
          const creation = watchNativeCreate();
          if (creation) creation.created = {session, generation: loadGeneration()};
        }
        return result;
      };
    }

    function watchNativeCreate() {
      if (!(pending || handoff || failedChat) || !creatingSession()) return null;
      if (watchedCreate?.promise === _newSessionInFlight) return watchedCreate;
      const creation = watchedCreate = {promise: _newSessionInFlight, before: currentSession(), generation: loadGeneration(), created: null};
      Promise.resolve(creation.promise).then(() => {
        const session = currentSession();
        const receipt = creation.created;
        const committed = receipt ? receipt.session === session && receipt.generation === loadGeneration()
          : session !== creation.before && loadGeneration() === nextGeneration(creation.generation);
        if ((pending || handoff || failedChat) && session?.session_id && committed &&
            !loadingSession() && !usableSession(session)) {
          adoptEmptyChat(session);
          if (ownsSession(session, activeProfile())) failedChat = null;
        }
      }, () => {}).finally(() => {
        if (watchedCreate === creation) watchedCreate = null;
        sync();
      });
      return creation;
    }

    function clearSwitchToast() {
      const toast = document.getElementById('toast');
      if (switchToast && toast?.firstChild === switchToast && typeof dismissToast === 'function') dismissToast(toast);
      switchToast = null;
    }

    function setRecoveryText(element, active) {
      if (failedChat?.draft) setText(element, 'draftRestoreFailed', active);
      else if (failedChat?.unverified) setText(element, 'profileUnverified', failedChat.target, active);
      else if (failedChat?.target) setText(element, 'rollbackRestoreFailed', failedChat.target, active);
      else setText(element, 'recoveryGeneric', active);
    }

    // A direct same-name POST would flip the profile cookie without the host's
    // sidebar/embargo/profile-generation bookkeeping. When the cookie and the
    // client label disagree, walk the ordinary native switch path through the
    // authoritative profile and back to the mounted chat's owner. The host
    // no-ops a same-name switch and keeps the current chat for both legs
    // (_profileSwitchOpeningExistingSession), so cookie, label and sidebar are
    // reconciled without touching core or the stored draft.
    function swallowSwitchToast(prior, name) {
      const toast = document.getElementById('toast');
      if (!toast || toast.firstChild === prior || typeof dismissToast !== 'function') return;
      const message = toast.dataset.toastMessage || toast.textContent || '';
      if (message.includes(name)) dismissToast(toast);
    }

    async function reconcileProfile(owner, server) {
      if (server === owner) return true;
      if (!validName(server) || server === activeProfile() || typeof switchForExistingChat !== 'function') return false;
      const beforeServer = document.getElementById('toast')?.firstChild || null;
      if (await switchForExistingChat(server) !== true) return false;
      swallowSwitchToast(beforeServer, server);
      if (activeProfile() !== server) return false;
      const beforeOwner = document.getElementById('toast')?.firstChild || null;
      if (await switchForExistingChat(owner) !== true) return false;
      swallowSwitchToast(beforeOwner, owner);
      return activeProfile() === owner;
    }

    // Confirm the ordinary single-profile sidebar scope agrees with the chat
    // before releasing input. An unavailable or all-profiles read is unknown.
    async function sidebarAgrees(owner) {
      try {
        const payload = await api('/api/sessions?sidebar_source=webui&exclude_hidden=1',
          {timeoutMs: 2500, timeoutToast: false, retries: 0});
        return payload?.all_profiles === false && payload?.active_profile === owner &&
          Array.isArray(payload.sessions);
      } catch (_) { return false; }
    }

    // A superseding native navigation releases input only after its chat and
    // the server cookie agree. The native switch keeps the mounted chat; a
    // failed switch, a failed profile read, or an unrelated newer load leaves
    // the composer protected with a recovery note instead of guessing.
    function verifyHandoff(session, owner) {
      if (handoffCheck) return handoffCheck;
      const sid = session?.session_id;
      const generation = loadGeneration();
      handoffTarget = owner;
      handoffCheck = (async () => {
        try {
          if (!validName(owner) || !validSessionId(sid)) return false;
          if (activeProfile() !== owner) {
            if (typeof _profileSwitchOpeningExistingSession !== 'boolean' || typeof switchToProfile !== 'function') return false;
            const opening = switchForExistingChat(owner);
            if (await opening !== true) return false;
          }
          let server = await authoritativeProfile();
          if (server === null) return false;
          if (server !== owner) {
            // Reconcile through the ordinary native switch path; a direct POST
            // would move the cookie without the native sidebar update.
            if (!await reconcileProfile(owner, server)) return false;
            server = await authoritativeProfile();
            if (server !== owner) return false;
          }
          if (!await sidebarAgrees(owner)) return false;
          return server === owner && currentSession() === session &&
            currentSession()?.session_id === sid && loadGeneration() === generation &&
            activeProfile() === owner && ownsSession(session, owner);
        } catch (_) { return false; }
      })().then(ok => {
        handoff = false;
        handoffTarget = '';
        if (ok) {
          failedChat = null;
          if (isReady(session) && ownsSession(session, activeProfile())) draftOwner = null;
          setText(status, 'active', activeProfile());
        } else {
          failedChat = {unverified: true, target: owner};
          setRecoveryText(status, activeProfile());
        }
      }).finally(() => {
        handoffCheck = null;
        sync();
      });
      return handoffCheck;
    }

    // Prevent sending the source draft under destination credentials, even if
    // rollback itself fails. Never release an inert state we didn't set.
    function syncComposerSafety() {
      const session = currentSession();
      const active = activeProfile();
      const wasLocked = composerLocked;
      if (transition?.superseded()) transition.abandon();
      watchNativeCreate();
      if ((pending || handoff) && handoffTimer === null) handoffTimer = setTimeout(() => {
        handoffTimer = null;
        sync();
      }, 50);
      if (!pending && !handoff && handoffTimer !== null) {
        clearTimeout(handoffTimer);
        handoffTimer = null;
      }
      // A newer native load may finish (or fail) after our promise returns.
      // There is no failure hook. Check only during this handoff, and accept
      // readiness exclusively from a matching loaded/create receipt.
      if (handoff && !pending) {
        if (loadingSession() || creatingSession() || nativeBusy() || watchedCreate || profileChange || handoffCheck) {
          if (!handoffCheck && handoffTimer === null) handoffTimer = setTimeout(() => {
            handoffTimer = null;
            sync();
          }, 50);
        } else if (!isReady(session) || !session?.session_id) {
          handoff = false;
          clearTimeout(handoffTimer);
          handoffTimer = null;
          failedChat ||= {};
          handoffTarget = '';
          setRecoveryText(status, active);
        } else {
          // Keep the lock while the server confirms the mounted chat's profile.
          verifyHandoff(session, sessionProfile(session));
        }
      }
      const mismatch = session?.session_id && validName(active) && !ownsSession(session, active);
      const blocked = failedChat || pending || handoff || (composerLocked && mismatch);
      if (blocked && !composer.inert) {
        composer.inert = composerLocked = true;
      } else if (!blocked && composerLocked) {
        composer.inert = composerLocked = false;
      }
      // Clear a stale "Switching to profile …" announcement once the guard is
      // actually released, so screen readers hear the real active profile.
      if (wasLocked && !composerLocked && !pending && !handoff && !failedChat && validName(active) &&
          ['switching', 'longWait', 'draftRestoreFailed', 'profileUnverified', 'rollbackRestoreFailed',
           'recoveryGeneric', 'recoveryNeeded', 'rollbackFailed'].includes(statusKind)) {
        setText(status, 'active', active);
      }
      // Hide an unverified draft without changing textarea/tray geometry or
      // mutating the stored source draft. A loaded receipt exposes its owner.
      const hideDraft = Boolean(blocked && draftOwner !== null &&
        (mismatch || draftOwner !== session?.session_id || loadingSession() ||
         (pending && active !== pendingFrom) || (handoff && !isReady(session))));
      composer.classList.toggle('hpb-draft-unverified', hideDraft);
      const showRecovery = Boolean(failedChat || (composerLocked && mismatch && !pending && !handoff));
      composer.classList.toggle('hpb-composer-pending', Boolean((pending || handoff) && !showRecovery));
      composer.classList.toggle('hpb-composer-locked', showRecovery);
      recovery.hidden = !showRecovery && !longWait();
      if (showRecovery) setRecoveryText(recovery, active);
      else if (longWait()) setText(recovery, 'longWait', pending || active);
      else if (recovery.textContent) setText(recovery);
    }

    function usableSession(session, hasMessages = false) {
      return session && validSessionId(session.session_id) && !session.archived && !session.default_hidden &&
        !session.read_only && !session.is_read_only &&
        !(typeof _isExternalSession === 'function' && _isExternalSession(session)) &&
        (hasMessages || Number(session.message_count) > 0 || session.active_stream_id ||
          session.has_pending_user_message || session.pending_user_message);
    }

    function forgetFallback(name) {
      fallbackInTab.delete(name);
      const key = fallbackKey(name);
      if (storage?.get(key, null)) storage.remove(key);
    }

    function rememberFallback(name, saved, sid) {
      if (savedSession(name) !== saved) return;
      const fallback = {saved, sid};
      if (storage?.set(fallbackKey(name), fallback)) fallbackInTab.delete(name);
      else fallbackInTab.set(name, fallback);
    }

    function rememberCurrentSession(session, explicit = false) {
      const name = activeProfile();
      if (!validName(name) || session !== currentSession() ||
          !usableSession(session, typeof S !== 'undefined' && S.messages?.length > 0)) return;
      if (!ownsSession(session, name)) return;
      const sid = session.session_id;
      const key = sessionStorageKey(name);
      const fallback = fallbackInTab.get(name) ?? storage?.get(fallbackKey(name), null);
      // Reloading or departing an automatically opened fallback is not the
      // user's choice to replace the saved chat after a transient failure.
      if (fallback && fallback.saved === savedSession(name) && fallback.sid === sid && !explicit) return;
      forgetFallback(name);
      if (storage?.get(key, null) === sid) recentSessionInTab.delete(name);
      else if (storage?.set(key, sid) && storage.get(key, null) === sid) recentSessionInTab.delete(name);
      else recentSessionInTab.set(name, sid);
    }

    const tracksSessionOpen = typeof window.registerHermesSessionOpenHandler === 'function';
    window.registerHermesSessionOpenHandler?.((sid, session, event) => {
      // The native cross-profile retry uses force + skipProfileResolve. Normal
      // background refreshes should not count as the user visiting a chat.
      const opts = event.opts || {};
      if (event.preload && transition && !opts.profileButtonsOwnedLoad) {
        transition.abandon();
        // The pre-open hook runs before core increments its generation.
        // Sync after that synchronous claim, not before the load starts.
        queueMicrotask(sync);
      }
      if (event.preload && event.opts && failedChat && !busy() && !loadingSession() && !creatingSession() &&
          !opts.profileButtonsOwnedLoad && !opts.externalRefreshReason) {
        // Recovery follows the actual mounted chat, including a later failed
        // load. Native profile resolution runs after this hook.
        if (currentSession()?.session_id === sid) opts.force = true;
      }
      if (event.loaded) {
        if (session === currentSession() && ownsSession(session, activeProfile())) {
          // Forced refreshes may preserve active input. A transcript receipt
          // isn't a draft receipt while the draft is owned by a different SID.
          // Restore through WebUI's own helper without preserving that input.
          // The supported native restore replaces the pendingFiles array only
          // when it applies a draft; suppression is not a successful receipt.
          if (draftOwner !== null && draftOwner !== sid) {
            const previousFiles = S.pendingFiles;
            if (typeof _restoreComposerDraft === 'function') _restoreComposerDraft(session.composer_draft || null, sid);
            if (S.pendingFiles === previousFiles) {
              failedChat ||= {draft: true};
              syncComposerSafety();
              return;
            }
          }
          if (ownedLoad && opts.profileButtonsOwnedLoad === ownedLoad) ownedLoad.opened = session;
          if (!opts.profileButtonsOwnedLoad && (!opts.force || opts.skipProfileResolve) && !opts.externalRefreshReason) {
            rememberCurrentSession(session, !opts.preserveActiveInput);
          }
          ready = {session, generation: loadGeneration()};
          draftOwner = pending || handoff ? sid : null;
          failedChat = null;
          if (!pending) clearSwitchToast();
        }
        syncComposerSafety();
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
        throw NAVIGATION_FAILED;
      }
      return payload.sessions;
    }

    async function confirmedMissing(sid) {
      // Native loadSession may handle an HTTP error and resolve without
      // returning a status. Only a scoped metadata read can confirm absence;
      // neither an incomplete roster nor a message-load failure proves it.
      try {
        await api(`/api/session?session_id=${encodeURIComponent(sid)}&messages=0&resolve_model=0`,
          {timeoutMs: 2500, timeoutToast: false, redirect401: false, retries: 0});
      } catch (error) {
        return error?.status === 404;
      }
      return false;
    }

    function switchForExistingChat(name) {
      // Same native branch as opening a row in the All profiles sidebar.
      // WebUI captures this intent synchronously, before its first await.
      if (typeof _profileSwitchOpeningExistingSession !== 'boolean') {
        throw NAVIGATION_FAILED;
      }
      const previous = _profileSwitchOpeningExistingSession;
      _profileSwitchOpeningExistingSession = true;
      try { return switchToProfile(name); }
      finally { _profileSwitchOpeningExistingSession = previous; }
    }

    async function saveDepartingDraft(session, from) {
      const sid = session?.session_id;
      if (!sid || !ownsSession(session, from) || typeof _saveComposerDraftNow !== 'function' ||
          session.read_only || session.is_read_only) return;
      const draftText = document.getElementById('msg')?.value || '';
      const files = [...(S.pendingFiles || [])];
      const binding = typeof _peekRestoredGoalContinuationDraft === 'function'
        ? _peekRestoredGoalContinuationDraft() : null;
      const continuation = binding?.id && String(binding.text || '').trim() === draftText.trim()
        ? binding.id : '';
      try { await _saveComposerDraftNow(sid, draftText, files, continuation); }
      catch (error) {
        if (currentSession() === session && activeProfile() === from &&
            typeof _handleComposerDraftPostFailure === 'function') {
          _handleComposerDraftPostFailure(error, sid, draftText, files);
        }
      }
    }

    async function choose(name) {
      if (longWait() && name === transition?.from && transition.cancelEarly()) return;
      if (longWait() && transition?.cancel(name)) return;
      const interrupt = canLeaveWait();
      if ((!interrupt && (busy() || loadingSession() || creatingSession())) ||
          name === activeProfile() || typeof switchToProfile !== 'function') return;
      if (interrupt) transition?.abandon();
      const displacedLoad = interrupt ? loadGeneration() : null;
      const from = activeProfile();
      const source = currentSession();
      const sourceSid = source?.session_id;
      let expectedLoad = loadGeneration();
      let expectedSwitch = switchGeneration();
      let lastMounted = source;
      const operation = {from, creation: null, calling: false, controller: new AbortController(), cancelled: false};
      operation.canCancel = () => !operation.cancelled && [cancellableProfile, cancellableCreate]
        .some(claim => claim?.operation === operation && claim.inFlight);
      operation.cancel = next => {
        if (transition !== operation || !operation.canCancel()) return false;
        operation.cancelled = true;
        operation.next = next;
        operation.priorToast = document.getElementById('toast')?.firstChild;
        waitStartedAt = Date.now();
        pending = next;
        const reason = new Error('profile-buttons:cancelled');
        reason.name = 'AbortError';
        operation.controller.abort(reason);
        sync();
        return true;
      };
      operation.cancelEarly = () => {
        if (transition !== operation || currentSession() !== source || !isReady(source) ||
            !ownsSession(source, from) || activeProfile() !== from || loadingSession() ||
            creatingSession() || nativeBusy() || profileChange) return false;
        transition = null;
        pending = '';
        handoff = false;
        handoffTarget = '';
        draftOwner = null;
        setText(status, 'active', from);
        sync();
        return true;
      };
      operation.acceptCreation = () => {
        if (loadGeneration() === nextGeneration(expectedLoad)) expectedLoad = nextGeneration(expectedLoad);
      };
      operation.superseded = () => !operation.calling && (loadGeneration() !== expectedLoad || switchGeneration() !== expectedSwitch ||
        (creatingSession() && _newSessionInFlight !== operation.creation));
      const replaced = () => transition !== operation || loadGeneration() !== expectedLoad || switchGeneration() !== expectedSwitch ||
        creatingSession() || (loadingSession() && loadGeneration() !== displacedLoad) || nativeBusy();
      const atSource = () => currentSession()?.session_id === sourceSid;
      const atOwnedSession = () => currentSession() === lastMounted;
      const abandoned = operation.abandon = () => {
        if (transition !== operation) return;
        transition = null;
        pending = '';
        handoff = true;
        handoffTarget = activeProfile();
        setText(status, 'switching', handoffTarget);
        queueMicrotask(sync);
      };
      const changeProfile = async profile => {
        const flight = profileChange = {};
        const claim = cancellableProfile = {operation, name: profile, generation: nextGeneration(expectedSwitch), controller: operation.controller};
        try {
          const request = switchForExistingChat(profile);
          expectedSwitch = nextGeneration(expectedSwitch);
          const changed = await request;
          if (creatingSession() && switchGeneration() === expectedSwitch) {
            // A native New Chat may still be waiting for its own server response.
            try { await _newSessionInFlight; } catch (_) { /* No newer chat to preserve. */ }
          }
          if (changed === true && switchGeneration() === expectedSwitch && !nativeBusy() &&
              loadGeneration() !== expectedLoad && !loadingSession() && !atOwnedSession()) {
            const newer = currentSession();
            if (newer?.session_id && validName(sessionProfile(newer)) && !ownsSession(newer, activeProfile())) {
              // The late response also set the browser's profile cookie. Restore
              // the newer chat's profile through the native switch, not by
              // relabeling the UI or loading the stale source conversation.
              const repair = switchForExistingChat(sessionProfile(newer));
              expectedSwitch = nextGeneration(expectedSwitch);
              await repair;
            }
          }
          return changed;
        } finally {
          if (cancellableProfile === claim) cancellableProfile = null;
          // A late rollback can briefly finish under the old cookie before
          // repairing the newer chat's profile. Keep that handoff protected
          // across both native calls, but never wait here for transcript IO.
          if (profileChange === flight) {
            profileChange = null;
            sync();
          }
        }
      };
      const loadOwned = async (sid, profile, force = false) => {
        if (replaced() || !atOwnedSession() || activeProfile() !== profile) return null;
        const previous = lastMounted;
        const receipt = ownedLoad = {opened: null};
        try {
          // Keep the host's session loader, but drive at most one continuation
          // ourselves. The host's nested retry skips its preload hook, so an
          // unexplained generation bump cannot safely be adopted after await.
          let opening;
          operation.calling = true;
          try {
            opening = loadSession(sid, {force, skipProfileResolve: true,
              skipLineageResolve: true, skipContinuationResolve: true, profileButtonsOwnedLoad: receipt});
            if (loadGeneration() === nextGeneration(expectedLoad)) expectedLoad = nextGeneration(expectedLoad);
          } finally { operation.calling = false; }
          await opening;
        } catch (_) { /* Some WebUI versions return instead of throwing on HTTP errors. */ }
        finally { if (ownedLoad === receipt) ownedLoad = null; }
        if (replaced() || activeProfile() !== profile) return null;
        const session = currentSession();
        if (session !== previous && session?.session_id !== sid) return null;
        lastMounted = session;
        const opened = receipt.opened === session || (!tracksSessionOpen && (!force || session !== previous));
        return opened && session?.session_id === sid && ownsSession(session, profile);
      };
      const openTarget = async target => {
        const sid = target.session_id;
        const opened = await loadOwned(sid, name);
        if (!opened) return opened;
        const continuation = lastMounted.continuation_session_id;
        return validSessionId(continuation) && continuation !== sid
          ? await loadOwned(continuation, name, true) : true;
      };
      transition = operation;
      handoffTarget = '';
      waitStartedAt = Date.now();
      pending = name;
      pendingFrom = from;
      if (!failedChat && !handoff) ready = {session: source, generation: expectedLoad};
      if (draftOwner === null) draftOwner = sourceSid || '';
      clearSwitchToast();
      setText(status, 'switching', name);
      sync();
      try {
        if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
        const saved = savedSession(name);
        const hasSaved = validSessionId(saved);
        let rows;
        let target = null;
        if (!hasSaved) {
          const payload = await api('/api/sessions?all_profiles=1&sidebar_source=webui&exclude_hidden=1', sessionListOptions);
          if (replaced() || !atSource() || activeProfile() !== from) return abandoned();
          if (payload?.all_profiles !== true || !Array.isArray(payload.sessions)) {
            throw NAVIGATION_FAILED;
          }
          rows = payload.sessions;
          target = chooseExistingSession(rows, name, null);
        }
        rememberCurrentSession(source);
        if (typeof loadSession !== 'function') throw NAVIGATION_FAILED;
        await saveDepartingDraft(source, from);
        if (replaced() || !atSource() || activeProfile() !== from) return abandoned();
        const before = sidebarRows();
        const ok = await changeProfile(name);
        if (replaced() || !atSource()) return abandoned();
        if (ok !== true || activeProfile() !== name) throw NAVIGATION_FAILED;
        syncComposerSafety();

        const forgetSaved = () => {
          if (recentSessionInTab.get(name) === saved) recentSessionInTab.delete(name);
          const key = sessionStorageKey(name);
          if (storage?.get(key, null) === saved) storage.remove(key);
          forgetFallback(name);
        };
        const assessSaved = async () => {
          const missing = await confirmedMissing(saved);
          if (replaced() || !atOwnedSession() || activeProfile() !== name) return null;
          if (missing && savedSession(name) === saved) forgetSaved();
          return !missing;
        };
        let keepSaved = false;
        if (hasSaved) {
          rows = await sessionsAfterSwitch(name, before);
          if (replaced() || !atSource() || activeProfile() !== name) return abandoned();
          target = chooseExistingSession(rows, name, saved);
          if (target?.session_id !== saved) {
            keepSaved = await assessSaved();
            if (keepSaved === null) return abandoned();
          }
        }
        if (target) {
          let opened = await openTarget(target);
          if (opened === false && target.session_id === saved) {
            keepSaved = await assessSaved();
            if (keepSaved === null) return abandoned();
            target = chooseExistingSession(rows.filter(row => row?.session_id !== saved), name, null);
            if (target) opened = await openTarget(target);
          }
          if (opened === null) return abandoned();
          if (!opened) throw NAVIGATION_FAILED;
          if (keepSaved) rememberFallback(name, saved, currentSession().session_id);
          else rememberCurrentSession(currentSession());
        }
        if (!target && !ownsSession(currentSession(), name)) {
          // Only a successful list may establish that no usable chat exists.
          if (typeof newSession !== 'function') throw NAVIGATION_FAILED;
          const workspaceVisible = typeof _workspacePanelMode !== 'undefined' && _workspacePanelMode !== 'closed';
          const claim = cancellableCreate = {operation, name, controller: operation.controller};
          try {
            operation.calling = true;
            const opening = newSession(false, {awaitWorkspaceLoad: workspaceVisible, worktree: false});
            operation.creation = typeof _newSessionInFlight !== 'undefined' ? _newSessionInFlight : null;
            operation.calling = false;
            await opening;
          } finally {
            operation.calling = false;
            if (cancellableCreate === claim) cancellableCreate = null;
          }
          if (!atSource() && ownsSession(currentSession(), name) && loadGeneration() === nextGeneration(expectedLoad)) {
            expectedLoad = nextGeneration(expectedLoad);
          }
          if (replaced() || activeProfile() !== name) return abandoned();
          if (!ownsSession(currentSession(), name)) throw NAVIGATION_FAILED;
          adoptEmptyChat(currentSession());
          if (keepSaved) rememberFallback(name, saved, currentSession().session_id);
        }
        setText(status, 'active', activeProfile());
      } catch (_) {
        if (operation.cancelled && transition === operation) {
          operation.controller = new AbortController();
          const toast = document.getElementById('toast');
          if (toast?.firstChild !== operation.priorToast && toast?.dataset.toastMessage?.includes('profile-buttons:cancelled') &&
              typeof dismissToast === 'function') dismissToast(toast);
          try {
            // Headers may have applied the new cookie before an aborted body.
            // Reconcile through native switches, never by relabeling S.
            const actual = (await api('/api/profiles', {...sessionListOptions, timeoutMs:2500})).active;
            if (replaced() || !atOwnedSession()) return abandoned();
            if (!validName(actual)) throw NAVIGATION_FAILED;
            if (actual !== activeProfile() && await changeProfile(actual) !== true) throw NAVIGATION_FAILED;
            if (replaced() || !atOwnedSession()) return abandoned();
            if (from !== activeProfile() && await changeProfile(from) !== true) throw NAVIGATION_FAILED;
            if (replaced() || !atOwnedSession()) return abandoned();
            if (!sourceSid || !await loadOwned(sourceSid, from, true)) throw NAVIGATION_FAILED;
            failedChat = null;
            setText(status, 'active', from);
          } catch (_) {
            if (transition !== operation) return;
            failedChat = {target:name};
            setRecoveryText(status, activeProfile());
          }
          return;
        }
        if (replaced() || !atOwnedSession()) return abandoned();
        if (activeProfile() === name) {
          // Failed load/create can leave the old session mounted with its
          // transcript cleared. Restore both the profile and that exact chat.
          let restoredChat = false;
          const toast = document.getElementById('toast');
          const priorToast = toast?.firstChild;
          try {
            const restored = await changeProfile(from);
            if (replaced() || !atOwnedSession()) return abandoned();
            // Suppress only the host's duplicate toast for this failed
            // rollback. Do not dismiss an unrelated, newer notification.
            if (restored === false && toast?.firstChild !== priorToast &&
                typeof t === 'function' && toast?.dataset.toastMessage?.startsWith(t('switch_failed')) &&
                typeof dismissToast === 'function') dismissToast(toast);
            if (restored === true && activeProfile() === from && sourceSid) {
              restoredChat = await loadOwned(sourceSid, from, true);
              if (restoredChat === null) return abandoned();
            } else if (restored === true && activeProfile() === from && !sourceSid) {
              restoredChat = true;
            }
          } catch (_) { /* Report the actual profile, never a claimed rollback. */ }
          if (replaced() || !atOwnedSession()) return abandoned();
          if (!restoredChat) failedChat = {target: name};
        }
        if (failedChat) setRecoveryText(status, activeProfile() || from);
        else {
          setText(status, 'switchFailedFor', name, activeProfile() || from);
          if (typeof showToast === 'function') {
            showToast(status.textContent, 5000, 'error');
            switchToast = document.getElementById('toast')?.firstChild;
          }
        }
      } finally {
        // An obsolete Promise may finish during a third transition. It owns
        // neither the current pending state nor the current draft/recovery.
        if (transition !== operation) return;
        transition = null;
        const session = currentSession();
        if (!handoff && !failedChat && !loadingSession() && ownsSession(session, activeProfile())) {
          draftOwner = null;
        }
        syncComposerSafety();
        pending = '';
        sync();
        if (operation.cancelled && operation.next !== from && !failedChat) queueMicrotask(() => {
          if (!busy() && currentSession() === lastMounted && isReady(lastMounted) && loadGeneration() === expectedLoad && activeProfile() === from) choose(operation.next);
        });
      }
    }

    const toolbarButtons = () => [...list.children, gear];
    const toolbarKey = button => button === gear ? '' : button.dataset.profile;
    function syncToolbar() {
      const buttons = toolbarButtons();
      const enabled = buttons.filter(button => !button.disabled);
      const target = enabled.find(button => toolbarKey(button) === toolbarFocus) ||
        enabled.find(button => button.getAttribute('aria-pressed') === 'true') || enabled[0];
      for (const button of buttons) button.tabIndex = button === target ? 0 : -1;
      return target;
    }
    const scrollRange = () => Math.max(0, list.scrollWidth - list.clientWidth);
    const thumbWidth = () => Math.min(list.clientWidth, Math.max(24,
      list.clientWidth * (list.clientWidth / (list.scrollWidth || 1))));
    function updateEdges() {
      const range = scrollRange();
      list.classList.toggle('hpb-more-start', list.scrollLeft > 1);
      list.classList.toggle('hpb-more-end', range - list.scrollLeft > 1);
      scrollTrack.hidden = range <= 1 || list.clientWidth <= 24;
      if (!scrollTrack.hidden) {
        const width = thumbWidth();
        scrollThumb.style.width = `${width}px`;
        scrollThumb.style.transform = `translateX(${(list.clientWidth - width) * Math.max(0, list.scrollLeft) / range}px)`;
      }
    }
    function revealButton(button) {
      if (button === gear) return;
      const bounds = button.getBoundingClientRect();
      const box = list.getBoundingClientRect();
      // Keep focused text and its outline out of the 24 px overflow fade.
      // At a true edge the browser clamps the scroll and the fade disappears.
      const pad = Math.max(0, Math.min(24, (box.width - bounds.width) / 2));
      if (bounds.left < box.left + pad) list.scrollLeft -= Math.ceil(box.left + pad - bounds.left);
      else if (bounds.right > box.right - pad) list.scrollLeft += Math.ceil(bounds.right - box.right + pad);
    }
    nav.addEventListener('focusin', ({target}) => {
      if (!toolbarButtons().includes(target)) return;
      toolbarFocus = toolbarKey(target);
      syncToolbar();
      if (target.matches(':focus-visible')) revealButton(target);
    });
    nav.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const buttons = toolbarButtons().filter(button => !button.disabled);
      const i = buttons.indexOf(event.target);
      if (i < 0) return;
      let next;
      if (event.key === 'Home') next = buttons[0];
      else if (event.key === 'End') next = buttons.at(-1);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const step = event.key === 'ArrowRight' ? 1 : -1;
        next = buttons[(i + step + buttons.length) % buttons.length];
      } else return;
      event.preventDefault();
      next.focus({preventScroll: true});
      revealButton(next);
    });
    let thumbPointer = null;
    const moveThumb = event => {
      if (thumbPointer?.id !== event.pointerId) return;
      const room = list.clientWidth - thumbWidth();
      if (room > 0) {
        const pos = event.clientX - scrollTrack.getBoundingClientRect().left - thumbPointer.offset;
        list.scrollLeft = pos / room * scrollRange();
      }
    };
    scrollTrack.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || thumbPointer) return;
      event.preventDefault();
      const thumb = scrollThumb.getBoundingClientRect();
      thumbPointer = {id:event.pointerId, offset:event.target === scrollThumb ? event.clientX - thumb.left : thumb.width / 2};
      scrollTrack.setPointerCapture(event.pointerId);
      scrollTrack.classList.add('hpb-scroll-dragging');
      moveThumb(event);
    });
    scrollTrack.addEventListener('pointermove', moveThumb);
    scrollTrack.addEventListener('lostpointercapture', event => {
      if (thumbPointer?.id !== event.pointerId) return;
      thumbPointer = null;
      scrollTrack.classList.remove('hpb-scroll-dragging');
    });
    list.addEventListener('wheel', event => {
      // Keep native horizontal gestures and zoom; let vertical scrolling
      // continue normally once the row reaches an edge in that direction.
      if (!mouse.matches || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey ||
          event.altKey || event.metaKey || event.deltaX || !event.deltaY || !scrollRange()) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientWidth : 1;
      const before = list.scrollLeft;
      list.scrollLeft += event.deltaY * unit;
      if (list.scrollLeft !== before) event.preventDefault();
    }, {passive: false});
    list.addEventListener('scroll', updateEdges, {passive: true});
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => {
      const focused = document.activeElement;
      if (focused?.parentElement === list) revealButton(focused);
      updateEdges();
    }).observe(list);

    function sync() {
      syncComposerSafety();
      if (!data || !Array.isArray(data.profiles)) return;
      const active = activeProfile();
      const selected = selection();
      const profiles = orderedProfiles(availableProfiles()).filter(p => selected === null || selected.has(p.name));
      nav.hidden = data.single_profile_mode === true;
      const key = JSON.stringify(profiles.map(p => p.name));
      const restoreFocus = key !== renderedKey && list.contains(document.activeElement);
      if (drag && (key !== renderedKey || nav.hidden || busy())) finishDrag();
      if (key !== renderedKey) {
        renderedKey = key;
        list.replaceChildren();
        for (const p of profiles) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'hpb-button';
          button.dataset.profile = p.name;
          const name = document.createElement('span');
          name.className = 'hpb-button-name';
          name.textContent = p.name;
          button.appendChild(name);
          localizeButton(button);
          button.addEventListener('click', () => choose(p.name));
          list.appendChild(button);
        }
      }
      const switching = busy();
      const pressed = pending || handoff ? pendingFrom : active;
      nav.setAttribute('aria-busy', String(switching));
      for (const button of list.children) {
        const selected = button.dataset.profile === pressed;
        button.setAttribute('aria-pressed', String(selected));
        button.disabled = (switching && !canLeaveWait()) || typeof switchToProfile !== 'function';
        button.classList.toggle('hpb-pending', button.dataset.profile === (pending || (handoff && active) || handoffTarget));
      }
      const tabStop = syncToolbar();
      if (restoreFocus && tabStop && document.activeElement === document.body && nav.getClientRects().length) {
        tabStop.focus({preventScroll:true});
        revealButton(tabStop);
      }
      // Only scroll this row; never scroll the conversation or the page.
      if (pressed !== lastActive && !nav.hidden && nav.getClientRects().length) {
        lastActive = pressed;
        const selected = [...list.children].find(b => b.dataset.profile === pressed);
        if (selected && !list.contains(document.activeElement)) revealButton(selected);
      }
      updateEdges();
    }

    function pruneProfileStorage(profiles) {
      const names = new Set(profiles.map(profile => profile.name));
      for (const name of recentSessionInTab.keys()) {
        if (!names.has(name)) recentSessionInTab.delete(name);
      }
      for (const name of fallbackInTab.keys()) {
        if (!names.has(name)) fallbackInTab.delete(name);
      }
      if (!storage) return;
      const prefix = sessionStorageKey('');
      const fallbackPrefix = fallbackKey('');
      const values = storage.getAll?.() || {};
      for (const key of Object.keys(values)) {
        if (key.startsWith(prefix) && !names.has(key.slice(prefix.length))) storage.remove(key);
        if (key.startsWith(fallbackPrefix) && !names.has(key.slice(fallbackPrefix.length))) storage.remove(key);
      }
      for (const key of ['profileOrder', 'selectedProfiles']) {
        const previous = values[key];
        if (!Array.isArray(previous)) continue;
        const kept = previous.filter(name => names.has(name));
        if (kept.length !== previous.length) {
          if (key === 'selectedProfiles' && !kept.length) storage.remove(key);
          else storage.set(key, kept);
        }
      }
    }

    function editableProfileList(result) {
      return result?.single_profile_mode === false && Array.isArray(result.profiles) && result.profiles.length > 0 &&
        result.profiles.every(profile => validName(profile?.name)) &&
        new Set(result.profiles.map(profile => profile.name)).size === result.profiles.length;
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
          if (editableProfileList(result)) pruneProfileStorage(result.profiles);
          sync();
          return result;
        } catch (_) {
          // Do not invent profile names or fall back to unauthenticated requests.
          setText(status, 'refreshError');
        }
      })().finally(() => { loading = null; });
      return loading;
    }

    // Observe profile controls, never conversation list or message subtrees.
    const observer = new MutationObserver(sync);
    for (const id of ['profileChipLabel', 'titlebarProfileLabel']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {childList: true, characterData: true, subtree: true});
    }
    for (const id of ['profileChip', 'titlebarProfileBtn']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {attributes: true, attributeFilter: ['class', 'disabled']});
    }
    for (const id of ['btnNewChat', 'btnTitlebarNewChat']) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, {attributes: true, attributeFilter: ['aria-busy']});
    }


    function align() {
      const width = composer.getBoundingClientRect().width;
      if (width > 0) {
        nav.style.width = `${width}px`;
        // Keep the out-of-flow note inside the composer column, even when the
        // composer wrapper is wider than the chat input.
        recovery.style.maxWidth = `${width}px`;
      }
      sync();
    }
    // Follow the actual composer width, including host themes and future changes.
    if (typeof ResizeObserver === 'function') new ResizeObserver(align).observe(composer);
    else window.addEventListener('resize', align);
    align();
    document.getElementById('msg')?.addEventListener('focus', () => refresh());
    const chat = document.getElementById('mainChat');
    if (chat) new MutationObserver(() => {
      if (chat.getClientRects().length) { align(); refresh(); }
    }).observe(chat, {attributes: true, attributeFilter: ['class', 'style', 'hidden']});
    window.addEventListener('focus', () => refresh());
    window.addEventListener('storage', sync);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    nav.addEventListener('pointerenter', () => refresh());
    refresh(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
