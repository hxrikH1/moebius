/* möbius Serverless PWA UI (GitHub Pages Edition for https://komplexitaet.online).
 * 100% on-device execution & IndexedDB storage — zero backend servers or cloud databases. */
(function () {
  "use strict";

  var DB = window.MoebiusDB;
  var E = window.MoebiusEngine;
  var PDF = window.MoebiusPdfParser;
  var BILL = window.MoebiusBilling;

  var L10N = {
    en: {
      days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      daysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      tabToday: "Today", tabWeek: "Week", tabChat: "Add", tabPlan: "Plan",
      today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday",
      jumpToday: "Tap to jump to Today", cw: "CW",
      nowLeft: "Now · {d} left", upNextIn: "Up Next · in {d}",
      recWindow: "Recovery Window", freeRest: "Free for the rest of today",
      openWindow: "{s}–{e} open", noMoreToday: "No more sessions scheduled today.",
      itemsCount: "{n} items", meetAt: "Meet {t}", freeLabel: "Free",
      nothingDay: "Nothing scheduled on this day yet.",
      uploadLink: "Upload weekly PDF plan →",
      untimedHead: "Without Fixed Time", anytime: "Anytime",
      hideMuted: "Hide muted items ({n})", showMuted: "Show muted items ({n})", muted: "muted",
      todosHead: "To-dos", newTodoBtn: "+ New to-do", noTodos: "All clear — no open to-dos.",
      clubLoad: "Club ", persLoad: "Personal ", freeLoad: "Free ",
      listMode: "List", gridMode: "Grid", clubOff: "Club off", freeFrom: "free from {t}", noEntries: "No entries",
      quickAddTitle: "Quick Add", quickAddSub: "Rule-based EN · DE · IT — 100% on your device, zero AI",
      chatPlaceholder: 'e.g. "Tomorrow 10 to 11 run" / "Domani dalle 10 alle 11 corsa"',
      undo: "Undo", deleted: "Deleted.", undone: "Undone.",
      examples: [
        "When am I free tomorrow?",
        "Tomorrow 10 to 11 run",
        "Every Tuesday 19:00 yoga",
        "Domani dalle 15 alle 16 fisioterapia",
        "Morgen 10 bis 11 Uhr laufen",
        "Todo pack recovery boots"
      ],
      planTitle: "Weekly Plan", planSub: "100% local in-browser PDF parser (EN · DE · IT)",
      planHint: "Your PDF never leaves your device — parsed directly inside your browser.",
      selectPdf: "Select Weekly PDF",
      sampleHint: "Or test immediately with a sample template:",
      importedWeeks: "Imported Weeks", noPlans: "No weekly PDFs imported yet.",
      readingPdf: "Reading PDF locally in browser…",
      reviewTitle: "Review CW {cw}", checkBadge: "Check", savePlan: "Save CW {cw} to Calendar", cancel: "Cancel",
      replacesInfo: "Replaces existing CW {cw} club plan. Personal entries & muted items stay intact.",
      settingsTitle: "Settings", langLabel: "Language / Sprache / Lingua", themeLabel: "Appearance",
      dayStart: "Day Starts", dayEnd: "Day Ends", minFree: "Min Free Window (min)", defTrain: "Default Training (min)",
      enableSched: "Enable in-app reminders", notifyBlock: "Notify before each training block",
      notifyEach: "Notify before every sub-item", clubLead: "Club Lead (min)", persLead: "Personal Lead (min)",
      evePreview: "Evening tomorrow preview", eveTime: "Evening Preview Time",
      sunRemind: "Sunday PDF upload reminder", sunTime: "Sunday Reminder Time",
      saveSettings: "Save Settings", installApp: "Install App on Device", allowBrowserNotif: "Allow Browser Notifications",
      testNotif: "Trigger Test Notification", downloadIcs: "Export Calendar (.ics)",
      exportJson: "Export Device Backup (.json)", importJson: "Restore Backup (.json)",
      tierStd: "Standard", tierPro: "Pro",
      upgradePro: "Unlock Pro", proSheetTitle: "möbius Standard & Pro",
      proActiveMsg: "möbius Pro is active on this device.",
      stdDescTitle: "möbius Standard (Free)",
      stdFeat1: "Weekly PDF schedule parser (EN · DE · IT)",
      stdFeat2: "Daily blocks, free recovery windows & chat",
      stdFeat3: "Single-week load bar & single-week .ics export",
      proDescTitle: "möbius Pro",
      proFeat1: "6-Week Training-Load Trend Chart (Club + Personal hours)",
      proFeat2: "Custom Club PDF Template Profiles (keyword rules & auto-mute)",
      proFeat3: "Batch Multi-Week .ics Export with category filters & VALARM alerts",
      proTrialBadge: "7-day free trial included · localized GBP / USD / AUD pricing at checkout",
      checkoutAnnualBtn: "Start 7-Day Free Trial — Annual (2 months free)",
      checkoutMonthlyBtn: "Start 7-Day Free Trial — Monthly",
      checkoutBtn: "Upgrade to möbius Pro (Paddle)",
      restoreTxnLbl: "Already upgraded? Enter Paddle Transaction ID (txn_...)",
      restoreTxnBtn: "Activate Pro Receipt",
      loadTrendTitle: "6-Week Training-Load Trend",
      loadTrendTeaser: "Compare 6 weeks of Club & Personal training volume.",
      pdfProfileLbl: "PDF Parser Profile",
      pdfProfileDefault: "Automatic (Standard)",
      manageProfilesBtn: "Manage PDF Profiles",
      pdfProfileTeaser: "Custom Club PDF Profiles (keyword rules & auto-mute)",
      batchIcsTitle: "Batch Calendar Export (.ics)",
      icsRangeLbl: "Time Range", icsRangeWeek: "Selected Week (7 days)", icsRange4w: "4 Weeks (28 days)", icsRangeAll: "All Imported Schedule",
      icsFilterLbl: "Events Included", icsFilterAll: "All Events", icsFilterClub: "Club Only", icsFilterPers: "Personal Only",
      icsAlarmLbl: "Native Calendar Alert", icsAlarmNone: "No alert", icsAlarm15: "15 minutes before", icsAlarm30: "30 minutes before",
      newEntry: "New Personal Entry", editEntry: "Edit Entry", clubEvent: "Club Plan Event",
      titleLbl: "Title", dateLbl: "Date", startLbl: "Start", endLbl: "End", notesLbl: "Notes",
      addEntryBtn: "Add Entry", saveChangesBtn: "Save Changes", delEntryBtn: "Delete Personal Entry",
      muteClub: "Mute Club Event", unmuteClub: "Unmute Club Event",
      taskLbl: "Task", dueLbl: "Target Date (optional)", addTodoBtn: "Add To-do", saveTodoBtn: "Save To-do", delTodoBtn: "Delete To-do"
    },
    de: {
      days: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
      daysShort: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
      months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
      tabToday: "Heute", tabWeek: "Woche", tabChat: "Eintragen", tabPlan: "Plan",
      today: "Heute", tomorrow: "Morgen", yesterday: "Gestern",
      jumpToday: "Antippen für Heute", cw: "KW",
      nowLeft: "Jetzt · noch {d}", upNextIn: "Als Nächstes · in {d}",
      recWindow: "Freie Zeit", freeRest: "Für den Rest des Tages frei",
      openWindow: "{s}–{e} frei", noMoreToday: "Heute stehen keine Termine mehr an.",
      itemsCount: "{n} Termine", meetAt: "Treff {t}", freeLabel: "Frei",
      nothingDay: "An diesem Tag ist noch nichts eingetragen.",
      uploadLink: "Wochenplan als PDF öffnen →",
      untimedHead: "Ohne feste Uhrzeit", anytime: "Ganztägig",
      hideMuted: "Ausgeblendete verbergen ({n})", showMuted: "Ausgeblendete zeigen ({n})", muted: "ausgeblendet",
      todosHead: "To-dos", newTodoBtn: "+ Neues To-do", noTodos: "Alles erledigt — keine offenen To-dos.",
      clubLoad: "Verein ", persLoad: "Eigenes ", freeLoad: "Frei ",
      listMode: "Liste", gridMode: "Raster", clubOff: "Vereinsfrei", freeFrom: "frei ab {t}", noEntries: "Keine Einträge",
      quickAddTitle: "Eintragen", quickAddSub: "Feste Regeln (DE · EN · IT) — 100% lokal im Browser",
      chatPlaceholder: 'z. B. „Morgen 10 bis 11 Uhr laufen“ oder „Wann habe ich frei?“',
      undo: "Rückgängig", deleted: "Gelöscht.", undone: "Rückgängig gemacht.",
      examples: [
        "Wann habe ich morgen frei?",
        "Morgen 10 bis 11 Uhr laufen",
        "Jeden Dienstag 19:00 Yoga",
        "Laufen für 60 min am Donnerstag",
        "To-do Laufschuhe einpacken",
        "Domani dalle 15 alle 16 fisioterapia"
      ],
      planTitle: "Wochenplan", planSub: "100% lokaler PDF-Leser im Browser (DE · EN · IT)",
      planHint: "Deine PDF verlässt niemals dein Gerät — alles läuft lokal im Browser.",
      selectPdf: "Wochenplan-PDF wählen",
      sampleHint: "Oder direkt mit einer Vorlage testen:",
      importedWeeks: "Gespeicherte Wochen", noPlans: "Noch kein Wochenplan geladen.",
      readingPdf: "PDF wird lokal im Browser gelesen…",
      reviewTitle: "KW {cw} prüfen", checkBadge: "Prüfen", savePlan: "KW {cw} in Kalender übernehmen", cancel: "Abbrechen",
      replacesInfo: "Ersetzt den Plan für KW {cw}. Eigene Einträge und Ausgeblendetes bleiben erhalten.",
      settingsTitle: "Einstellungen", langLabel: "Sprache / Language / Lingua", themeLabel: "Darstellung",
      dayStart: "Tag beginnt", dayEnd: "Tag endet", minFree: "Mindest-Freizeit (min)", defTrain: "Standard Training (min)",
      enableSched: "Lokale Erinnerungen aktiv", notifyBlock: "Vor jedem Trainingsblock erinnern",
      notifyEach: "Vor jedem Einzeltermin erinnern", clubLead: "Vorlauf Verein (min)", persLead: "Vorlauf Eigenes (min)",
      evePreview: "Abendvorschau für morgen", eveTime: "Uhrzeit Abendvorschau",
      sunRemind: "Sonntags an Upload erinnern", sunTime: "Uhrzeit Sonntag",
      saveSettings: "Einstellungen speichern", installApp: "App auf Gerät installieren", allowBrowserNotif: "Browser-Mitteilungen erlauben",
      testNotif: "Test-Mitteilung anzeigen", downloadIcs: "Kalender exportieren (.ics)",
      exportJson: "Geräte-Backup speichern (.json)", importJson: "Backup wiederherstellen (.json)",
      tierStd: "Standard", tierPro: "Pro",
      upgradePro: "Pro freischalten", proSheetTitle: "möbius Standard & Pro",
      proActiveMsg: "möbius Pro ist auf diesem Gerät aktiv.",
      stdDescTitle: "möbius Standard (Kostenlos)",
      stdFeat1: "Wöchentlicher PDF-Planleser (DE · EN · IT)",
      stdFeat2: "Tagesblöcke, freie Zeiten & Regel-Chat",
      stdFeat3: "Einzelwochen-Lastbalken & 1-Wochen-.ics-Export",
      proDescTitle: "möbius Pro",
      proFeat1: "6-Wochen-Belastungsverlauf (Verein + Eigenes im Vergleich)",
      proFeat2: "Eigene PDF-Vereinsprofile (Begriffsregeln & Auto-Ausblenden)",
      proFeat3: "Mehrwochen-.ics-Export mit Filtern & Kalender-Wecker (VALARM)",
      proTrialBadge: "Inkl. 7 Tage kostenlos testen · lokale Preise an der Kasse",
      checkoutAnnualBtn: "7 Tage gratis testen — Jährlich (2 Monate gratis)",
      checkoutMonthlyBtn: "7 Tage gratis testen — Monatlich",
      checkoutBtn: "Auf möbius Pro upgraden (Paddle)",
      restoreTxnLbl: "Schon gekauft? Paddle-Transaktions-ID eingeben (txn_...)",
      restoreTxnBtn: "Pro-Beleg aktivieren",
      loadTrendTitle: "6-Wochen-Belastungsverlauf",
      loadTrendTeaser: "Vergleiche 6 Wochen Vereins- und Eigenbelastung.",
      pdfProfileLbl: "PDF-Vorlagenprofil",
      pdfProfileDefault: "Automatisch (Standard)",
      manageProfilesBtn: "PDF-Profile verwalten",
      pdfProfileTeaser: "Eigene PDF-Vereinsprofile (Begriffsregeln & Auto-Stumm)",
      batchIcsTitle: "Kalender- Sammelexport (.ics)",
      icsRangeLbl: "Zeitraum", icsRangeWeek: "Gewählte Woche (7 Tage)", icsRange4w: "4 Wochen (28 Tage)", icsRangeAll: "Gesamter Kalender",
      icsFilterLbl: "Termine", icsFilterAll: "Alle Termine", icsFilterClub: "Nur Verein", icsFilterPers: "Nur Eigenes",
      icsAlarmLbl: "Kalender-Erinnerung", icsAlarmNone: "Keine", icsAlarm15: "15 Minuten vorher", icsAlarm30: "30 Minuten vorher",
      newEntry: "Neuer eigener Eintrag", editEntry: "Eintrag ändern", clubEvent: "Vereinstermin",
      titleLbl: "Titel", dateLbl: "Datum", startLbl: "Beginn", endLbl: "Ende", notesLbl: "Notiz",
      addEntryBtn: "Eintragen", saveChangesBtn: "Speichern", delEntryBtn: "Eigenen Eintrag löschen",
      muteClub: "Vereinstermin ausblenden", unmuteClub: "Vereinstermin einblenden",
      taskLbl: "Aufgabe", dueLbl: "Datum (optional)", addTodoBtn: "To-do anlegen", saveTodoBtn: "Speichern", delTodoBtn: "To-do löschen"
    },
    it: {
      days: ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"],
      daysShort: ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"],
      months: ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"],
      tabToday: "Oggi", tabWeek: "Settimana", tabChat: "Aggiungi", tabPlan: "Piano",
      today: "Oggi", tomorrow: "Domani", yesterday: "Ieri",
      jumpToday: "Tocca per tornare a Oggi", cw: "Sett.",
      nowLeft: "Ora · {d} rimanenti", upNextIn: "Prossimo · tra {d}",
      recWindow: "Finestra di recupero", freeRest: "Libero per il resto della giornata",
      openWindow: "{s}–{e} liberi", noMoreToday: "Nessun altro impegno in programma oggi.",
      itemsCount: "{n} eventi", meetAt: "Ritrovo {t}", freeLabel: "Libero",
      nothingDay: "Nessun impegno programmato per questo giorno.",
      uploadLink: "Carica piano settimanale PDF →",
      untimedHead: "Senza orario fisso", anytime: "Tutto il giorno",
      hideMuted: "Nascondi esclusi ({n})", showMuted: "Mostra esclusi ({n})", muted: "nascosto",
      todosHead: "Promemoria", newTodoBtn: "+ Nuovo", noTodos: "Tutto fatto — nessun promemoria aperto.",
      clubLoad: "Club ", persLoad: "Personale ", freeLoad: "Libero ",
      listMode: "Lista", gridMode: "Griglia", clubOff: "Giorno libero", freeFrom: "libero dalle {t}", noEntries: "Nessun impegno",
      quickAddTitle: "Aggiungi rapido", quickAddSub: "Regole IT · EN · DE — 100% sul dispositivo, senza IA",
      chatPlaceholder: 'es. "Domani dalle 10 alle 11 corsa" o "Quando sono libero?"',
      undo: "Annulla", deleted: "Eliminato.", undone: "Operazione annullata.",
      examples: [
        "Quando sono libero domani?",
        "Domani dalle 10 alle 11 corsa",
        "Ogni martedì alle 19 yoga",
        "Corsa per 60 minuti giovedì",
        "Promemoria preparare borsa",
        "Tomorrow 10 to 11 run"
      ],
      planTitle: "Piano Settimanale", planSub: "Lettore PDF 100% locale nel browser (IT · EN · DE)",
      planHint: "Il tuo PDF non lascia mai il dispositivo — elaborato interamente nel browser.",
      selectPdf: "Seleziona PDF Settimanale",
      sampleHint: "Oppure prova subito con un modello di esempio:",
      importedWeeks: "Settimane Salvate", noPlans: "Nessun piano PDF caricato.",
      readingPdf: "Lettura locale del PDF nel browser…",
      reviewTitle: "Verifica Sett. {cw}", checkBadge: "Controlla", savePlan: "Salva Sett. {cw} in Calendario", cancel: "Annulla",
      replacesInfo: "Sostituisce il piano della Sett. {cw}. Impegni personali e nascosti restano intatti.",
      settingsTitle: "Impostazioni", langLabel: "Lingua / Language / Sprache", themeLabel: "Aspetto",
      dayStart: "Inizio giornata", dayEnd: "Fine giornata", minFree: "Finestra libera min (min)", defTrain: "Durata allenamento (min)",
      enableSched: "Attiva notifiche locali", notifyBlock: "Avvisa prima di ogni blocco",
      notifyEach: "Avvisa prima di ogni singolo evento", clubLead: "Preavviso Club (min)", persLead: "Preavviso Personale (min)",
      evePreview: "Anteprima serale per domani", eveTime: "Orario anteprima serale",
      sunRemind: "Promemoria domenicale PDF", sunTime: "Orario domenica",
      saveSettings: "Salva Impostazioni", installApp: "Installa App sul Dispositivo", allowBrowserNotif: "Consenti notifiche del browser",
      testNotif: "Mostra notifica di prova", downloadIcs: "Esporta Calendario (.ics)",
      exportJson: "Esporta Backup Dispositivo (.json)", importJson: "Ripristina Backup (.json)",
      tierStd: "Standard", tierPro: "Pro",
      upgradePro: "Sblocca Pro", proSheetTitle: "möbius Standard & Pro",
      proActiveMsg: "möbius Pro è attivo su questo dispositivo.",
      stdDescTitle: "möbius Standard (Gratuito)",
      stdFeat1: "Lettore piani PDF settimanali (IT · EN · DE)",
      stdFeat2: "Blocchi giornalieri, finestre di recupero e chat",
      stdFeat3: "Carico singola settimana ed export .ics settimanale",
      proDescTitle: "möbius Pro",
      proFeat1: "Grafico Carico su 6 Settimane (ore Club + Personali)",
      proFeat2: "Profili PDF Club Personalizzati (regole parole chiave e auto-mute)",
      proFeat3: "Export .ics Multi-Settimana con filtri e avvisi nativi (VALARM)",
      proTrialBadge: "7 giorni di prova gratuita inclusi · valuta locale al checkout",
      checkoutAnnualBtn: "Prova 7 Giorni Gratis — Annuale (2 mesi gratis)",
      checkoutMonthlyBtn: "Prova 7 Giorni Gratis — Mensile",
      checkoutBtn: "Passa a möbius Pro (Paddle)",
      restoreTxnLbl: "Già acquistato? Inserisci ID Transazione Paddle (txn_...)",
      restoreTxnBtn: "Attiva ricevuta Pro",
      loadTrendTitle: "Andamento Carico 6 Settimane",
      loadTrendTeaser: "Confronta 6 settimane di volume Club e Personale.",
      pdfProfileLbl: "Profilo Lettura PDF",
      pdfProfileDefault: "Automatico (Standard)",
      manageProfilesBtn: "Gestisci Profili PDF",
      pdfProfileTeaser: "Profili PDF Club Personalizzati (regole & auto-mute)",
      batchIcsTitle: "Esportazione Calendario Avanzata (.ics)",
      icsRangeLbl: "Periodo", icsRangeWeek: "Settimana selezionata (7 giorni)", icsRange4w: "4 Settimane (28 giorni)", icsRangeAll: "Tutto il calendario",
      icsFilterLbl: "Eventi inclusi", icsFilterAll: "Tutti gli eventi", icsFilterClub: "Solo Club", icsFilterPers: "Solo Personali",
      icsAlarmLbl: "Avviso nativo calendario", icsAlarmNone: "Nessuno", icsAlarm15: "15 minuti prima", icsAlarm30: "30 minuti prima",
      newEntry: "Nuovo impegno personale", editEntry: "Modifica impegno", clubEvent: "Impegno del Club",
      titleLbl: "Titolo", dateLbl: "Data", startLbl: "Inizio", endLbl: "Fine", notesLbl: "Note",
      addEntryBtn: "Aggiungi", saveChangesBtn: "Salva modifiche", delEntryBtn: "Elimina impegno personale",
      muteClub: "Nascondi evento club", unmuteClub: "Ripristina evento club",
      taskLbl: "Attività", dueLbl: "Data (opzionale)", addTodoBtn: "Aggiungi promemoria", saveTodoBtn: "Salva", delTodoBtn: "Elimina promemoria"
    }
  };

  var ICONS = {
    today: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.5 3v4M8 14.5h4"/>',
    week: '<path d="M4 6.5h9M4 12h16M4 17.5h6M17 6.5h3M14 17.5h6" stroke-width="2.2"/>',
    chat: '<path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 5z"/>',
    plan: '<path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M4.5 15v3.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V15"/>',
    gear: '<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.5"/><circle cx="8" cy="16" r="2.5"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    down: '<path d="M6.5 9.5 12 15l5.5-5.5"/>',
    left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    send: '<path d="M12 18.5v-13M6.5 11 12 5.5 17.5 11"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 10.8v5M13.7 10.8v5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.5h17M8 3v3.5M16 3v3.5M12 13v5M9.5 15.5 12 18l2.5-2.5"/>'
  };

  var S = {
    tab: "today",
    day: null,
    weekMonday: null,
    weekMode: "list",
    data: null,
    chatLog: [],
    showHidden: false,
    openCards: {},
    draftPlan: null,
    openReviewDays: {},
    installPrompt: null
  };

  // Anonymous cookie-free Umami event helper (never transmits user schedule or PDF content)
  function trackUmamiEvent(name, props) {
    var send = function () {
      try {
        if (window.umami && typeof window.umami.track === "function") {
          window.umami.track(name, props || undefined);
          return true;
        }
      } catch (e) { /* ignore offline / adblock */ }
      return false;
    };
    if (!send()) {
      setTimeout(send, 1800);
    }
  }

  function recordPwaInstallOnce(method) {
    try {
      if (localStorage.getItem("moebius-install-tracked") === "1") return;
      localStorage.setItem("moebius-install-tracked", "1");
    } catch (e) { /* ignore storage restrictions */ }
    trackUmamiEvent("pwa-installed", { method: method });
  }

  function isStandaloneMode() {
    return (
      (window.navigator && window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches)
    );
  }

  function setupPwaInstallTracking() {
    window.addEventListener("beforeinstallprompt", function (ev) {
      ev.preventDefault();
      S.installPrompt = ev;
      if (S.data) render();
    });

    window.addEventListener("appinstalled", function () {
      S.installPrompt = null;
      recordPwaInstallOnce("appinstalled");
      if (S.data) render();
    });

    if (isStandaloneMode()) {
      // Catches iOS Safari "Add to Home Screen" installs on first standalone launch
      recordPwaInstallOnce("standalone-first-open");
      try {
        if (!sessionStorage.getItem("moebius-standalone-session")) {
          sessionStorage.setItem("moebius-standalone-session", "1");
          trackUmamiEvent("pwa-standalone-open");
        }
      } catch (e) { /* ignore */ }
    }
  }

  function promptInstallApp() {
    if (!S.installPrompt) return;
    var p = S.installPrompt;
    S.installPrompt = null;
    p.prompt();
    if (p.userChoice) {
      p.userChoice.then(function (choice) {
        if (choice && choice.outcome === "accepted") {
          recordPwaInstallOnce("install-button");
        }
        render();
      });
    }
  }

  var viewEl = document.getElementById("view");
  var tabbarEl = document.getElementById("tabbar");
  var sheetLayer = document.getElementById("sheet-layer");
  var toastEl = document.getElementById("toast");

  function curLang() {
    var l = (S.data && S.data.settings && S.data.settings.language) || localStorage.getItem("moebius-lang") || "en";
    return L10N[l] ? l : "en";
  }

  function dict() { return L10N[curLang()]; }

  function t(key, vars) {
    var str = dict()[key] || L10N.en[key] || key;
    if (vars) {
      for (var k in vars) str = str.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
    }
    return str;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) {
      var val = attrs[k];
      if (val === null || val === undefined || val === false) continue;
      if (k === "onclick") node.addEventListener("click", val);
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), val);
      else if (k === "cls") node.className = val;
      else if (k === "style") {
        for (var prop in val) node.style.setProperty(prop, val[prop]);
      } else if (k === "value") node.value = val;
      else if (k === "checked" || k === "disabled" || k === "hidden" || k === "selected") node[k] = !!val;
      else node.setAttribute(k, val === true ? "" : String(val));
    }
    for (var i = 2; i < arguments.length; i++) appendSafe(node, arguments[i]);
    return node;
  }

  function appendSafe(parent, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (c) { appendSafe(parent, c); });
    else if (typeof child === "object" && child.nodeType) parent.appendChild(child);
    else parent.appendChild(document.createTextNode(String(child)));
  }

  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon");
    svg.innerHTML = ICONS[name] || "";
    return svg;
  }

  function todayIso() { return E.toIso(new Date()); }
  function nowMinutes() {
    var j = new Date();
    return j.getHours() * 60 + j.getMinutes();
  }
  function fmtLongDate(iso) {
    var d = E.parseIso(iso);
    var tr = dict();
    return tr.days[E.weekdayIndex(iso)] + ", " + d.getDate() + " " + tr.months[d.getMonth()];
  }
  function relativeDayTitle(iso) {
    var diff = Math.round((E.parseIso(iso) - E.parseIso(todayIso())) / 86400000);
    if (diff === 0) return t("today");
    if (diff === 1) return t("tomorrow");
    if (diff === -1) return t("yesterday");
    return dict().days[E.weekdayIndex(iso)];
  }

  function applyThemeAndLang(themePref, langPref) {
    var th = themePref || (S.data && S.data.settings && S.data.settings.theme) || localStorage.getItem("moebius-theme") || "light";
    var lg = langPref || curLang();
    document.documentElement.setAttribute("data-theme", th);
    document.documentElement.setAttribute("lang", lg);
    localStorage.setItem("moebius-theme", th);
    localStorage.setItem("moebius-lang", lg);
    var meta = document.getElementById("meta-theme-color");
    if (meta) {
      var dark = th === "dark" || (th === "auto" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      meta.setAttribute("content", dark ? "#0e121a" : "#f3f5f8");
    }
  }

  function showToast(message) {
    toastEl.textContent = "";
    toastEl.className = sheetLayer.hidden ? "" : "above-sheet";
    toastEl.appendChild(el("div", { cls: "toast-box" }, el("span", null, message)));
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { toastEl.textContent = ""; }, 3500);
  }

  function triggerDownload(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function isPro() {
    return DB.isPro();
  }

  function downloadIcsFile() {
    if (isPro()) {
      openBatchIcsSheet();
      return;
    }
    // Standard tier: exports only the active 7-day week without filters or VALARM
    var mon = S.weekMonday || E.mondayOf(todayIso());
    var sun = E.addDays(mon, 6);
    var events = DB.listEvents(mon, sun);
    var ics = E.exportIcs(events, "möbius CW " + E.isoWeekAndYear(mon).week);
    triggerDownload("moebius-week-" + mon + ".ics", ics, "text/calendar;charset=utf-8");
  }

  // Build full state locally from IndexedDB using MoebiusEngine
  function refreshState() {
    var today = todayIso();
    var nowM = nowMinutes();
    var settings = DB.getSettings();
    var events = DB.listEvents(E.addDays(today, -35));
    var monday = E.mondayOf(today);

    var daySet = {};
    events.forEach(function (ev) { daySet[ev.date] = true; });
    for (var i = -14; i < 35; i++) daySet[E.addDays(monday, i)] = true;

    var blocks = {};
    var free = {};
    Object.keys(daySet).sort().forEach(function (dIso) {
      blocks[dIso] = E.buildCards(events, dIso, settings.min_free_minutes);
      free[dIso] = dIso < today
        ? []
        : E.freeWindows(
            events, dIso, settings.day_start, settings.day_end,
            settings.min_free_minutes, dIso === today ? nowM : null
          );
    });

    var weekStats = {};
    for (var w = -3; w < 6; w++) {
      var wkMon = E.addDays(monday, 7 * w);
      weekStats[wkMon] = E.weekSummary(events, wkMon, settings.day_start, settings.day_end, settings.min_free_minutes);
    }

    S.data = {
      tier: DB.isPro() ? "pro" : "standard",
      entitlement: DB.getEntitlement(),
      events: events,
      blocks: blocks,
      free: free,
      week_stats: weekStats,
      todos: DB.listTodos(),
      plans: DB.listPlans(),
      settings: settings
    };
    if (!S.day) S.day = today;
    if (!S.weekMonday) S.weekMonday = monday;
    applyThemeAndLang(settings.theme, settings.language);
    render();
  }

  function closeSheet() {
    sheetLayer.hidden = true;
    sheetLayer.textContent = "";
  }

  function openSheet(title, contentNodes) {
    sheetLayer.textContent = "";
    sheetLayer.appendChild(
      el(
        "div",
        { cls: "sheet", role: "dialog", "aria-modal": "true" },
        el(
          "div",
          { cls: "sheet-head" },
          el("h2", { cls: "sheet-title" }, title),
          el("button", { type: "button", cls: "icon-btn", "aria-label": "Close", onclick: closeSheet }, icon("close"))
        ),
        contentNodes
      )
    );
    sheetLayer.hidden = false;
  }

  sheetLayer.addEventListener("click", function (ev) {
    if (ev.target === sheetLayer) closeSheet();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !sheetLayer.hidden) closeSheet();
  });

  function cycleLanguage() {
    var order = ["en", "de", "it"];
    var next = order[(order.indexOf(curLang()) + 1) % order.length];
    var s = Object.assign({}, DB.getSettings(), { language: next });
    DB.saveSettings(s).then(refreshState);
  }

  function quickThemeToggle() {
    var current = document.documentElement.getAttribute("data-theme") || "light";
    var next = current === "dark" ? "light" : "dark";
    var s = Object.assign({}, DB.getSettings(), { theme: next });
    DB.saveSettings(s).then(refreshState);
  }

  function renderTopBar(title, subtitle, extraActions) {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    var langBtn = el(
      "button",
      {
        type: "button",
        cls: "icon-btn",
        title: "EN / DE / IT",
        style: { "font-size": "12px", "font-weight": "700" },
        onclick: cycleLanguage
      },
      curLang().toUpperCase()
    );
    var actions = [
      langBtn,
      el("button", { type: "button", cls: "icon-btn", onclick: quickThemeToggle }, icon(isDark ? "sun" : "moon")),
      el("button", { type: "button", cls: "icon-btn", onclick: openSettingsSheet }, icon("gear"))
    ];
    if (extraActions) actions = extraActions.concat(actions);
    return el(
      "header",
      { cls: "topbar" },
      el(
        "div",
        null,
        el(
          "div",
          { cls: "brand-pill" },
          el("span", { cls: "brand-mark" }, "∞"),
          "möbius",
          el(
            "button",
            {
              type: "button",
              cls: "tier-badge" + (isPro() ? " is-pro" : ""),
              onclick: openProSheet
            },
            isPro() ? t("tierPro") : t("tierStd")
          )
        ),
        el("h1", { cls: "page-title" }, title),
        subtitle ? el("p", { cls: "page-sub" }, subtitle) : null
      ),
      el("div", { cls: "icon-actions" }, actions)
    );
  }

  function renderTabbar() {
    tabbarEl.textContent = "";
    var tabs = [
      { id: "today", label: t("tabToday"), icon: "today" },
      { id: "week", label: t("tabWeek"), icon: "week" },
      { id: "chat", label: t("tabChat"), icon: "chat" },
      { id: "plan", label: t("tabPlan"), icon: "plan" }
    ];
    tabbarEl.appendChild(
      el(
        "div",
        { cls: "tabbar-inner" },
        tabs.map(function (tb) {
          return el(
            "button",
            {
              type: "button",
              cls: "tab-btn" + (S.tab === tb.id ? " active" : ""),
              onclick: function () { S.tab = tb.id; render(); window.scrollTo(0, 0); }
            },
            icon(tb.icon),
            el("span", null, tb.label)
          );
        })
      )
    );
  }

  // ------------------------------------------------------------------
  // Today View
  // ------------------------------------------------------------------
  function buildHeroCard(dayIso, cards, freeSlots) {
    if (dayIso !== todayIso()) return null;
    var nowM = nowMinutes();
    var active = null, next = null;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.start_min <= nowM && nowM < c.end_min) { active = c; break; }
      if (c.start_min > nowM && !next) next = c;
    }
    if (active) {
      return el(
        "section",
        { cls: "hero-card cat-" + active.category },
        el("div", { cls: "hero-eyebrow" }, t("nowLeft", { d: E.formatDuration(active.end_min - nowM) })),
        el("h2", { cls: "hero-title" }, active.display_title),
        el("div", { cls: "hero-meta" }, active.start + "–" + active.end + (active.venue ? " · " + active.venue : ""))
      );
    }
    if (next) {
      return el(
        "section",
        { cls: "hero-card cat-" + next.category },
        el("div", { cls: "hero-eyebrow" }, t("upNextIn", { d: E.formatDuration(next.start_min - nowM) })),
        el("h2", { cls: "hero-title" }, next.display_title),
        el("div", { cls: "hero-meta" }, next.start + "–" + next.end + (next.venue ? " · " + next.venue : ""))
      );
    }
    var fw = (freeSlots || [])[0];
    return el(
      "section",
      { cls: "hero-card cat-free" },
      el("div", { cls: "hero-eyebrow" }, t("recWindow")),
      el("h2", { cls: "hero-title" }, t("freeRest")),
      el("div", { cls: "hero-meta" }, fw ? t("openWindow", { s: fw.start, e: fw.end }) : t("noMoreToday"))
    );
  }

  function renderBlockCard(card) {
    var isOpen = !!S.openCards[card.id];
    var badges = [];
    if (card.venue) badges.push(el("span", { cls: "badge " + (card.category === "match" ? "red" : "blue") }, card.venue));
    if (card.count > 1) badges.push(el("span", { cls: "badge" }, t("itemsCount", { n: card.count })));

    return el(
      "div",
      { cls: "block-card cat-" + card.category + (isOpen ? " open" : "") },
      el(
        "button",
        {
          type: "button",
          cls: "block-header",
          onclick: function () {
            if (card.count === 1) openEventSheet(card.items[0]);
            else { S.openCards[card.id] = !isOpen; render(); }
          }
        },
        el(
          "div",
          { cls: "block-main" },
          el("div", { cls: "block-time" }, card.start + "–" + card.end, badges),
          el("div", { cls: "block-title" }, card.display_title)
        ),
        card.count > 1 ? el("span", { cls: "chevron" }, icon("down")) : null
      ),
      isOpen
        ? el(
            "div",
            { cls: "block-items" },
            card.items.map(function (ev) {
              var notesParts = [];
              if (ev.meet && ev.meet !== ev.start) notesParts.push(t("meetAt", { t: ev.meet }));
              if (ev.notes) notesParts.push(ev.notes);
              return el(
                "button",
                { type: "button", cls: "sub-event", onclick: function () { openEventSheet(ev); } },
                el("span", { cls: "sub-time" }, (ev.start || "") + (ev.end ? "–" + ev.end : "")),
                el(
                  "div",
                  { cls: "sub-body" },
                  el("div", { cls: "sub-title" }, ev.title),
                  notesParts.length ? el("div", { cls: "sub-note" }, notesParts.join(" · ")) : null
                )
              );
            })
          )
        : null
    );
  }

  function renderFreeSlot(dayIso, fw) {
    return el(
      "button",
      {
        type: "button",
        cls: "free-slot",
        onclick: function () {
          var endSuggest = E.toHhmm(Math.min(E.toMinutes(fw.end), E.toMinutes(fw.start) + 60));
          openEventSheet({ isNew: true, date: dayIso, start: fw.start, end: endSuggest, title: "", notes: "" });
        }
      },
      el(
        "div",
        { cls: "free-main" },
        el("span", { cls: "free-time" }, t("freeLabel") + " · " + fw.start + "–" + fw.end),
        fw.note ? el("span", { cls: "free-note" }, fw.note) : null
      ),
      el("span", { cls: "free-dur" }, "+ " + E.formatDuration(fw.minutes))
    );
  }

  function renderTodayView() {
    var dayIso = S.day || todayIso();
    var cards = (S.data.blocks && S.data.blocks[dayIso]) || [];
    var freeSlots = (S.data.free && S.data.free[dayIso]) || [];
    var dayEvents = S.data.events.filter(function (e) { return e.date === dayIso; });
    var untimed = dayEvents.filter(function (e) { return !e.start && !e.hidden; });
    var hiddenEvents = dayEvents.filter(function (e) { return e.hidden; });

    var addBtn = el(
      "button",
      {
        type: "button",
        cls: "icon-btn primary",
        onclick: function () {
          openEventSheet({ isNew: true, date: dayIso, start: "15:00", end: "16:00", title: "", notes: "" });
        }
      },
      icon("plus")
    );

    var nodes = [
      renderTopBar(relativeDayTitle(dayIso), fmtLongDate(dayIso), [addBtn]),
      el(
        "div",
        { cls: "stepper" },
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.day = E.addDays(dayIso, -1); render(); } }, icon("left")),
        el(
          "button",
          { type: "button", cls: "stepper-center", onclick: function () { S.day = todayIso(); render(); } },
          el("span", { cls: "stepper-label" }, fmtLongDate(dayIso)),
          dayIso !== todayIso()
            ? el("span", { cls: "stepper-sub" }, t("jumpToday"))
            : el("span", { cls: "stepper-sub" }, t("cw") + " " + E.isoWeekAndYear(dayIso).week)
        ),
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.day = E.addDays(dayIso, 1); render(); } }, icon("right"))
      )
    ];

    var hero = buildHeroCard(dayIso, cards, freeSlots);
    if (S.installPrompt) {
      nodes.push(
        el(
          "div",
          { cls: "banner info" },
          el("span", null, "möbius PWA"),
          el("button", { type: "button", cls: "action-pill", onclick: promptInstallApp }, t("installApp"))
        )
      );
    }
    if (hero) nodes.push(hero);

    var combined = [];
    cards.forEach(function (c) { combined.push({ sort: c.start_min, node: renderBlockCard(c) }); });
    freeSlots.forEach(function (fw) { combined.push({ sort: E.toMinutes(fw.start) + 0.1, node: renderFreeSlot(dayIso, fw) }); });
    combined.sort(function (a, b) { return a.sort - b.sort; });

    if (combined.length) {
      nodes.push(el("div", { cls: "timeline" }, combined.map(function (x) { return x.node; })));
    } else {
      nodes.push(
        el(
          "div",
          { cls: "empty-state" },
          t("nothingDay"),
          el("div", { style: { "margin-top": "10px" } },
            el("button", { type: "button", cls: "text-btn", onclick: function () { S.tab = "plan"; render(); } }, t("uploadLink"))
          )
        )
      );
    }

    if (untimed.length) {
      nodes.push(el("div", { cls: "section-head" }, el("h3", { cls: "section-title" }, t("untimedHead"))));
      nodes.push(
        el(
          "div",
          { cls: "timeline" },
          untimed.map(function (ev) {
            return el(
              "div",
              { cls: "block-card cat-" + ev.category },
              el(
                "button",
                { type: "button", cls: "block-header", onclick: function () { openEventSheet(ev); } },
                el(
                  "div",
                  { cls: "block-main" },
                  el("div", { cls: "block-time" }, ev.half_day ? ev.half_day : t("anytime")),
                  el("div", { cls: "block-title" }, ev.title)
                )
              )
            );
          })
        )
      );
    }

    if (hiddenEvents.length) {
      nodes.push(
        el(
          "div",
          { style: { "margin-top": "12px", "text-align": "center" } },
          el(
            "button",
            { type: "button", cls: "text-btn", onclick: function () { S.showHidden = !S.showHidden; render(); } },
            S.showHidden ? t("hideMuted", { n: hiddenEvents.length }) : t("showMuted", { n: hiddenEvents.length })
          )
        )
      );
      if (S.showHidden) {
        nodes.push(
          el(
            "div",
            { cls: "timeline", style: { opacity: "0.65", "margin-top": "6px" } },
            hiddenEvents.map(function (ev) {
              return el(
                "div",
                { cls: "block-card" },
                el(
                  "button",
                  { type: "button", cls: "block-header", onclick: function () { openEventSheet(ev); } },
                  el(
                    "div",
                    { cls: "block-main" },
                    el("div", { cls: "block-time" }, (ev.start || "—") + " · " + t("muted")),
                    el("div", { cls: "block-title" }, ev.title)
                  )
                )
              );
            })
          )
        );
      }
    }

    var todos = S.data.todos || [];
    nodes.push(
      el(
        "div",
        { cls: "section-head" },
        el("h3", { cls: "section-title" }, t("todosHead")),
        el("button", { type: "button", cls: "text-btn", onclick: function () { openTodoSheet({ isNew: true, text: "", date: dayIso }); } }, t("newTodoBtn"))
      )
    );

    if (!todos.length) {
      nodes.push(el("div", { cls: "empty-state" }, t("noTodos")));
    } else {
      nodes.push(
        el(
          "div",
          { cls: "todo-list" },
          todos.map(function (td) {
            return el(
              "div",
              { cls: "todo-item" + (td.done ? " done" : "") },
              el(
                "button",
                {
                  type: "button",
                  cls: "todo-check",
                  onclick: function () { DB.updateTodo(td.id, { done: !td.done }).then(refreshState); }
                },
                icon("check")
              ),
              el("button", { type: "button", cls: "todo-text-btn", onclick: function () { openTodoSheet(td); } }, td.text),
              td.date ? el("span", { cls: "todo-due" }, relativeDayTitle(td.date)) : null
            );
          })
        )
      );
    }

    viewEl.textContent = "";
    appendSafe(viewEl, nodes);
  }

  // ------------------------------------------------------------------
  // Week View
  // ------------------------------------------------------------------
  function renderWeeklyLoadCard(stats) {
    if (!stats) return null;
    var total = Math.max(1, stats.club_minutes + stats.personal_minutes + stats.free_minutes);
    var clubPct = Math.round((stats.club_minutes / total) * 100);
    var persPct = Math.round((stats.personal_minutes / total) * 100);
    var freePct = Math.max(0, 100 - clubPct - persPct);

    return el(
      "section",
      { cls: "load-card" },
      el(
        "div",
        { cls: "load-bar" },
        clubPct > 0 ? el("div", { cls: "load-seg club", style: { width: clubPct + "%" } }) : null,
        persPct > 0 ? el("div", { cls: "load-seg personal", style: { width: persPct + "%" } }) : null,
        freePct > 0 ? el("div", { cls: "load-seg free", style: { width: freePct + "%" } }) : null
      ),
      el(
        "div",
        { cls: "load-stats" },
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot club" }), t("clubLoad"), el("strong", null, E.formatDuration(stats.club_minutes))),
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot personal" }), t("persLoad"), el("strong", null, E.formatDuration(stats.personal_minutes))),
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot free" }), t("freeLoad"), el("strong", null, E.formatDuration(stats.free_minutes)))
      )
    );
  }

  function renderWeekGrid(mondayIso) {
    var tr = dict();
    var startHour = Math.min(8, Math.floor(E.toMinutes(S.data.settings.day_start) / 60));
    var endHour = Math.max(21, Math.ceil(E.toMinutes(S.data.settings.day_end) / 60));
    var spanMin = (endHour - startHour) * 60;

    var headCells = [el("div", null)];
    var cols = [];
    var hourCol = el("div", { cls: "grid-hours" });
    for (var h = startHour; h <= endHour; h += 2) {
      var topPct = (((h - startHour) * 60) / spanMin) * 100;
      hourCol.appendChild(el("div", { cls: "grid-hour-lbl", style: { top: topPct + "%" } }, (h < 10 ? "0" : "") + h));
    }
    cols.push(hourCol);

    for (var i = 0; i < 7; i++) {
      (function (idx) {
        var dIso = E.addDays(mondayIso, idx);
        var dObj = E.parseIso(dIso);
        var isToday = dIso === todayIso();
        headCells.push(
          el(
            "button",
            {
              type: "button",
              cls: "grid-day-btn" + (isToday ? " is-today" : ""),
              onclick: function () { S.day = dIso; S.tab = "today"; render(); }
            },
            tr.daysShort[idx] + " " + dObj.getDate()
          )
        );

        var col = el("div", { cls: "grid-col" });
        for (var hh = startHour; hh <= endHour; hh += 2) {
          col.appendChild(el("div", { cls: "grid-line", style: { top: ((((hh - startHour) * 60) / spanMin) * 100) + "%" } }));
        }

        var cards = (S.data.blocks && S.data.blocks[dIso]) || [];
        cards.forEach(function (card) {
          var sM = Math.max(startHour * 60, card.start_min);
          var eM = Math.min(endHour * 60, card.end_min);
          if (eM <= sM) return;
          var top = ((sM - startHour * 60) / spanMin) * 100;
          var height = Math.max(3.5, ((eM - sM) / spanMin) * 100);
          col.appendChild(
            el(
              "button",
              {
                type: "button",
                cls: "grid-block cat-" + card.category,
                style: { top: top + "%", height: height + "%" },
                onclick: function () { S.day = dIso; S.tab = "today"; render(); }
              },
              card.display_title
            )
          );
        });

        if (isToday) {
          var nM = nowMinutes();
          if (nM >= startHour * 60 && nM <= endHour * 60) {
            col.appendChild(el("div", { cls: "grid-now", style: { top: (((nM - startHour * 60) / spanMin) * 100) + "%" } }));
          }
        }
        cols.push(col);
      })(i);
    }

    return el("div", { cls: "grid-wrap" }, el("div", { cls: "grid-head" }, headCells), el("div", { cls: "grid-body" }, cols));
  }

  function renderMultiWeekLoadSection(centerMon) {
    if (!isPro()) {
      return el(
        "div",
        { cls: "pro-lock-bar" },
        el(
          "div",
          { cls: "pro-lock-text" },
          el("strong", null, t("loadTrendTitle")),
          t("loadTrendTeaser")
        ),
        el("button", { type: "button", cls: "action-pill", onclick: openProSheet }, t("upgradePro"))
      );
    }

    var cfg = S.data.settings;
    var weeks = [];
    var maxLoad = 180;
    for (var w = -2; w <= 3; w++) {
      var wkMon = E.addDays(centerMon, 7 * w);
      var wkStats = (S.data.week_stats && S.data.week_stats[wkMon]) ||
        E.weekSummary(DB.listEvents(wkMon, E.addDays(wkMon, 6)), wkMon, cfg.day_start, cfg.day_end, cfg.min_free_minutes);
      var tot = (wkStats.club_minutes || 0) + (wkStats.personal_minutes || 0);
      if (tot > maxLoad) maxLoad = tot;
      weeks.push({ mon: wkMon, cw: E.isoWeekAndYear(wkMon).week, stats: wkStats, total: tot });
    }

    return el(
      "section",
      { cls: "pro-chart-card" },
      el(
        "div",
        { cls: "pro-chart-head" },
        el("span", null, t("loadTrendTitle")),
        el("span", { cls: "tier-badge is-pro" }, t("tierPro"))
      ),
      el(
        "div",
        { cls: "pro-bars" },
        weeks.map(function (wk) {
          var maxPx = 66;
          var clubPx = Math.round(((wk.stats.club_minutes || 0) / maxLoad) * maxPx);
          var persPx = Math.round(((wk.stats.personal_minutes || 0) / maxLoad) * maxPx);
          var hrs = Math.round((wk.total / 60) * 10) / 10;
          return el(
            "button",
            {
              type: "button",
              cls: "pro-bar-col" + (wk.mon === centerMon ? " active" : ""),
              onclick: function () { S.weekMonday = wk.mon; render(); }
            },
            el("span", { cls: "pro-bar-val" }, hrs + "h"),
            el(
              "div",
              { cls: "pro-bar-stack", style: { height: Math.max(4, clubPx + persPx) + "px" } },
              clubPx > 0 ? el("div", { cls: "pro-bar-seg club", style: { height: clubPx + "px" } }) : null,
              persPx > 0 ? el("div", { cls: "pro-bar-seg personal", style: { height: persPx + "px" } }) : null
            ),
            el("span", { cls: "pro-bar-lbl" }, t("cw") + " " + wk.cw)
          );
        })
      )
    );
  }

  function renderWeekView() {
    var tr = dict();
    var mon = S.weekMonday || E.mondayOf(todayIso());
    var sun = E.addDays(mon, 6);
    var cw = E.isoWeekAndYear(mon).week;
    var stats = (S.data.week_stats && S.data.week_stats[mon]) || E.weekSummary(S.data.events, mon, S.data.settings.day_start, S.data.settings.day_end, S.data.settings.min_free_minutes);

    var icsBtn = el("button", { type: "button", cls: "icon-btn", title: t("downloadIcs"), onclick: downloadIcsFile }, icon("cal"));
    var toggle = el(
      "div",
      { cls: "segmented" },
      el("button", { type: "button", cls: "seg-btn" + (S.weekMode === "list" ? " active" : ""), onclick: function () { S.weekMode = "list"; render(); } }, t("listMode")),
      el("button", { type: "button", cls: "seg-btn" + (S.weekMode === "grid" ? " active" : ""), onclick: function () { S.weekMode = "grid"; render(); } }, t("gridMode"))
    );

    var d1 = E.parseIso(mon), d2 = E.parseIso(sun);
    var rangeLabel = d1.getDate() + " " + tr.months[d1.getMonth()].slice(0, 3) + " – " + d2.getDate() + " " + tr.months[d2.getMonth()].slice(0, 3);

    var nodes = [
      renderTopBar(t("cw") + " " + cw, rangeLabel, [icsBtn]),
      el(
        "div",
        { cls: "stepper" },
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.weekMonday = E.addDays(mon, -7); render(); } }, icon("left")),
        el("div", { cls: "stepper-center" }, toggle),
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.weekMonday = E.addDays(mon, 7); render(); } }, icon("right"))
      )
    ];

    var loadCard = renderWeeklyLoadCard(stats);
    if (loadCard) nodes.push(loadCard);
    nodes.push(renderMultiWeekLoadSection(mon));

    if (S.weekMode === "grid") {
      nodes.push(renderWeekGrid(mon));
    } else {
      var rows = [];
      for (var i = 0; i < 7; i++) {
        (function (idx) {
          var dIso = E.addDays(mon, idx);
          var dObj = E.parseIso(dIso);
          var cards = (S.data.blocks && S.data.blocks[dIso]) || E.buildCards(S.data.events, dIso, S.data.settings.min_free_minutes);
          var freeFrom = stats && stats.free_from && stats.free_from[dIso];

          rows.push(
            el(
              "button",
              {
                type: "button",
                cls: "day-row" + (dIso === todayIso() ? " is-today" : ""),
                onclick: function () { S.day = dIso; S.tab = "today"; render(); }
              },
              el(
                "div",
                { cls: "day-row-head" },
                el("div", { cls: "day-row-name" }, tr.days[idx], el("span", { cls: "day-row-date" }, dObj.getDate() + "." + (dObj.getMonth() + 1) + ".")),
                freeFrom === "all day"
                  ? el("span", { cls: "badge green" }, t("clubOff"))
                  : freeFrom
                  ? el("span", { cls: "badge green" }, t("freeFrom", { t: freeFrom }))
                  : null
              ),
              cards.length
                ? el("div", { cls: "day-pills" }, cards.map(function (c) { return el("span", { cls: "event-pill cat-" + c.category }, c.start + " " + c.display_title); }))
                : el("span", { style: { "font-size": "13px", color: "var(--ink-subtle)" } }, t("noEntries"))
            )
          );
        })(i);
      }
      nodes.push(el("div", { cls: "week-list" }, rows));
    }

    viewEl.textContent = "";
    appendSafe(viewEl, nodes);
  }

  // ------------------------------------------------------------------
  // Trilingual Client-Side Chat View
  // ------------------------------------------------------------------
  function sendChatMessage(text) {
    var msg = (text || "").trim();
    if (!msg) return;
    S.chatLog.push({ role: "user", text: msg });

    var today = todayIso();
    var events = DB.listEvents(today);
    var settings = DB.getSettings();
    var lang = curLang();
    var reply = E.interpretChat(msg, events, today, nowMinutes(), settings);
    var act = reply.action;
    delete reply.action;

    var donePromise = Promise.resolve();
    if (act && act.type === "event") {
      donePromise = DB.createEvent(Object.assign({}, act.event, { category: "personal", source: "personal" }))
        .then(function (saved) {
          reply.events = [E.describeEvent(saved, lang)];
          reply.text = E.tr(lang, "scheduled_for", { day: E.relDayLabel(saved.date, today, false, lang) });
          reply.undo = { kind: "event", id: saved.id };
        });
    } else if (act && act.type === "series") {
      var sid = DB.newId();
      var bulk = act.events.map(function (ev) {
        return Object.assign({}, ev, { category: "personal", source: "personal", series_id: sid });
      });
      donePromise = DB.createEventsBulk(bulk).then(function (created) {
        reply.events = created.map(function (e) { return E.describeEvent(e, lang); });
        reply.undo = { kind: "series", id: sid };
      });
    } else if (act && act.type === "todo") {
      donePromise = DB.createTodo(act.text, act.date).then(function (tid) {
        reply.todo = act.text;
        reply.undo = { kind: "todo", id: tid };
      });
    }

    donePromise.then(function () {
      S.chatLog.push({ role: "bot", reply: reply });
      refreshState();
    });
  }

  function handleChatAction(btn, entry) {
    if (btn.action === "create_event") {
      DB.createEvent(Object.assign({}, btn.event, { category: "personal", source: "personal" })).then(function (ev) {
        entry.reply.buttons = [];
        entry.reply.text = ev.title + " (" + ev.start + "–" + ev.end + ")";
        entry.reply.undo = { kind: "event", id: ev.id };
        refreshState();
      });
    } else if (btn.action === "delete_event") {
      DB.deleteEvent(btn.id).then(function () {
        entry.reply.buttons = [];
        entry.reply.text = t("deleted");
        refreshState();
      });
    }
  }

  function handleUndo(undoObj, entry) {
    var p = undoObj.kind === "series"
      ? DB.deleteSeries(undoObj.id)
      : (undoObj.kind === "todo" ? DB.deleteTodo(undoObj.id) : DB.deleteEvent(undoObj.id));
    p.then(function () {
      entry.reply.undo = null;
      entry.reply.text = t("undone");
      refreshState();
    });
  }

  function renderChatView() {
    var clearBtn = S.chatLog.length
      ? [el("button", { type: "button", cls: "icon-btn", onclick: function () { S.chatLog = []; render(); } }, icon("trash"))]
      : [];

    var inputEl = el("input", { type: "text", cls: "chat-input", placeholder: t("chatPlaceholder") });
    var form = el(
      "form",
      {
        cls: "chat-composer",
        onsubmit: function (ev) {
          ev.preventDefault();
          var v = inputEl.value;
          inputEl.value = "";
          sendChatMessage(v);
        }
      },
      inputEl,
      el("button", { type: "submit", cls: "icon-btn primary" }, icon("send"))
    );

    var streamNodes = S.chatLog.map(function (entry) {
      if (entry.role === "user") return el("div", { cls: "bubble user" }, entry.text);
      var r = entry.reply || {};
      var cards = [];
      (r.events || []).forEach(function (e) {
        cards.push(el("div", { cls: "mini-card" }, el("strong", null, (e.day ? e.day + " · " : "") + e.title), el("span", null, e.time)));
      });
      (r.free || []).forEach(function (fw) {
        cards.push(el("div", { cls: "mini-card" }, el("strong", { style: { color: "var(--green)" } }, fw.start + "–" + fw.end), el("span", null, E.formatDuration(fw.minutes) + (fw.note ? " · " + fw.note : ""))));
      });
      if (r.todo) cards.push(el("div", { cls: "mini-card" }, el("strong", null, "✓ " + r.todo)));

      var actionBtns = [];
      (r.buttons || []).forEach(function (b, bIdx) {
        actionBtns.push(el("button", { type: "button", cls: "action-pill" + (bIdx > 0 ? " secondary" : ""), onclick: function () { handleChatAction(b, entry); } }, b.label));
      });
      if (r.undo) {
        actionBtns.push(el("button", { type: "button", cls: "action-pill secondary", onclick: function () { handleUndo(r.undo, entry); } }, t("undo")));
      }

      return el(
        "div",
        { cls: "bubble bot" },
        el("div", null, r.text || ""),
        cards.length ? el("div", { cls: "bubble-cards" }, cards) : null,
        actionBtns.length ? el("div", { cls: "bubble-actions" }, actionBtns) : null
      );
    });

    viewEl.textContent = "";
    appendSafe(viewEl, [
      renderTopBar(t("quickAddTitle"), t("quickAddSub"), clearBtn),
      el("div", { cls: "chips" }, dict().examples.map(function (ex) {
        return el("button", { type: "button", cls: "chip", onclick: function () { sendChatMessage(ex); } }, ex);
      })),
      streamNodes.length ? el("div", { cls: "chat-stream" }, streamNodes) : null,
      form
    ]);
  }

  // ------------------------------------------------------------------
  // In-Browser PDF Plan Upload & Review
  // ------------------------------------------------------------------
  function titleMuteKey(ev) {
    return ev.category === "u23" ? "u23" : String(ev.title || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function getActivePdfProfile(settings) {
    if (!isPro() || !settings || !settings.active_pdf_profile || settings.active_pdf_profile === "default") {
      return null;
    }
    var list = Array.isArray(settings.pdf_profiles) ? settings.pdf_profiles : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === settings.active_pdf_profile) return list[i];
    }
    return null;
  }

  function processPdfBytes(arrayBuffer, filename) {
    showToast(t("readingPdf"));
    return PDF.parsePlanPdf(arrayBuffer).then(function (parsed) {
      var settings = DB.getSettings();
      var activeProf = getActivePdfProfile(settings);
      var trainDur = (activeProf && Number(activeProf.training_duration) >= 30)
        ? Number(activeProf.training_duration)
        : settings.training_duration;
      E.fillEndTimes(parsed.events, trainDur);
      var muted = DB.getMutedTitles();
      parsed.events.forEach(function (ev) {
        ev.plan_start = ev.start;
        ev.time_modified = false;
        ev.hidden = !!muted[titleMuteKey(ev)];
        ev.diff_badge = null;
      });
      if (activeProf) {
        E.applyPdfProfile(parsed.events, activeProf);
      }

      var existingPlan = DB.getPlanByMonday(parsed.monday);
      parsed.replaces_existing = !!existingPlan;
      parsed.removed_events = [];

      if (existingPlan) {
        var sunday = E.addDays(parsed.monday, 6);
        var prevEvents = DB.listEvents(parsed.monday, sunday).filter(function (e) {
          return e.plan_id === existingPlan.id;
        });
        var remaining = prevEvents.slice();
        parsed.events.forEach(function (ev) {
          var exactIdx = -1, simIdx = -1;
          for (var i = 0; i < remaining.length; i++) {
            var old = remaining[i];
            if (old.date === ev.date && old.title === ev.title && old.plan_start === ev.plan_start) { exactIdx = i; break; }
            if (simIdx === -1 && old.date === ev.date && old.title === ev.title) simIdx = i;
          }
          if (exactIdx !== -1) {
            var ex = remaining.splice(exactIdx, 1)[0];
            ev.hidden = ex.hidden;
            if (ex.time_modified) {
              ev.start = ex.start;
              ev.end = ex.end;
              ev.end_estimated = false;
              ev.time_modified = true;
            }
          } else if (simIdx !== -1) {
            var sm = remaining.splice(simIdx, 1)[0];
            ev.diff_badge = "was " + (sm.plan_start || "unscheduled");
            ev.hidden = sm.hidden;
          } else {
            ev.diff_badge = "new";
          }
        });
        parsed.removed_events = remaining.map(function (o) {
          return { date: o.date, start: o.start, title: o.title };
        });
      }

      parsed.filename = filename || "Plan.pdf";
      S.draftPlan = parsed;
      S.openReviewDays = {};
      render();
    }).catch(function (err) {
      showToast(err.message || "Could not parse PDF.");
    });
  }

  function loadSampleTemplate(langCode) {
    var fname = "weekly_plan_template_" + langCode + ".pdf";
    fetch("./templates/" + fname)
      .then(function (r) {
        if (!r.ok) throw new Error("Sample template unavailable.");
        return r.arrayBuffer();
      })
      .then(function (buf) { processPdfBytes(buf, fname); })
      .catch(function (err) { showToast(err.message); });
  }

  function renderPlanReview(draft) {
    var tr = dict();
    var nodes = [
      renderTopBar(t("reviewTitle", { cw: draft.iso_week }), draft.filename || "PDF"),
      draft.replaces_existing
        ? el("div", { cls: "banner info" }, t("replacesInfo", { cw: draft.iso_week }))
        : null
    ];

    (draft.warnings || []).forEach(function (w) { nodes.push(el("div", { cls: "banner warn" }, w)); });
    if (draft.removed_events && draft.removed_events.length) {
      nodes.push(el("div", { cls: "banner warn" }, "− " + draft.removed_events.map(function (e) { return e.title; }).join(", ")));
    }

    for (var i = 0; i < 7; i++) {
      (function (idx) {
        var dIso = E.addDays(draft.monday, idx);
        var dayItems = draft.events.filter(function (e) { return e.date === dIso; });
        if (!dayItems.length) return;
        var hasHighlight = dayItems.some(function (e) { return e.diff_badge || !e.start; });
        var isOpen = S.openReviewDays[dIso] !== undefined ? S.openReviewDays[dIso] : hasHighlight;

        nodes.push(
          el(
            "div",
            { cls: "block-card" + (isOpen ? " open" : ""), style: { "margin-bottom": "8px" } },
            el(
              "button",
              { type: "button", cls: "block-header", onclick: function () { S.openReviewDays[dIso] = !isOpen; render(); } },
              el(
                "div",
                { cls: "block-main" },
                el("div", { cls: "block-time" }, dIso, hasHighlight ? el("span", { cls: "badge amber" }, t("checkBadge")) : null),
                el("div", { cls: "block-title" }, tr.days[idx] + " (" + dayItems.filter(function (x) { return !x.hidden; }).length + ")")
              ),
              el("span", { cls: "chevron" }, icon("down"))
            ),
            isOpen
              ? el(
                  "div",
                  { cls: "block-items" },
                  dayItems.map(function (ev) {
                    return el(
                      "div",
                      { cls: "review-item" + (ev.hidden ? " muted" : "") },
                      el("input", {
                        type: "checkbox",
                        checked: !ev.hidden,
                        onchange: function (chg) { ev.hidden = !chg.target.checked; render(); }
                      }),
                      el(
                        "div",
                        { style: { flex: "1", "min-width": "0" } },
                        el("div", { style: { "font-weight": "600" } }, (ev.start ? ev.start + (ev.end ? "–" + ev.end : "") + " · " : "— · ") + ev.title),
                        ev.notes ? el("div", { cls: "sub-note" }, ev.notes) : null
                      ),
                      ev.diff_badge ? el("span", { cls: "badge amber" }, ev.diff_badge) : null
                    );
                  })
                )
              : null
          )
        );
      })(i);
    }

    var saveBtn = el(
      "button",
      {
        type: "button",
        cls: "btn-primary",
        style: { "margin-top": "14px" },
        onclick: function () {
          saveBtn.disabled = true;
          var items = draft.events.map(function (ev) {
            return Object.assign({}, ev, { end: ev.start ? ev.end : null });
          });
          E.fillEndTimes(items, DB.getSettings().training_duration);

          var enabled = [], mutedSet = {};
          items.forEach(function (ev) {
            var k = titleMuteKey(ev);
            if (!ev.hidden) enabled.push(k);
            else mutedSet[k] = true;
          });
          enabled.forEach(function (k) { delete mutedSet[k]; });

          var iso = E.isoWeekAndYear(draft.monday);
          DB.updateMutedTitles(enabled, Object.keys(mutedSet))
            .then(function () {
              return DB.replacePlan(
                {
                  monday: draft.monday,
                  iso_week: iso.week,
                  iso_year: iso.year,
                  season: draft.season,
                  filename: draft.filename,
                  uploaded_at: new Date().toISOString().slice(0, 16)
                },
                items
              );
            })
            .then(function () {
              var targetMon = draft.monday;
              S.draftPlan = null;
              S.openReviewDays = {};
              S.weekMonday = targetMon;
              S.tab = "week";
              trackUmamiEvent("pdf-plan-saved");
              refreshState();
            });
        }
      },
      t("savePlan", { cw: draft.iso_week })
    );

    var cancelBtn = el(
      "button",
      {
        type: "button",
        cls: "btn-secondary",
        style: { "margin-top": "8px" },
        onclick: function () { S.draftPlan = null; S.openReviewDays = {}; render(); }
      },
      t("cancel")
    );

    nodes.push(saveBtn, cancelBtn);
    viewEl.textContent = "";
    appendSafe(viewEl, nodes);
  }

  function renderPlanView() {
    if (S.draftPlan) {
      renderPlanReview(S.draftPlan);
      return;
    }

    var fileInput = el("input", {
      type: "file",
      accept: "application/pdf,.pdf",
      hidden: true,
      onchange: function () {
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        f.arrayBuffer().then(function (buf) {
          processPdfBytes(buf, f.name);
          fileInput.value = "";
        });
      }
    });

    var cfg = (S.data && S.data.settings) || DB.getSettings();
    var profiles = Array.isArray(cfg.pdf_profiles) ? cfg.pdf_profiles : [];
    var profileWidget = isPro()
      ? el(
          "div",
          { cls: "load-card", style: { "margin-bottom": "14px" } },
          el(
            "div",
            { cls: "field", style: { "margin-bottom": "8px" } },
            el("label", null, t("pdfProfileLbl")),
            el(
              "select",
              {
                onchange: function (e) {
                  DB.saveSettings(Object.assign({}, DB.getSettings(), { active_pdf_profile: e.target.value }))
                    .then(refreshState);
                }
              },
              [el("option", { value: "default", selected: cfg.active_pdf_profile === "default" }, t("pdfProfileDefault"))]
                .concat(profiles.map(function (prof) {
                  return el("option", { value: prof.id, selected: cfg.active_pdf_profile === prof.id }, prof.name);
                }))
            )
          ),
          el("button", { type: "button", cls: "btn-secondary", onclick: openPdfProfilesSheet }, t("manageProfilesBtn"))
        )
      : el(
          "div",
          { cls: "pro-lock-bar" },
          el(
            "div",
            { cls: "pro-lock-text" },
            el("strong", null, t("pdfProfileLbl")),
            t("pdfProfileTeaser")
          ),
          el("button", { type: "button", cls: "action-pill", onclick: openProSheet }, t("upgradePro"))
        );

    var plans = (S.data && S.data.plans) || [];
    var nodes = [
      renderTopBar(t("planTitle"), t("planSub")),
      profileWidget,
      el(
        "div",
        { cls: "upload-box" },
        fileInput,
        el("p", { style: { margin: "0 0 14px", color: "var(--ink-muted)" } }, t("planHint")),
        el("button", { type: "button", cls: "btn-primary", onclick: function () { fileInput.click(); } }, icon("plan"), t("selectPdf")),
        el("p", { style: { margin: "14px 0 8px", "font-size": "13px", color: "var(--ink-subtle)" } }, t("sampleHint")),
        el(
          "div",
          { style: { display: "flex", "justify-content": "center", gap: "8px", "flex-wrap": "wrap" } },
          el("button", { type: "button", cls: "chip", onclick: function () { loadSampleTemplate("en"); } }, "Sample EN (CW 50)"),
          el("button", { type: "button", cls: "chip", onclick: function () { loadSampleTemplate("it"); } }, "Esempio IT (Sett. 50)"),
          el("button", { type: "button", cls: "chip", onclick: function () { loadSampleTemplate("de"); } }, "Beispiel DE (KW 50)")
        )
      ),
      el("div", { cls: "section-head" }, el("h3", { cls: "section-title" }, t("importedWeeks")))
    ];

    if (!plans.length) {
      nodes.push(el("div", { cls: "empty-state" }, t("noPlans")));
    } else {
      nodes.push(
        el(
          "div",
          { cls: "timeline" },
          plans.map(function (p) {
            return el(
              "div",
              { cls: "block-card cat-training" },
              el(
                "div",
                { cls: "block-header" },
                el(
                  "button",
                  {
                    type: "button",
                    cls: "block-main",
                    style: { "text-align": "left" },
                    onclick: function () { S.weekMonday = p.monday; S.tab = "week"; render(); }
                  },
                  el("div", { cls: "block-time" }, p.monday + " · " + p.visible_count),
                  el("div", { cls: "block-title" }, t("cw") + " " + p.iso_week + " / " + p.iso_year + (p.season ? " (" + p.season + ")" : ""))
                ),
                el(
                  "button",
                  {
                    type: "button",
                    cls: "icon-btn",
                    onclick: function () { DB.deletePlan(p.id).then(refreshState); }
                  },
                  icon("trash")
                )
              )
            );
          })
        )
      );
    }

    viewEl.textContent = "";
    appendSafe(viewEl, nodes);
  }

  // ------------------------------------------------------------------
  // Bottom Sheets: Event, To-do, Settings + Device JSON Backup
  // ------------------------------------------------------------------
  function openEventSheet(ev) {
    var isNew = !!ev.isNew;
    var isPersonal = isNew || ev.source === "personal";

    var titleIn = el("input", { type: "text", value: ev.title || "", required: true });
    var dateIn = el("input", { type: "date", value: ev.date || todayIso(), required: true, disabled: !isPersonal });
    var startIn = el("input", { type: "time", value: ev.start || "" });
    var endIn = el("input", { type: "time", value: ev.end || "" });
    var notesIn = el("textarea", { rows: 2, value: ev.notes || "" });
    notesIn.value = ev.notes || "";

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          var title = titleIn.value.trim();
          if (!title) return;
          var start = startIn.value || null;
          var end = endIn.value || null;
          if (isPersonal && !start) {
            showToast("Start time required.");
            return;
          }
          if (start && !end) {
            end = E.toHhmm(E.toMinutes(start) + E.defaultDuration(ev.category || "personal", title));
          }
          if (start && end && E.toMinutes(end) <= E.toMinutes(start)) {
            showToast("End time must be after start time.");
            return;
          }
          var op = isNew
            ? DB.createEvent({ title: title, date: dateIn.value, start: start, end: end, notes: notesIn.value, category: "personal", source: "personal" })
            : DB.updateEvent(ev.id, {
                title: title,
                date: dateIn.value,
                start: start,
                end: end,
                notes: notesIn.value,
                end_estimated: false,
                time_modified: (start !== ev.start || end !== ev.end) ? true : ev.time_modified
              });
          op.then(function () { closeSheet(); refreshState(); });
        }
      },
      el("div", { cls: "field" }, el("label", null, t("titleLbl")), titleIn),
      el("div", { cls: "field" }, el("label", null, t("dateLbl")), dateIn),
      el("div", { cls: "field-row" }, el("div", { cls: "field" }, el("label", null, t("startLbl")), startIn), el("div", { cls: "field" }, el("label", null, t("endLbl")), endIn)),
      el("div", { cls: "field" }, el("label", null, t("notesLbl")), notesIn),
      el("button", { type: "submit", cls: "btn-primary" }, isNew ? t("addEntryBtn") : t("saveChangesBtn")),
      !isNew && isPersonal
        ? el("button", { type: "button", cls: "btn-danger", style: { "margin-top": "8px" }, onclick: function () { DB.deleteEvent(ev.id).then(function () { closeSheet(); refreshState(); }); } }, t("delEntryBtn"))
        : null,
      !isNew && !isPersonal
        ? el("button", { type: "button", cls: "btn-secondary", style: { "margin-top": "8px" }, onclick: function () { DB.updateEvent(ev.id, { hidden: !ev.hidden }).then(function () { closeSheet(); refreshState(); }); } }, ev.hidden ? t("unmuteClub") : t("muteClub"))
        : null
    );

    openSheet(isNew ? t("newEntry") : (isPersonal ? t("editEntry") : t("clubEvent")), form);
  }

  function openTodoSheet(td) {
    var isNew = !!td.isNew;
    var textIn = el("input", { type: "text", value: td.text || "", required: true });
    var dateIn = el("input", { type: "date", value: td.date || "" });

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          var txt = textIn.value.trim();
          if (!txt) return;
          var op = isNew ? DB.createTodo(txt, dateIn.value || null) : DB.updateTodo(td.id, { text: txt, date: dateIn.value || null });
          op.then(function () { closeSheet(); refreshState(); });
        }
      },
      el("div", { cls: "field" }, el("label", null, t("taskLbl")), textIn),
      el("div", { cls: "field" }, el("label", null, t("dueLbl")), dateIn),
      el("button", { type: "submit", cls: "btn-primary" }, isNew ? t("addTodoBtn") : t("saveTodoBtn")),
      !isNew
        ? el("button", { type: "button", cls: "btn-danger", style: { "margin-top": "8px" }, onclick: function () { DB.deleteTodo(td.id).then(function () { closeSheet(); refreshState(); }); } }, t("delTodoBtn"))
        : null
    );

    openSheet(t("todosHead"), form);
  }

  function displayLocalNotification(item) {
    if ("Notification" in window && Notification.permission === "granted") {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready.then(function (reg) {
          reg.showNotification(item.title, {
            body: item.body || "",
            icon: "./icon-192.png",
            badge: "./icon-192.png",
            tag: item.key || "moebius"
          });
        }).catch(function () {
          try { new Notification(item.title, { body: item.body || "", icon: "./icon-192.png" }); } catch (e) {}
        });
      } else {
        try { new Notification(item.title, { body: item.body || "", icon: "./icon-192.png" }); } catch (e) {}
      }
    } else {
      showToast(item.title + (item.body ? " — " + item.body : ""));
    }
  }

  function runLocalReminderTick() {
    if (!S.data) return;
    var due = E.evaluateDueReminders(
      S.data.events, S.data.todos, S.data.plans, S.data.settings,
      new Date(), DB.wasNotificationSent
    );
    due.forEach(function (item) {
      DB.markNotificationSent(item.key);
      displayLocalNotification(item);
    });
  }

  // ------------------------------------------------------------------
  // Pro Entitlements, Paddle Billing v2, PDF Profiles & Batch .ics Sheets
  // ------------------------------------------------------------------
  function openProSheet() {
    var ent = DB.getEntitlement();
    var proActive = isPro();

    var compareGrid = el(
      "div",
      { cls: "tier-compare" },
      el(
        "div",
        { cls: "tier-box" },
        el("h3", null, t("stdDescTitle"), el("span", { cls: "tier-badge" }, t("tierStd"))),
        el(
          "ul",
          { cls: "tier-list" },
          el("li", null, t("stdFeat1")),
          el("li", null, t("stdFeat2")),
          el("li", null, t("stdFeat3"))
        )
      ),
      el(
        "div",
        { cls: "tier-box featured" },
        el("h3", null, t("proDescTitle"), el("span", { cls: "tier-badge is-pro" }, t("tierPro"))),
        el("p", { style: { margin: "0 0 8px", "font-size": "12px", color: "var(--blue)", "font-weight": "600" } }, t("proTrialBadge")),
        el(
          "ul",
          { cls: "tier-list" },
          el("li", null, t("proFeat1")),
          el("li", null, t("proFeat2")),
          el("li", null, t("proFeat3"))
        )
      )
    );

    var txnInput = el("input", { type: "text", placeholder: "txn_01h8xyz..." });
    var bodyNodes = [compareGrid];

    if (proActive) {
      bodyNodes.push(
        el(
          "div",
          { cls: "banner info" },
          el("span", null, t("proActiveMsg") + (ent.transaction_id ? " (" + ent.transaction_id + ")" : ""))
        ),
        el(
          "button",
          {
            type: "button",
            cls: "btn-secondary",
            style: { "margin-top": "8px" },
            onclick: function () {
              DB.downgradeToStandard().then(function () {
                closeSheet();
                refreshState();
              });
            }
          },
          t("tierStd")
        )
      );
    } else {
      var launchPlanCheckout = function (cycle) {
        var curTheme = document.documentElement.getAttribute("data-theme") || "light";
        BILL.openCheckout({ cycle: cycle, theme: curTheme, locale: curLang() }, function (receipt) {
          DB.activatePro(Object.assign({}, receipt, { plan_cycle: cycle })).then(function () {
            trackUmamiEvent("pro-upgraded", { source: "paddle", cycle: cycle });
            closeSheet();
            showToast(t("proActiveMsg"));
            refreshState();
          });
        }).catch(function (err) {
          showToast(err && err.message ? err.message : "Paddle Checkout unavailable.");
        });
      };

      bodyNodes.push(
        el(
          "button",
          {
            type: "button",
            cls: "btn-primary",
            onclick: function () { launchPlanCheckout("annual"); }
          },
          t("checkoutAnnualBtn")
        ),
        el(
          "button",
          {
            type: "button",
            cls: "btn-secondary",
            style: { "margin-top": "8px" },
            onclick: function () { launchPlanCheckout("monthly"); }
          },
          t("checkoutMonthlyBtn")
        ),
        el(
          "a",
          {
            href: "./pricing/",
            cls: "btn-secondary",
            style: { "margin-top": "8px", display: "inline-flex", "justify-content": "center", "align-items": "center", "text-decoration": "none" }
          },
          "View Localized Pricing Page →"
        ),
        el(
          "form",
          {
            style: { "margin-top": "14px" },
            onsubmit: function (e) {
              e.preventDefault();
              var code = txnInput.value.trim();
              if (!BILL.validateTransactionId(code)) {
                showToast("Enter a valid Paddle Transaction ID (txn_...).");
                return;
              }
              DB.activatePro({ source: "paddle-restore", transaction_id: code }).then(function () {
                trackUmamiEvent("pro-restored", { source: "txn" });
                closeSheet();
                showToast(t("proActiveMsg"));
                refreshState();
              });
            }
          },
          el("div", { cls: "field" }, el("label", null, t("restoreTxnLbl")), txnInput),
          el("button", { type: "submit", cls: "btn-secondary" }, t("restoreTxnBtn"))
        )
      );
    }

      bodyNodes.push(
        el(
          "div",
          { cls: "legal-footer", style: { "margin-top": "12px", "padding-bottom": "0" } },
          el("span", null, "© REHFORM"),
          el("a", { href: "/terms/" }, "Terms"),
          el("a", { href: "/privacy/" }, "Privacy"),
          el("a", { href: "/refund/" }, "Refund"),
          el("a", { href: "mailto:contact@rehform.pro" }, "contact@rehform.pro")
        )
      );

      openSheet(t("proSheetTitle"), el("div", null, bodyNodes));
  }

  function openPdfProfilesSheet() {
    var cfg = DB.getSettings();
    var profiles = Array.isArray(cfg.pdf_profiles) ? cfg.pdf_profiles.slice() : [];
    var validCats = { training: 1, match: 1, team: 1, individual: 1, meal: 1, travel: 1, club: 1, u23: 1, off: 1, personal: 1 };
    var catAliases = { medical: "individual", physio: "individual", meeting: "team" };

    var nameIn = el("input", { type: "text", placeholder: "e.g. Academy / First Team", required: true });
    var durIn = el("input", { type: "number", min: 30, max: 240, step: 5, value: cfg.training_duration || 90 });
    var rulesIn = el("textarea", { rows: 3, placeholder: "cryo=individual\ntactical=team\nfriendly=match" });
    var muteIn = el("input", { type: "text", placeholder: "u17, optional media" });

    var existingNodes = profiles.length
      ? el(
          "div",
          { cls: "todo-list", style: { "margin-bottom": "14px" } },
          profiles.map(function (p) {
            return el(
              "div",
              { cls: "todo-item" },
              el(
                "div",
                { style: { flex: "1" } },
                el("strong", null, p.name),
                el("div", { cls: "sub-note" }, (p.rules ? p.rules.length : 0) + " rules · " + (p.training_duration || 90) + " min")
              ),
              el(
                "button",
                {
                  type: "button",
                  cls: "icon-btn",
                  onclick: function () {
                    var nextList = profiles.filter(function (x) { return x.id !== p.id; });
                    var nextActive = cfg.active_pdf_profile === p.id ? "default" : cfg.active_pdf_profile;
                    DB.saveSettings(Object.assign({}, DB.getSettings(), {
                      pdf_profiles: nextList,
                      active_pdf_profile: nextActive
                    })).then(function () {
                      refreshState();
                      openPdfProfilesSheet();
                    });
                  }
                },
                icon("trash")
              )
            );
          })
        )
      : null;

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          var nm = nameIn.value.trim();
          if (!nm) return;
          var parsedRules = [];
          (rulesIn.value || "").split(/\r?\n/).forEach(function (line) {
            var parts = line.split("=");
            if (parts.length >= 2) {
              var kw = parts[0].trim().toLowerCase();
              var rawCat = parts[1].trim().toLowerCase();
              var cat = catAliases[rawCat] || rawCat;
              if (kw && validCats[cat]) parsedRules.push({ keyword: kw, category: cat });
            }
          });
          var muteWords = (muteIn.value || "")
            .split(",")
            .map(function (s) { return s.trim().toLowerCase(); })
            .filter(Boolean);

          var newProf = {
            id: "prof_" + DB.newId().slice(0, 10),
            name: nm,
            training_duration: Math.max(30, Math.min(240, Number(durIn.value) || 90)),
            rules: parsedRules,
            auto_mute: muteWords
          };
          var nextProfiles = profiles.concat([newProf]);
          DB.saveSettings(Object.assign({}, DB.getSettings(), {
            pdf_profiles: nextProfiles,
            active_pdf_profile: newProf.id
          })).then(function () {
            closeSheet();
            refreshState();
          });
        }
      },
      existingNodes,
      el("div", { cls: "field" }, el("label", null, t("titleLbl")), nameIn),
      el("div", { cls: "field" }, el("label", null, t("defTrain")), durIn),
      el("div", { cls: "field" }, el("label", null, "Keyword = Category (training, match, meeting, medical, individual, meal, travel)"), rulesIn),
      el("div", { cls: "field" }, el("label", null, "Auto-mute keywords (comma-separated)"), muteIn),
      el("button", { type: "submit", cls: "btn-primary" }, t("saveChangesBtn"))
    );

    openSheet(t("manageProfilesBtn"), form);
  }

  function openBatchIcsSheet() {
    var rangeSel = el(
      "select",
      null,
      el("option", { value: "week" }, t("icsRangeWeek")),
      el("option", { value: "4weeks", selected: true }, t("icsRange4w")),
      el("option", { value: "all" }, t("icsRangeAll"))
    );
    var filterSel = el(
      "select",
      null,
      el("option", { value: "all", selected: true }, t("icsFilterAll")),
      el("option", { value: "club" }, t("icsFilterClub")),
      el("option", { value: "personal" }, t("icsFilterPers"))
    );
    var alarmSel = el(
      "select",
      null,
      el("option", { value: "0" }, t("icsAlarmNone")),
      el("option", { value: "15", selected: true }, t("icsAlarm15")),
      el("option", { value: "30" }, t("icsAlarm30"))
    );

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          var mon = S.weekMonday || E.mondayOf(todayIso());
          var events;
          var suffix = rangeSel.value;
          if (rangeSel.value === "week") {
            events = DB.listEvents(mon, E.addDays(mon, 6));
          } else if (rangeSel.value === "4weeks") {
            events = DB.listEvents(mon, E.addDays(mon, 27));
          } else {
            events = DB.listEvents();
          }
          var ics = E.exportIcs(events, "möbius Pro Schedule", {
            categoryFilter: filterSel.value,
            alarmMinutes: Number(alarmSel.value)
          });
          triggerDownload("moebius-" + suffix + "-" + mon + ".ics", ics, "text/calendar;charset=utf-8");
          closeSheet();
        }
      },
      el("div", { cls: "field" }, el("label", null, t("icsRangeLbl")), rangeSel),
      el("div", { cls: "field" }, el("label", null, t("icsFilterLbl")), filterSel),
      el("div", { cls: "field" }, el("label", null, t("icsAlarmLbl")), alarmSel),
      el("button", { type: "submit", cls: "btn-primary" }, t("downloadIcs"))
    );

    openSheet(t("batchIcsTitle"), form);
  }

  function openSettingsSheet() {
    var cfg = S.data.settings;
    var langSel = el(
      "select",
      null,
      [{ code: "en", name: "English" }, { code: "de", name: "Deutsch" }, { code: "it", name: "Italiano" }].map(function (o) {
        return el("option", { value: o.code, selected: curLang() === o.code }, o.name);
      })
    );
    var themeSel = el(
      "select",
      null,
      ["light", "dark", "auto"].map(function (opt) {
        return el("option", { value: opt, selected: cfg.theme === opt }, opt.charAt(0).toUpperCase() + opt.slice(1));
      })
    );
    var startIn = el("input", { type: "time", value: cfg.day_start });
    var endIn = el("input", { type: "time", value: cfg.day_end });
    var minFreeIn = el("input", { type: "number", min: 15, max: 240, step: 5, value: cfg.min_free_minutes });
    var trainDurIn = el("input", { type: "number", min: 30, max: 240, step: 5, value: cfg.training_duration });
    var notifyOnIn = el("input", { type: "checkbox", checked: cfg.notify_enabled !== false });
    var pushBlockIn = el("input", { type: "checkbox", checked: cfg.push_block });
    var pushEachIn = el("input", { type: "checkbox", checked: cfg.push_each });
    var leadClubIn = el("input", { type: "number", min: 5, max: 240, step: 5, value: cfg.lead_club });
    var leadPersIn = el("input", { type: "number", min: 5, max: 240, step: 5, value: cfg.lead_personal });
    var eveOnIn = el("input", { type: "checkbox", checked: cfg.evening_enabled });
    var eveTimeIn = el("input", { type: "time", value: cfg.evening_time });
    var upOnIn = el("input", { type: "checkbox", checked: cfg.upload_enabled });
    var upTimeIn = el("input", { type: "time", value: cfg.upload_time });

    var restoreIn = el("input", {
      type: "file",
      accept: "application/json,.json",
      hidden: true,
      onchange: function () {
        var f = restoreIn.files && restoreIn.files[0];
        if (!f) return;
        f.text().then(function (txt) {
          return DB.importBackup(JSON.parse(txt));
        }).then(function () {
          closeSheet();
          showToast("Backup restored locally.");
          refreshState();
        }).catch(function (err) {
          showToast(err.message || "Invalid backup JSON.");
        });
      }
    });

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          DB.saveSettings(Object.assign({}, DB.getSettings(), {
            language: langSel.value,
            theme: themeSel.value,
            day_start: startIn.value,
            day_end: endIn.value,
            min_free_minutes: +minFreeIn.value,
            training_duration: +trainDurIn.value,
            notify_enabled: notifyOnIn.checked,
            push_block: pushBlockIn.checked,
            push_each: pushEachIn.checked,
            lead_club: +leadClubIn.value,
            lead_personal: +leadPersIn.value,
            evening_enabled: eveOnIn.checked,
            evening_time: eveTimeIn.value,
            upload_enabled: upOnIn.checked,
            upload_time: upTimeIn.value
          })).then(function () { closeSheet(); refreshState(); });
        }
      },
      restoreIn,
      el(
        "div",
        { cls: "pro-lock-bar", style: { "margin-bottom": "14px" } },
        el(
          "div",
          { cls: "pro-lock-text" },
          el("strong", null, t("proSheetTitle")),
          isPro() ? t("proActiveMsg") : t("loadTrendTeaser")
        ),
        el("button", { type: "button", cls: "action-pill", onclick: openProSheet }, isPro() ? t("tierPro") : t("upgradePro"))
      ),
      el("div", { cls: "field" }, el("label", null, t("langLabel")), langSel),
      el("div", { cls: "field" }, el("label", null, t("themeLabel")), themeSel),
      el("div", { cls: "field-row" }, el("div", { cls: "field" }, el("label", null, t("dayStart")), startIn), el("div", { cls: "field" }, el("label", null, t("dayEnd")), endIn)),
      el("div", { cls: "field-row" }, el("div", { cls: "field" }, el("label", null, t("minFree")), minFreeIn), el("div", { cls: "field" }, el("label", null, t("defTrain")), trainDurIn)),
      el("div", { cls: "toggle-row" }, el("span", null, t("enableSched")), notifyOnIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("notifyBlock")), pushBlockIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("notifyEach")), pushEachIn),
      el("div", { cls: "field-row", style: { "margin-top": "12px" } }, el("div", { cls: "field" }, el("label", null, t("clubLead")), leadClubIn), el("div", { cls: "field" }, el("label", null, t("persLead")), leadPersIn)),
      el("div", { cls: "toggle-row" }, el("span", null, t("evePreview")), eveOnIn),
      el("div", { cls: "field", style: { "margin-top": "8px" } }, el("label", null, t("eveTime")), eveTimeIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("sunRemind")), upOnIn),
      el("div", { cls: "field", style: { "margin-top": "8px" } }, el("label", null, t("sunTime")), upTimeIn),
      el("button", { type: "submit", cls: "btn-primary", style: { "margin-top": "8px" } }, t("saveSettings")),
      el(
        "div",
        { style: { "margin-top": "14px", display: "flex", "flex-direction": "column", gap: "8px" } },
        S.installPrompt
          ? el("button", { type: "button", cls: "btn-primary", onclick: promptInstallApp }, t("installApp"))
          : null,
        el("button", {
          type: "button",
          cls: "btn-secondary",
          onclick: function () {
            if (!("Notification" in window)) { showToast("Browser notifications unsupported."); return; }
            Notification.requestPermission().then(function (p) { if (p === "granted") showToast("Local notifications active."); });
          }
        }, t("allowBrowserNotif")),
        el("button", {
          type: "button",
          cls: "btn-secondary",
          onclick: function () {
            displayLocalNotification({ key: "test", title: "In 30 min: Pitch Training", body: "10:30 · Pitch 1" });
          }
        }, t("testNotif")),
        el("button", { type: "button", cls: "btn-secondary", onclick: downloadIcsFile }, t("downloadIcs")),
        el("button", {
          type: "button",
          cls: "btn-secondary",
          onclick: function () {
            var json = JSON.stringify(DB.exportBackup(), null, 2);
            triggerDownload("moebius-backup-" + todayIso() + ".json", json, "application/json");
          }
        }, t("exportJson")),
        el("button", { type: "button", cls: "btn-secondary", onclick: function () { restoreIn.click(); } }, t("importJson"))
      )
    );

    openSheet(t("settingsTitle"), form);
  }

  function render() {
    if (!S.data) return;
    renderTabbar();
    if (S.tab === "today") renderTodayView();
    else if (S.tab === "week") renderWeekView();
    else if (S.tab === "chat") renderChatView();
    else if (S.tab === "plan") renderPlanView();
  }

  function isUserTyping() {
    var active = document.activeElement;
    return !sheetLayer.hidden || (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && active.value);
  }

  function boot() {
    applyThemeAndLang(localStorage.getItem("moebius-theme") || "light", localStorage.getItem("moebius-lang") || "en");
    setupPwaInstallTracking();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
    DB.init().then(function () {
      refreshState();
      runLocalReminderTick();
    });
    setInterval(function () {
      if (S.data) {
        runLocalReminderTick();
        if (!document.hidden && !isUserTyping()) render();
      }
    }, 30000);
  }

  boot();
})();
