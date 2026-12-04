/* Profile Buttons — Hermes WebUI extension. */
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
      profileTip: "Chuyển sang hồ sơ {name}",
      dragTip: "Kéo để đổi thứ tự",
      refreshError: "Không thể làm mới danh sách hồ sơ",
    },
  };

  const EDITOR_KEYS = ['editorHint', 'moveUp', 'moveDown', 'emptySelection', 'switchFailedFor'];
  const EDITOR_COPY = {
    en: ['Choose which profiles to show and use the arrows to reorder them. Settings stay in this browser.', 'Move up', 'Move down', 'Select at least one profile.', 'Could not open profile {name}.'],
    it: ['Scegli i profili da mostrare e usa le frecce per riordinarli. Le impostazioni restano in questo browser.', 'Sposta su', 'Sposta giù', 'Seleziona almeno un profilo.', 'Impossibile aprire il profilo {name}.'],
    ja: ['表示するプロフィールを選び、矢印で並べ替えます。設定はこのブラウザーに保存されます。', '上へ移動', '下へ移動', 'プロフィールを1つ以上選んでください。', 'プロフィール「{name}」を開けませんでした。'],
    ru: ['Выберите профили для показа и меняйте их порядок стрелками. Настройки сохраняются в этом браузере.', 'Переместить выше', 'Переместить ниже', 'Выберите хотя бы один профиль.', 'Не удалось открыть профиль {name}.'],
    es: ['Elige qué perfiles mostrar y usa las flechas para reordenarlos. Los ajustes se guardan en este navegador.', 'Subir', 'Bajar', 'Selecciona al menos un perfil.', 'No se pudo abrir el perfil {name}.'],
    de: ['Wähle die sichtbaren Profile aus und sortiere sie mit den Pfeilen. Die Einstellungen bleiben in diesem Browser.', 'Nach oben', 'Nach unten', 'Wähle mindestens ein Profil aus.', 'Profil {name} konnte nicht geöffnet werden.'],
    zh: ['选择要显示的个人配置，并使用箭头调整顺序。设置仅保存在此浏览器中。', '上移', '下移', '请至少选择一个个人配置。', '无法打开个人配置 {name}。'],
    'zh-Hant': ['選擇要顯示的設定檔，並使用箭頭調整順序。設定只儲存在此瀏覽器。', '上移', '下移', '請至少選擇一個設定檔。', '無法開啟設定檔 {name}。'],
    pt: ['Escolha quais perfis mostrar e use as setas para mudar a ordem. As configurações ficam neste navegador.', 'Mover para cima', 'Mover para baixo', 'Selecione pelo menos um perfil.', 'Não foi possível abrir o perfil {name}.'],
    ko: ['표시할 프로필을 선택하고 화살표로 순서를 바꾸세요. 설정은 이 브라우저에 저장됩니다.', '위로 이동', '아래로 이동', '프로필을 하나 이상 선택하세요.', '프로필 {name}을(를) 열 수 없습니다.'],
    fr: ['Choisissez les profils à afficher et utilisez les flèches pour les réordonner. Les réglages restent dans ce navigateur.', 'Monter', 'Descendre', 'Sélectionnez au moins un profil.', 'Impossible d’ouvrir le profil {name}.'],
    cs: ['Vyberte profily k zobrazení a seřaďte je pomocí šipek. Nastavení zůstane v tomto prohlížeči.', 'Posunout nahoru', 'Posunout dolů', 'Vyberte alespoň jeden profil.', 'Profil {name} se nepodařilo otevřít.'],
    tr: ['Gösterilecek profilleri seçin ve sıralarını oklarla değiştirin. Ayarlar bu tarayıcıda saklanır.', 'Yukarı taşı', 'Aşağı taşı', 'En az bir profil seçin.', '{name} profili açılamadı.'],
    pl: ['Wybierz profile do wyświetlenia i zmień ich kolejność strzałkami. Ustawienia pozostają w tej przeglądarce.', 'Przenieś w górę', 'Przenieś w dół', 'Wybierz co najmniej jeden profil.', 'Nie udało się otworzyć profilu {name}.'],
    vi: ['Chọn hồ sơ muốn hiển thị và dùng các mũi tên để đổi thứ tự. Cài đặt được lưu trong trình duyệt này.', 'Chuyển lên', 'Chuyển xuống', 'Chọn ít nhất một hồ sơ.', 'Không thể mở hồ sơ {name}.'],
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
    return actual === undefined ? message : `${message} ${text('active', actual)}`;
  }

  function init() {
    if (document.getElementById(ID)) return;
    const composer = document.getElementById('composerBox');
    if (!composer || !composer.parentElement) return;
    const flyout = composer.parentElement.querySelector(':scope > .composer-flyout');
    const nav = document.createElement('nav');
    nav.id = ID;
    nav.hidden = true;
    const list = document.createElement('div');
    list.className = 'hpb-list';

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
    (flyout || composer).insertAdjacentElement('beforebegin', nav);

    let data = null;
    let lastFetch = 0;
    let loading = null;
    let pending = '';
    let renderedKey = '';
    let lastActive = '';
    let editor = null;
    let drag = null;
    let suppressClick = false;
    let composerLocked = false;
    let transitionSource = '';
    const mouse = window.matchMedia('(pointer: fine) and (hover: hover)');
    const recentSessionInTab = new Map();
    const textBindings = new WeakMap();

    function renderText(node) {
      const binding = textBindings.get(node);
      if (!binding) return;
      const next = text(...binding);
      if (node.textContent !== next) node.textContent = next;
    }

    function setText(node, key, ...args) {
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
      suppressClick = true;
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

    list.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary) return;
      finishDrag();
      suppressClick = false;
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
        moveContact(event);
        updateDropMark();
        finishDrag(true);
      }
      // The compatibility click follows pointerup before the next task.
      setTimeout(() => { suppressClick = false; }, 0);
    });
    const cancelMouseDrag = event => {
      if (drag?.kind === 'mouse' && drag.pointerId === event.pointerId) finishDrag();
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
      suppressClick = false;
      const contact = event.changedTouches[0];
      trackDrag('touch', event.target, contact, contact.identifier);
      if (drag) drag.hold = setTimeout(beginDrag, 400);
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
      if (drag.started) event.preventDefault();
      moveContact(contact);
      const moved = !!drag.frame;
      if (moved) updateDropMark();
      finishDrag(moved);
    }, {passive: false});
    list.addEventListener('touchcancel', event => { if (heldTouch(event)) finishDrag(); });
    list.addEventListener('contextmenu', event => {
      if (drag?.kind === 'touch') event.preventDefault();
    });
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
      const footer = document.createElement('div');
      footer.className = 'hpb-dialog-footer';
      const additions = document.createElement('div');
      additions.className = 'hpb-dialog-add';
      const createNote = document.createElement('p');
      const rows = () => [...choices.children];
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
        setText(createNote, create.disabled ? 'newProfileUnavailable' : 'newProfileHint');
      };
      localizeCreateTitle();
      additions.append(createNote);
      action('cancel', 'cancel', footer, () => dialog.close());
      const save = action('save', 'save', footer, () => {
        const names = [...choices.querySelectorAll('input[data-profile]:checked')].map(box => box.dataset.profile);
        const fail = key => { setText(error, key); error.hidden = false; };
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
      refresh(true).then(() => {
        if (!dialog.isConnected || !dialog.open) return;
        if (!data) { setText(choices, 'profilesError'); return; }
        const selected = selection();
        textBindings.delete(choices);
        choices.replaceChildren();
        for (const profile of orderedProfiles(availableProfiles())) {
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
    const switchGeneration = () => typeof _profileSwitchGeneration === 'number' ? _profileSwitchGeneration : null;
    const nextGeneration = gen => gen === null ? null : gen + 1;
    const loadingSession = () => typeof _loadingSessionId !== 'undefined' && !!_loadingSessionId;
    const creatingSession = () => typeof _newSessionInFlight !== 'undefined' && !!_newSessionInFlight;
    const ownsSession = (session, name) => !!session && (sessionProfile(session) === name ||
      (sessionProfile(session) === 'default' && (data?.profiles || []).some(p => p?.name === name && p.is_default === true)));

    // Prevent sending the source draft under destination credentials, even if
    // rollback itself fails. Never release an inert state we didn't set.
    function syncComposerSafety() {
      const session = currentSession();
      const active = activeProfile();
      const mismatch = session?.session_id && session.session_id === transitionSource &&
        validName(active) && !ownsSession(session, active);
      if (mismatch && (pending || composerLocked) && !composer.inert) {
        composer.inert = composerLocked = true;
      } else if (!mismatch && composerLocked) {
        composer.inert = composerLocked = false;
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
      if (!ownsSession(session, name)) return;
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
      if (event.loaded) syncComposerSafety();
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
      if (busy() || name === activeProfile() || typeof switchToProfile !== 'function' ||
          loadingSession() || creatingSession()) return;
      const from = activeProfile();
      const source = currentSession();
      const sourceSid = source?.session_id;
      let expectedLoad = loadGeneration();
      let expectedSwitch = switchGeneration();
      const replaced = () => loadGeneration() !== expectedLoad || switchGeneration() !== expectedSwitch ||
        creatingSession() || loadingSession() || nativeBusy();
      const atSource = () => currentSession()?.session_id === sourceSid;
      const abandoned = () => setText(status);
      const openTarget = async target => {
        try {
          const opening = loadSession(target.session_id, {skipProfileResolve: true, skipLineageResolve: true});
          // Only adopt our own synchronous generation bump, not a later load.
          if (loadGeneration() === nextGeneration(expectedLoad)) expectedLoad = nextGeneration(expectedLoad);
          await opening;
        } catch (_) { /* Some WebUI versions return instead of throwing on HTTP errors. */ }
        if (replaced() || activeProfile() !== name || (!atSource() && currentSession()?.session_id !== target.session_id)) return null;
        return currentSession()?.session_id === target.session_id && ownsSession(currentSession(), name);
      };
      pending = name;
      transitionSource = sourceSid || '';
      setText(status, 'switching', name);
      sync();
      try {
        if (typeof closeProfileDropdown === 'function') closeProfileDropdown();
        const saved = recentSessionInTab.get(name) ?? storage?.get(sessionStorageKey(name), null);
        const hasSaved = validSessionId(saved);
        let rows;
        let target = null;
        if (!hasSaved) {
          const payload = await api('/api/sessions?all_profiles=1&sidebar_source=webui&exclude_hidden=1', sessionListOptions);
          if (replaced() || !atSource() || activeProfile() !== from) return abandoned();
          if (payload?.all_profiles !== true || !Array.isArray(payload.sessions)) {
            throw new Error(text('chatsError'));
          }
          rows = payload.sessions;
          target = chooseExistingSession(rows, name, null);
        }
        rememberCurrentSession(source);
        if (typeof loadSession !== 'function') throw new Error(text('openChatUnavailable'));
        await saveDepartingDraft(source, from);
        if (replaced() || !atSource() || activeProfile() !== from) return abandoned();
        const before = sidebarRows();
        const switching = switchForExistingChat(name);
        expectedSwitch = nextGeneration(expectedSwitch);
        const ok = await switching;
        if (replaced() || !atSource()) return abandoned();
        if (ok !== true || activeProfile() !== name) throw new Error(text('switchError'));
        syncComposerSafety();

        const forgetSaved = () => {
          recentSessionInTab.delete(name);
          const key = sessionStorageKey(name);
          if (storage?.get(key, null) === saved) storage.remove(key);
        };
        if (hasSaved) {
          rows = await sessionsAfterSwitch(name, before);
          if (replaced() || !atSource() || activeProfile() !== name) return abandoned();
          target = chooseExistingSession(rows, name, saved);
          if (target?.session_id !== saved) forgetSaved();
        }
        if (target) {
          let opened = await openTarget(target);
          if (opened === null) return abandoned();
          if (!opened && target.session_id === saved) {
            forgetSaved();
            target = chooseExistingSession(rows.filter(row => row?.session_id !== saved), name, null);
            if (target) opened = await openTarget(target);
          }
          if (opened === null) return abandoned();
          if (opened) {
            rememberCurrentSession(currentSession());
          } else if (target) {
            throw new Error(text('openChatError'));
          }
        }
        if (!target && !ownsSession(currentSession(), name)) {
          // Only a successful list may establish that no usable chat exists.
          if (typeof newSession !== 'function') throw new Error(text('newChatUnavailable'));
          const workspaceVisible = typeof _workspacePanelMode !== 'undefined' && _workspacePanelMode !== 'closed';
          await newSession(false, {awaitWorkspaceLoad: workspaceVisible, worktree: false});
          if (!atSource() && ownsSession(currentSession(), name) && loadGeneration() === nextGeneration(expectedLoad)) {
            expectedLoad = nextGeneration(expectedLoad);
          }
          if (replaced() || activeProfile() !== name) return abandoned();
          if (!ownsSession(currentSession(), name)) throw new Error(text('openProfileError'));
        }
        setText(status, 'active', activeProfile());
      } catch (_) {
        if (replaced() || !atSource()) return abandoned();
        if (activeProfile() === name) {
          // Failed load/create can leave the old session mounted with its
          // transcript cleared. Restore both the profile and that exact chat.
          try {
            const reverting = switchForExistingChat(from);
            expectedSwitch = nextGeneration(expectedSwitch);
            const restored = await reverting;
            if (replaced() || !atSource()) return abandoned();
            if (restored === true && activeProfile() === from && sourceSid) {
              const reload = loadSession(sourceSid, {force: true, skipProfileResolve: true, skipLineageResolve: true});
              expectedLoad = nextGeneration(expectedLoad);
              await reload;
            }
          } catch (_) { /* Report the actual profile, never a claimed rollback. */ }
          if (replaced() || !atSource()) return abandoned();
        }
        setText(status, 'switchFailedFor', name, activeProfile() || from);
        if (typeof showToast === 'function') showToast(status.textContent, 0, 'error');
      } finally {
        syncComposerSafety();
        pending = '';
        sync();
      }
    }

    function sync() {
      syncComposerSafety();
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

    function pruneProfileStorage(profiles) {
      const names = new Set(profiles.map(profile => profile.name));
      for (const name of recentSessionInTab.keys()) {
        if (!names.has(name)) recentSessionInTab.delete(name);
      }
      if (!storage) return;
      const prefix = sessionStorageKey('');
      const values = storage.getAll?.() || {};
      for (const key of Object.keys(values)) {
        if (key.startsWith(prefix) && !names.has(key.slice(prefix.length))) storage.remove(key);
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
          if (result.profiles.length && result.profiles.every(profile => validName(profile?.name))) {
            pruneProfileStorage(result.profiles);
          }
          sync();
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


    function align() {
      const width = composer.getBoundingClientRect().width;
      if (width > 0) nav.style.width = `${width}px`;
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
