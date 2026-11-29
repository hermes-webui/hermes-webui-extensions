/* Profile Buttons v1.5.0 — local Hermes WebUI extension, no host patches. */
(() => {
  'use strict';
  const ID = 'hermes-profile-buttons';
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
      hint: "Choose which profiles to show. Drag buttons in the row to reorder them. These settings stay in this browser. Hidden buttons do not disable profiles.",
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
      chatsError: "Could not load chats for this profile",
      crossProfileUnavailable: "Opening chats across profiles is unavailable",
      switching: "Switching to profile {name}",
      openChatUnavailable: "Opening chats is unavailable",
      switchError: "Could not switch profiles",
      openChatError: "Could not open the chat for this profile",
      newChatUnavailable: "Creating chats is unavailable",
      openProfileError: "Could not open this profile",
      active: "Active profile: {name}",
      retry: "Could not open this profile. Try again.",
      profileTip: "Switch to profile {name}",
      dragTip: "Drag to reorder",
      refreshError: "Could not refresh the profile list",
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
      hint: "Scegli quali profili mostrare. Trascina i pulsanti nella barra per riordinarli. Le impostazioni restano in questo browser. Nascondere un pulsante non disattiva il profilo.",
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
      chatsError: "Impossibile caricare le chat di questo profilo",
      crossProfileUnavailable: "Non è possibile aprire chat di altri profili",
      switching: "Passaggio al profilo {name}",
      openChatUnavailable: "Apertura delle chat non disponibile",
      switchError: "Impossibile cambiare profilo",
      openChatError: "Impossibile aprire la chat di questo profilo",
      newChatUnavailable: "Creazione di chat non disponibile",
      openProfileError: "Impossibile aprire questo profilo",
      active: "Profilo attivo: {name}",
      retry: "Impossibile aprire questo profilo. Riprova.",
      profileTip: "Passa al profilo {name}",
      dragTip: "Trascina per riordinare",
      refreshError: "Impossibile aggiornare l’elenco dei profili",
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
      hint: "表示するプロフィールを選んでください。列のボタンをドラッグすると並べ替えられます。設定はこのブラウザーに保存されます。ボタンを非表示にしてもプロフィールは無効になりません。",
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
      chatsError: "このプロフィールのチャットを読み込めませんでした",
      crossProfileUnavailable: "別のプロフィールのチャットは開けません",
      switching: "プロフィール {name} に切り替え中",
      openChatUnavailable: "チャットを開けません",
      switchError: "プロフィールを切り替えられませんでした",
      openChatError: "このプロフィールのチャットを開けませんでした",
      newChatUnavailable: "チャットを作成できません",
      openProfileError: "このプロフィールを開けませんでした",
      active: "使用中のプロフィール: {name}",
      retry: "このプロフィールを開けませんでした。もう一度お試しください。",
      profileTip: "プロフィール {name} に切り替え",
      dragTip: "ドラッグして並べ替え",
      refreshError: "プロフィール一覧を更新できませんでした",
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
      hint: "Отметьте нужные профили. Порядок кнопок меняется перетаскиванием мышью в полосе. Выбор и порядок сохраняются только в этом браузере и не отключают остальные профили.",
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
      chatsError: "Не удалось получить список чатов профиля",
      crossProfileUnavailable: "Открытие чата между профилями недоступно",
      switching: "Переключение на профиль {name}",
      openChatUnavailable: "Открытие чата недоступно",
      switchError: "Не удалось переключить профиль",
      openChatError: "Не удалось открыть чат профиля",
      newChatUnavailable: "Создание чата недоступно",
      openProfileError: "Не удалось открыть профиль",
      active: "Активный профиль: {name}",
      retry: "Не удалось открыть профиль. Повторите попытку.",
      profileTip: "Переключить на профиль {name}",
      dragTip: "Перетащите мышью, чтобы изменить порядок",
      refreshError: "Не удалось обновить список профилей",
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
      hint: "Elige qué perfiles mostrar. Arrastra los botones de la fila para reordenarlos. Estos ajustes se guardan en este navegador. Ocultar un botón no desactiva el perfil.",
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
      chatsError: "No se pudieron cargar los chats de este perfil",
      crossProfileUnavailable: "No se pueden abrir chats de otros perfiles",
      switching: "Cambiando al perfil {name}",
      openChatUnavailable: "No se pueden abrir chats",
      switchError: "No se pudo cambiar de perfil",
      openChatError: "No se pudo abrir el chat de este perfil",
      newChatUnavailable: "No se pueden crear chats",
      openProfileError: "No se pudo abrir este perfil",
      active: "Perfil activo: {name}",
      retry: "No se pudo abrir este perfil. Vuelve a intentarlo.",
      profileTip: "Cambiar al perfil {name}",
      dragTip: "Arrastra para reordenar",
      refreshError: "No se pudo actualizar la lista de perfiles",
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
      hint: "Wählen Sie die Profile aus, die angezeigt werden sollen. Ziehen Sie die Schaltflächen in der Leiste, um sie neu anzuordnen. Die Einstellungen bleiben in diesem Browser. Ausgeblendete Schaltflächen deaktivieren keine Profile.",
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
      chatsError: "Die Chats dieses Profils konnten nicht geladen werden",
      crossProfileUnavailable: "Chats anderer Profile können nicht geöffnet werden",
      switching: "Wechsel zu Profil {name}",
      openChatUnavailable: "Chats können nicht geöffnet werden",
      switchError: "Das Profil konnte nicht gewechselt werden",
      openChatError: "Der Chat dieses Profils konnte nicht geöffnet werden",
      newChatUnavailable: "Chats können nicht erstellt werden",
      openProfileError: "Dieses Profil konnte nicht geöffnet werden",
      active: "Aktives Profil: {name}",
      retry: "Dieses Profil konnte nicht geöffnet werden. Versuchen Sie es erneut.",
      profileTip: "Zu Profil {name} wechseln",
      dragTip: "Zum Umsortieren ziehen",
      refreshError: "Die Profilliste konnte nicht aktualisiert werden",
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
      hint: "选择要显示的个人配置。拖动栏中的按钮可调整顺序。设置仅保存在当前浏览器。隐藏按钮不会停用相应的个人配置。",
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
      chatsError: "无法加载此个人配置的聊天",
      crossProfileUnavailable: "无法打开其他个人配置的聊天",
      switching: "正在切换到个人配置 {name}",
      openChatUnavailable: "无法打开聊天",
      switchError: "无法切换个人配置",
      openChatError: "无法打开此个人配置的聊天",
      newChatUnavailable: "无法新建聊天",
      openProfileError: "无法打开此个人配置",
      active: "当前个人配置：{name}",
      retry: "无法打开此个人配置。请重试。",
      profileTip: "切换到个人配置 {name}",
      dragTip: "拖动以调整顺序",
      refreshError: "无法刷新个人配置列表",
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
      hint: "選擇要顯示的設定檔。拖曳列中的按鈕即可調整順序。設定只會保留在目前的瀏覽器。隱藏按鈕不會停用對應的設定檔。",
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
      chatsError: "無法載入此設定檔的聊天",
      crossProfileUnavailable: "無法開啟其他設定檔的聊天",
      switching: "正在切換至設定檔 {name}",
      openChatUnavailable: "無法開啟聊天",
      switchError: "無法切換設定檔",
      openChatError: "無法開啟此設定檔的聊天",
      newChatUnavailable: "無法新增聊天",
      openProfileError: "無法開啟此設定檔",
      active: "目前的設定檔：{name}",
      retry: "無法開啟此設定檔。請再試一次。",
      profileTip: "切換至設定檔 {name}",
      dragTip: "拖曳以調整順序",
      refreshError: "無法重新整理設定檔清單",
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
      hint: "Escolha quais perfis mostrar. Arraste os botões na barra para reordená-los. As configurações ficam neste navegador. Ocultar um botão não desativa o perfil.",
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
      chatsError: "Não foi possível carregar as conversas deste perfil",
      crossProfileUnavailable: "Não é possível abrir conversas de outros perfis",
      switching: "Alternando para o perfil {name}",
      openChatUnavailable: "Não é possível abrir conversas",
      switchError: "Não foi possível alternar de perfil",
      openChatError: "Não foi possível abrir a conversa deste perfil",
      newChatUnavailable: "Não é possível criar conversas",
      openProfileError: "Não foi possível abrir este perfil",
      active: "Perfil ativo: {name}",
      retry: "Não foi possível abrir este perfil. Tente novamente.",
      profileTip: "Alternar para o perfil {name}",
      dragTip: "Arraste para reordenar",
      refreshError: "Não foi possível atualizar a lista de perfis",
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
      hint: "표시할 프로필을 선택하세요. 버튼을 드래그하여 순서를 바꿀 수 있습니다. 설정은 이 브라우저에 저장됩니다. 버튼을 숨겨도 프로필은 비활성화되지 않습니다.",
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
      chatsError: "이 프로필의 채팅을 불러오지 못했습니다",
      crossProfileUnavailable: "다른 프로필의 채팅은 열 수 없습니다",
      switching: "{name} 프로필로 전환 중",
      openChatUnavailable: "채팅을 열 수 없습니다",
      switchError: "프로필을 전환하지 못했습니다",
      openChatError: "이 프로필의 채팅을 열지 못했습니다",
      newChatUnavailable: "채팅을 만들 수 없습니다",
      openProfileError: "이 프로필을 열지 못했습니다",
      active: "활성 프로필: {name}",
      retry: "이 프로필을 열지 못했습니다. 다시 시도하세요.",
      profileTip: "{name} 프로필로 전환",
      dragTip: "드래그하여 순서 변경",
      refreshError: "프로필 목록을 새로 고치지 못했습니다",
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
      hint: "Choisissez les profils à afficher. Faites glisser les boutons dans la rangée pour changer leur ordre. Ces réglages restent dans ce navigateur. Masquer un bouton ne désactive pas son profil.",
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
      chatsError: "Impossible de charger les conversations de ce profil",
      crossProfileUnavailable: "Impossible d’ouvrir les conversations des autres profils",
      switching: "Passage au profil {name}",
      openChatUnavailable: "L’ouverture de conversations n’est pas disponible",
      switchError: "Impossible de changer de profil",
      openChatError: "Impossible d’ouvrir la conversation de ce profil",
      newChatUnavailable: "La création de conversations n’est pas disponible",
      openProfileError: "Impossible d’ouvrir ce profil",
      active: "Profil actif : {name}",
      retry: "Impossible d’ouvrir ce profil. Réessayez.",
      profileTip: "Passer au profil {name}",
      dragTip: "Faire glisser pour réorganiser",
      refreshError: "Impossible d’actualiser la liste des profils",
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
      hint: "Vyberte profily, které chcete zobrazit. Pořadí změníte přetažením tlačítek na liště. Nastavení se ukládá v tomto prohlížeči. Skrytím tlačítka profil nevypnete.",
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
      chatsError: "Chaty tohoto profilu se nepodařilo načíst",
      crossProfileUnavailable: "Chaty jiných profilů nelze otevřít",
      switching: "Přepínání na profil {name}",
      openChatUnavailable: "Chaty nelze otevřít",
      switchError: "Profil se nepodařilo přepnout",
      openChatError: "Chat tohoto profilu se nepodařilo otevřít",
      newChatUnavailable: "Chaty nelze vytvářet",
      openProfileError: "Tento profil se nepodařilo otevřít",
      active: "Aktivní profil: {name}",
      retry: "Tento profil se nepodařilo otevřít. Zkuste to znovu.",
      profileTip: "Přepnout na profil {name}",
      dragTip: "Přetažením změníte pořadí",
      refreshError: "Seznam profilů se nepodařilo obnovit",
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
      hint: "Gösterilecek profilleri seçin. Sıralamayı değiştirmek için düğmeleri sürükleyin. Ayarlar bu tarayıcıda saklanır. Düğmeyi gizlemek profili devre dışı bırakmaz.",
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
      chatsError: "Bu profilin sohbetleri yüklenemedi",
      crossProfileUnavailable: "Başka profillerin sohbetleri açılamıyor",
      switching: "{name} profiline geçiliyor",
      openChatUnavailable: "Sohbetler açılamıyor",
      switchError: "Profil değiştirilemedi",
      openChatError: "Bu profilin sohbeti açılamadı",
      newChatUnavailable: "Sohbet oluşturulamıyor",
      openProfileError: "Bu profil açılamadı",
      active: "Etkin profil: {name}",
      retry: "Bu profil açılamadı. Tekrar deneyin.",
      profileTip: "{name} profiline geç",
      dragTip: "Sırayı değiştirmek için sürükleyin",
      refreshError: "Profil listesi yenilenemedi",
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
      hint: "Wybierz profile, które mają być widoczne. Przeciągnij przyciski na pasku, aby zmienić ich kolejność. Ustawienia są zapisywane w tej przeglądarce. Ukrycie przycisku nie wyłącza profilu.",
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
      chatsError: "Nie udało się wczytać rozmów tego profilu",
      crossProfileUnavailable: "Nie można otwierać rozmów z innych profili",
      switching: "Przełączanie na profil {name}",
      openChatUnavailable: "Nie można otwierać rozmów",
      switchError: "Nie udało się zmienić profilu",
      openChatError: "Nie udało się otworzyć rozmowy tego profilu",
      newChatUnavailable: "Nie można tworzyć rozmów",
      openProfileError: "Nie udało się otworzyć tego profilu",
      active: "Aktywny profil: {name}",
      retry: "Nie udało się otworzyć tego profilu. Spróbuj ponownie.",
      profileTip: "Przełącz na profil {name}",
      dragTip: "Przeciągnij, aby zmienić kolejność",
      refreshError: "Nie udało się odświeżyć listy profili",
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
      hint: "Chọn các hồ sơ muốn hiển thị. Kéo các nút trong hàng để đổi thứ tự. Cài đặt chỉ lưu trong trình duyệt này. Ẩn nút không vô hiệu hóa hồ sơ.",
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
      chatsError: "Không thể tải các cuộc trò chuyện của hồ sơ này",
      crossProfileUnavailable: "Không thể mở các cuộc trò chuyện của hồ sơ khác",
      switching: "Đang chuyển sang hồ sơ {name}",
      openChatUnavailable: "Không thể mở cuộc trò chuyện",
      switchError: "Không thể chuyển hồ sơ",
      openChatError: "Không thể mở cuộc trò chuyện của hồ sơ này",
      newChatUnavailable: "Không thể tạo cuộc trò chuyện",
      openProfileError: "Không thể mở hồ sơ này",
      active: "Hồ sơ đang dùng: {name}",
      retry: "Không thể mở hồ sơ này. Hãy thử lại.",
      profileTip: "Chuyển sang hồ sơ {name}",
      dragTip: "Kéo để đổi thứ tự",
      refreshError: "Không thể làm mới danh sách hồ sơ",
    },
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

  function text(key, name) {
    const value = COPY[languageKey()][key] ?? COPY.en[key];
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

    let language = languageKey();
    localize();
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
