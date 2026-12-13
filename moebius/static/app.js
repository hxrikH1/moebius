(function () {
  "use strict";

  var L10N = {
    en: {
      days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      daysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
      tabToday: "Today", tabWeek: "Week", tabChat: "Add", tabPlan: "Plan",
      today: "Today", tomorrow: "Tomorrow", yesterday: "Yesterday",
      jumpToday: "Tap to jump to Today", cw: "CW",
      offline: "Offline mode — displaying your last synced local schedule.",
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
      quickAddTitle: "Quick Add", quickAddSub: "Rule-based EN · DE · IT — 100% local, zero AI",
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
      planTitle: "Weekly Plan", planSub: "Upload your club's Monday–Sunday PDF (EN · DE · IT)",
      planHint: "Supports English, German & Italian tabular PDFs. Processed 100% locally.",
      selectPdf: "Select Weekly PDF", importedWeeks: "Imported Weeks", noPlans: "No weekly PDFs imported yet.",
      readingPdf: "Reading PDF schedule locally…",
      reviewTitle: "Review CW {cw}", checkBadge: "Check", savePlan: "Save CW {cw} to Calendar", cancel: "Cancel",
      replacesInfo: "Replaces existing CW {cw} club plan. Personal entries & muted items stay intact.",
      settingsTitle: "Settings", langLabel: "Language / Sprache / Lingua", themeLabel: "Appearance",
      dayStart: "Day Starts", dayEnd: "Day Ends", minFree: "Min Free Window (min)", defTrain: "Default Training (min)",
      enableSched: "Enable local reminder scheduler", notifyBlock: "Notify before each training block",
      notifyEach: "Notify before every sub-item", clubLead: "Club Lead (min)", persLead: "Personal Lead (min)",
      evePreview: "Evening tomorrow preview", eveTime: "Evening Preview Time",
      sunRemind: "Sunday PDF upload reminder", sunTime: "Sunday Reminder Time",
      saveSettings: "Save Settings", allowBrowserNotif: "Allow Local Browser Notifications",
      testNotif: "Trigger Local Test Notification", downloadIcs: "Download Schedule (.ics)",
      signOut: "Sign Out",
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
      offline: "Offline-Modus — zeigt den letzten lokal gespeicherten Stand.",
      nowLeft: "Jetzt · noch {d}", upNextIn: "Als Nächstes · in {d}",
      recWindow: "Freie Zeit", freeRest: "Für den Rest des Tages frei",
      openWindow: "{s}–{e} frei", noMoreToday: "Heute stehen keine Termine mehr an.",
      itemsCount: "{n} Termine", meetAt: "Treff {t}", freeLabel: "Frei",
      nothingDay: "An diesem Tag ist noch nichts eingetragen.",
      uploadLink: "Wochenplan als PDF hochladen →",
      untimedHead: "Ohne feste Uhrzeit", anytime: "Ganztägig",
      hideMuted: "Ausgeblendete verbergen ({n})", showMuted: "Ausgeblendete zeigen ({n})", muted: "ausgeblendet",
      todosHead: "To-dos", newTodoBtn: "+ Neues To-do", noTodos: "Alles erledigt — keine offenen To-dos.",
      clubLoad: "Verein ", persLoad: "Eigenes ", freeLoad: "Frei ",
      listMode: "Liste", gridMode: "Raster", clubOff: "Vereinsfrei", freeFrom: "frei ab {t}", noEntries: "Keine Einträge",
      quickAddTitle: "Eintragen", quickAddSub: "Feste Regeln (DE · EN · IT) — 100% lokal, keine KI",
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
      planTitle: "Wochenplan", planSub: "Vereinsplan Montag–Sonntag als PDF hochladen",
      planHint: "Liest deutsche, englische & italienische PDF-Pläne 100% lokal.",
      selectPdf: "Wochenplan-PDF wählen", importedWeeks: "Hochgeladene Wochen", noPlans: "Noch kein Wochenplan hochgeladen.",
      readingPdf: "PDF wird lokal gelesen…",
      reviewTitle: "KW {cw} prüfen", checkBadge: "Prüfen", savePlan: "KW {cw} in Kalender übernehmen", cancel: "Abbrechen",
      replacesInfo: "Ersetzt den Plan für KW {cw}. Eigene Einträge und Ausgeblendetes bleiben erhalten.",
      settingsTitle: "Einstellungen", langLabel: "Sprache / Language / Lingua", themeLabel: "Darstellung",
      dayStart: "Tag beginnt", dayEnd: "Tag endet", minFree: "Mindest-Freizeit (min)", defTrain: "Standard Training (min)",
      enableSched: "Lokale Erinnerungen aktiv", notifyBlock: "Vor jedem Trainingsblock erinnern",
      notifyEach: "Vor jedem Einzeltermin erinnern", clubLead: "Vorlauf Verein (min)", persLead: "Vorlauf Eigenes (min)",
      evePreview: "Abendvorschau für morgen", eveTime: "Uhrzeit Abendvorschau",
      sunRemind: "Sonntags an Upload erinnern", sunTime: "Uhrzeit Sonntag",
      saveSettings: "Einstellungen speichern", allowBrowserNotif: "Lokale Browser-Mitteilungen erlauben",
      testNotif: "Lokale Test-Mitteilung senden", downloadIcs: "Kalender exportieren (.ics)",
      signOut: "Abmelden",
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
      offline: "Modalità offline — ultimo programma salvato localmente.",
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
      quickAddTitle: "Aggiungi rapido", quickAddSub: "Regole IT · EN · DE — 100% locale, senza IA",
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
      planTitle: "Piano Settimanale", planSub: "Carica il PDF lunedì–domenica del club (IT · EN · DE)",
      planHint: "Supporta PDF tabellari in italiano, inglese e tedesco. Elaborazione 100% locale.",
      selectPdf: "Seleziona PDF Settimanale", importedWeeks: "Settimane Importate", noPlans: "Nessun piano PDF caricato.",
      readingPdf: "Lettura locale del PDF in corso…",
      reviewTitle: "Verifica Sett. {cw}", checkBadge: "Controlla", savePlan: "Salva Sett. {cw} in Calendario", cancel: "Annulla",
      replacesInfo: "Sostituisce il piano della Sett. {cw}. Gli impegni personali e nascosti restano intatti.",
      settingsTitle: "Impostazioni", langLabel: "Lingua / Language / Sprache", themeLabel: "Aspetto",
      dayStart: "Inizio giornata", dayEnd: "Fine giornata", minFree: "Finestra libera min (min)", defTrain: "Durata allenamento (min)",
      enableSched: "Attiva notifiche locali", notifyBlock: "Avvisa prima di ogni blocco",
      notifyEach: "Avvisa prima di ogni singolo evento", clubLead: "Preavviso Club (min)", persLead: "Preavviso Personale (min)",
      evePreview: "Anteprima serale per domani", eveTime: "Orario anteprima serale",
      sunRemind: "Promemoria domenicale PDF", sunTime: "Orario domenica",
      saveSettings: "Salva Impostazioni", allowBrowserNotif: "Consenti notifiche locali del browser",
      testNotif: "Invia notifica locale di prova", downloadIcs: "Esporta Calendario (.ics)",
      signOut: "Esci",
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
    me: null,
    clockOffset: 0,
    offline: false,
    chatLog: [],
    showHidden: false,
    openCards: {},
    draftPlan: null,
    openReviewDays: {}
  };

  var viewEl = document.getElementById("view");
  var tabbarEl = document.getElementById("tabbar");
  var sheetLayer = document.getElementById("sheet-layer");
  var toastEl = document.getElementById("toast");

  function curLang() {
    var l = (S.data && S.data.settings && S.data.settings.language) || localStorage.getItem("moebius-lang") || "en";
    return L10N[l] ? l : "en";
  }

  function dict() {
    return L10N[curLang()];
  }

  function t(key, vars) {
    var str = dict()[key] || L10N.en[key] || key;
    if (vars) {
      for (var k in vars) {
        str = str.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
      }
    }
    return str;
  }

  // ------------------------------------------------------------------
  // Safe DOM & Date Helpers
  // ------------------------------------------------------------------
  function el(tag, attrs) {
    var node = document.createElement(tag);
    var k;
    for (k in attrs || {}) {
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
    for (var i = 2; i < arguments.length; i++) {
      appendChildSafe(node, arguments[i]);
    }
    return node;
  }

  function appendChildSafe(parent, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) { appendChildSafe(parent, c); });
    } else if (typeof child === "object" && child.nodeType) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon");
    svg.innerHTML = ICONS[name] || "";
    return svg;
  }

  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function parseIsoDate(iso) {
    var p = iso.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0);
  }
  function toIsoDate(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function addDays(iso, delta) {
    var d = parseIsoDate(iso);
    d.setDate(d.getDate() + delta);
    return toIsoDate(d);
  }
  function weekdayIndex(iso) {
    return (parseIsoDate(iso).getDay() + 6) % 7;
  }
  function mondayOf(iso) {
    return addDays(iso, -weekdayIndex(iso));
  }
  function isoWeekNumber(iso) {
    var thu = parseIsoDate(addDays(mondayOf(iso), 3));
    var jan4 = new Date(thu.getFullYear(), 0, 4, 12);
    var firstThu = parseIsoDate(addDays(mondayOf(toIsoDate(jan4)), 3));
    return 1 + Math.round((thu - firstThu) / 604800000);
  }
  function nowDate() {
    return new Date(Date.now() + S.clockOffset);
  }
  function todayIso() {
    return toIsoDate(nowDate());
  }
  function nowMinutes() {
    var j = nowDate();
    return j.getHours() * 60 + j.getMinutes();
  }
  function toMin(hhmm) {
    var p = hhmm.split(":");
    return (+p[0]) * 60 + (+p[1]);
  }
  function toHhmm(m) {
    m = Math.max(0, Math.min(Math.round(m), 1439));
    return pad2(Math.floor(m / 60)) + ":" + pad2(m % 60);
  }
  function fmtDuration(m) {
    var h = Math.floor(m / 60);
    var r = m % 60;
    if (!h) return r + " min";
    return h + "h" + (r ? " " + r + "m" : "");
  }
  function fmtLongDate(iso) {
    var d = parseIsoDate(iso);
    var tr = dict();
    return tr.days[weekdayIndex(iso)] + ", " + d.getDate() + " " + tr.months[d.getMonth()];
  }
  function relativeDayTitle(iso) {
    var diff = Math.round((parseIsoDate(iso) - parseIsoDate(todayIso())) / 86400000);
    if (diff === 0) return t("today");
    if (diff === 1) return t("tomorrow");
    if (diff === -1) return t("yesterday");
    return dict().days[weekdayIndex(iso)];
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

  function showToast(message, actionLabel, actionFn) {
    toastEl.textContent = "";
    toastEl.className = sheetLayer.hidden ? "" : "above-sheet";
    var box = el(
      "div",
      { cls: "toast-box" },
      el("span", null, message),
      actionLabel
        ? el("button", {
            type: "button",
            onclick: function () {
              toastEl.textContent = "";
              actionFn();
            }
          }, actionLabel)
        : null
    );
    toastEl.appendChild(box);
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toastEl.textContent = "";
    }, actionLabel ? 6500 : 3500);
  }

  function saveCache(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore quota */ }
  }
  function loadCache(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
  }

  // ------------------------------------------------------------------
  // HTTP API Client (Strictly Localhost)
  // ------------------------------------------------------------------
  function api(path, method, body) {
    var opts = {
      method: method || "GET",
      headers: { "x-moebius": "1" },
      credentials: "same-origin"
    };
    if (body instanceof FormData) {
      opts.body = body;
    } else if (body !== undefined) {
      opts.body = JSON.stringify(body);
      opts.headers["content-type"] = "application/json";
    }
    return fetch("/api/" + path, opts)
      .catch(function () {
        throw new Error("Local server unreachable.");
      })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (res.status === 401 && path !== "auth/login") {
            renderLogin();
            throw new Error("Please sign in.");
          }
          if (!res.ok) {
            throw new Error(json.error || "Request failed.");
          }
          return json;
        });
      });
  }

  var loadSeq = 0;
  function refreshState(silent) {
    var seq = ++loadSeq;
    return api("state")
      .then(function (d) {
        if (seq !== loadSeq) return;
        S.data = d;
        S.offline = false;
        var p = d.now.split(/[-T:]/);
        var serverTime = new Date(+p[0], +p[1] - 1, +p[2], +p[3], +p[4], new Date().getSeconds());
        S.clockOffset = serverTime.getTime() - Date.now();
        if (!S.day) S.day = todayIso();
        if (!S.weekMonday) S.weekMonday = mondayOf(todayIso());
        applyThemeAndLang(d.settings.theme, d.settings.language);
        saveCache("moebius-state", d);
        render();
      })
      .catch(function (err) {
        if (!S.data) {
          var cached = loadCache("moebius-state");
          if (cached) {
            S.data = cached;
            S.offline = true;
            if (!S.day) S.day = todayIso();
            if (!S.weekMonday) S.weekMonday = mondayOf(todayIso());
            applyThemeAndLang(cached.settings && cached.settings.theme, cached.settings && cached.settings.language);
            render();
          }
        }
        if (!silent && !S.offline && err.message !== "Please sign in.") {
          showToast(err.message);
        }
      });
  }

  function closeSheet() {
    sheetLayer.hidden = true;
    sheetLayer.textContent = "";
  }

  function openSheet(title, contentNodes) {
    sheetLayer.textContent = "";
    var sheet = el(
      "div",
      { cls: "sheet", role: "dialog", "aria-modal": "true" },
      el(
        "div",
        { cls: "sheet-head" },
        el("h2", { cls: "sheet-title" }, title),
        el("button", { type: "button", cls: "icon-btn", "aria-label": "Close", onclick: closeSheet }, icon("close"))
      ),
      contentNodes
    );
    sheetLayer.appendChild(sheet);
    sheetLayer.hidden = false;
  }

  sheetLayer.addEventListener("click", function (ev) {
    if (ev.target === sheetLayer) closeSheet();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !sheetLayer.hidden) closeSheet();
  });

  // ------------------------------------------------------------------
  // Authentication Screen
  // ------------------------------------------------------------------
  function renderLogin() {
    tabbarEl.hidden = true;
    viewEl.textContent = "";
    var userIn = el("input", { type: "text", autocomplete: "username", required: true, placeholder: "Username" });
    var passIn = el("input", { type: "password", autocomplete: "current-password", required: true, placeholder: "Password" });
    var btn = el("button", { type: "submit", cls: "btn-primary" }, "Sign in to möbius");

    var form = el(
      "form",
      {
        cls: "login-card",
        onsubmit: function (ev) {
          ev.preventDefault();
          btn.disabled = true;
          api("auth/login", "POST", { username: userIn.value, password: passIn.value })
            .then(function (res) {
              S.me = { authenticated: true, local: false, username: res.username };
              tabbarEl.hidden = false;
              refreshState();
            })
            .catch(function (err) {
              showToast(err.message);
              btn.disabled = false;
            });
        }
      },
      el("div", { cls: "brand-pill", style: { "margin-bottom": "10px" } }, el("span", { cls: "brand-mark" }, "∞"), "möbius"),
      el("h1", { cls: "page-title", style: { "margin-bottom": "6px" } }, "Local Sign-In"),
      el("p", { cls: "page-sub", style: { "margin-bottom": "20px" } }, "100% local schedule & recovery loop."),
      el("div", { cls: "field" }, el("label", null, "Account"), userIn),
      el("div", { cls: "field" }, el("label", null, "Password"), passIn),
      btn
    );
    viewEl.appendChild(form);
  }

  // ------------------------------------------------------------------
  // Shared Topbar & Tabbar (with 1-tap EN / DE / IT Switcher)
  // ------------------------------------------------------------------
  function cycleLanguage() {
    var order = ["en", "de", "it"];
    var next = order[(order.indexOf(curLang()) + 1) % order.length];
    applyThemeAndLang(null, next);
    if (S.data && S.data.settings) {
      S.data.settings.language = next;
      api("settings", "PUT", S.data.settings).catch(function () {});
    }
    render();
  }

  function quickThemeToggle() {
    var current = document.documentElement.getAttribute("data-theme") || "light";
    var next = current === "dark" ? "light" : "dark";
    applyThemeAndLang(next, null);
    if (S.data && S.data.settings) {
      S.data.settings.theme = next;
      api("settings", "PUT", S.data.settings).catch(function () {});
    }
    render();
  }

  function renderTopBar(title, subtitle, extraActions) {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    var langBtn = el(
      "button",
      {
        type: "button",
        cls: "icon-btn",
        title: "Switch language (EN / DE / IT)",
        "aria-label": "Switch language",
        style: { "font-size": "12px", "font-weight": "700" },
        onclick: cycleLanguage
      },
      curLang().toUpperCase()
    );
    var actions = [
      langBtn,
      el(
        "button",
        {
          type: "button",
          cls: "icon-btn",
          "aria-label": "Toggle theme",
          onclick: quickThemeToggle
        },
        icon(isDark ? "sun" : "moon")
      ),
      el(
        "button",
        {
          type: "button",
          cls: "icon-btn",
          "aria-label": t("settingsTitle"),
          onclick: openSettingsSheet
        },
        icon("gear")
      )
    ];
    if (extraActions) {
      actions = extraActions.concat(actions);
    }
    return el(
      "header",
      { cls: "topbar" },
      el(
        "div",
        null,
        el("div", { cls: "brand-pill" }, el("span", { cls: "brand-mark" }, "∞"), "möbius"),
        el("h1", { cls: "page-title" }, title),
        subtitle ? el("p", { cls: "page-sub" }, subtitle) : null
      ),
      el("div", { cls: "icon-actions" }, actions)
    );
  }

  function renderTabbar() {
    tabbarEl.hidden = false;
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
              onclick: function () {
                S.tab = tb.id;
                render();
                window.scrollTo(0, 0);
              }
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
    var activeCard = null;
    var nextCard = null;

    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.start_min <= nowM && nowM < c.end_min) {
        activeCard = c;
        break;
      }
      if (c.start_min > nowM && !nextCard) {
        nextCard = c;
      }
    }

    if (activeCard) {
      var rem = activeCard.end_min - nowM;
      return el(
        "section",
        { cls: "hero-card cat-" + activeCard.category },
        el("div", { cls: "hero-eyebrow" }, t("nowLeft", { d: fmtDuration(rem) })),
        el("h2", { cls: "hero-title" }, activeCard.display_title),
        el("div", { cls: "hero-meta" }, activeCard.start + "–" + activeCard.end + (activeCard.venue ? " · " + activeCard.venue : ""))
      );
    }

    if (nextCard) {
      var wait = nextCard.start_min - nowM;
      return el(
        "section",
        { cls: "hero-card cat-" + nextCard.category },
        el("div", { cls: "hero-eyebrow" }, t("upNextIn", { d: fmtDuration(wait) })),
        el("h2", { cls: "hero-title" }, nextCard.display_title),
        el("div", { cls: "hero-meta" }, nextCard.start + "–" + nextCard.end + (nextCard.venue ? " · " + nextCard.venue : ""))
      );
    }

    var currentFree = (freeSlots || [])[0];
    return el(
      "section",
      { cls: "hero-card cat-free" },
      el("div", { cls: "hero-eyebrow" }, t("recWindow")),
      el("h2", { cls: "hero-title" }, t("freeRest")),
      el("div", { cls: "hero-meta" }, currentFree ? t("openWindow", { s: currentFree.start, e: currentFree.end }) : t("noMoreToday"))
    );
  }

  function renderBlockCard(card) {
    var isOpen = !!S.openCards[card.id];
    var badges = [];
    if (card.venue) {
      badges.push(el("span", { cls: "badge " + (card.category === "match" ? "red" : "blue") }, card.venue));
    }
    if (card.count > 1) {
      badges.push(el("span", { cls: "badge" }, t("itemsCount", { n: card.count })));
    }

    return el(
      "div",
      { cls: "block-card cat-" + card.category + (isOpen ? " open" : "") },
      el(
        "button",
        {
          type: "button",
          cls: "block-header",
          onclick: function () {
            if (card.count === 1) {
              openEventSheet(card.items[0]);
            } else {
              S.openCards[card.id] = !isOpen;
              render();
            }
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
              var timeText = (ev.start || "") + (ev.end ? "–" + ev.end : "");
              var notesParts = [];
              if (ev.meet && ev.meet !== ev.start) notesParts.push(t("meetAt", { t: ev.meet }));
              if (ev.notes) notesParts.push(ev.notes);
              return el(
                "button",
                {
                  type: "button",
                  cls: "sub-event",
                  onclick: function () { openEventSheet(ev); }
                },
                el("span", { cls: "sub-time" }, timeText),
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
          var endSuggest = toHhmm(Math.min(toMin(fw.end), toMin(fw.start) + 60));
          openEventSheet({
            isNew: true,
            date: dayIso,
            start: fw.start,
            end: endSuggest,
            title: "",
            notes: ""
          });
        }
      },
      el(
        "div",
        { cls: "free-main" },
        el("span", { cls: "free-time" }, t("freeLabel") + " · " + fw.start + "–" + fw.end),
        fw.note ? el("span", { cls: "free-note" }, fw.note) : null
      ),
      el("span", { cls: "free-dur" }, "+ " + fmtDuration(fw.minutes))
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
        "aria-label": t("newEntry"),
        onclick: function () {
          openEventSheet({ isNew: true, date: dayIso, start: "15:00", end: "16:00", title: "", notes: "" });
        }
      },
      icon("plus")
    );

    var nodes = [
      renderTopBar(relativeDayTitle(dayIso), fmtLongDate(dayIso), [addBtn])
    ];

    if (S.offline) {
      nodes.push(el("div", { cls: "banner warn" }, t("offline")));
    }

    nodes.push(
      el(
        "div",
        { cls: "stepper" },
        el("button", { type: "button", cls: "stepper-btn", "aria-label": "Prev", onclick: function () { S.day = addDays(dayIso, -1); render(); } }, icon("left")),
        el(
          "button",
          {
            type: "button",
            cls: "stepper-center",
            onclick: function () { S.day = todayIso(); render(); }
          },
          el("span", { cls: "stepper-label" }, fmtLongDate(dayIso)),
          dayIso !== todayIso()
            ? el("span", { cls: "stepper-sub" }, t("jumpToday"))
            : el("span", { cls: "stepper-sub" }, t("cw") + " " + isoWeekNumber(dayIso))
        ),
        el("button", { type: "button", cls: "stepper-btn", "aria-label": "Next", onclick: function () { S.day = addDays(dayIso, 1); render(); } }, icon("right"))
      )
    );

    var hero = buildHeroCard(dayIso, cards, freeSlots);
    if (hero) nodes.push(hero);

    var combined = [];
    cards.forEach(function (c) {
      combined.push({ sort: c.start_min, node: renderBlockCard(c) });
    });
    freeSlots.forEach(function (fw) {
      combined.push({ sort: toMin(fw.start) + 0.1, node: renderFreeSlot(dayIso, fw) });
    });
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
            el("button", {
              type: "button",
              cls: "text-btn",
              onclick: function () { S.tab = "plan"; render(); }
            }, t("uploadLink"))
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
            {
              type: "button",
              cls: "text-btn",
              onclick: function () { S.showHidden = !S.showHidden; render(); }
            },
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
        el(
          "button",
          {
            type: "button",
            cls: "text-btn",
            onclick: function () { openTodoSheet({ isNew: true, text: "", date: dayIso }); }
          },
          t("newTodoBtn")
        )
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
                  onclick: function () {
                    api("todos/" + td.id, "PATCH", { done: !td.done })
                      .then(function () { refreshState(true); })
                      .catch(function (err) { showToast(err.message); });
                  }
                },
                icon("check")
              ),
              el(
                "button",
                {
                  type: "button",
                  cls: "todo-text-btn",
                  onclick: function () { openTodoSheet(td); }
                },
                td.text
              ),
              td.date ? el("span", { cls: "todo-due" }, relativeDayTitle(td.date)) : null
            );
          })
        )
      );
    }

    viewEl.textContent = "";
    appendChildSafe(viewEl, nodes);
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
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot club" }), t("clubLoad"), el("strong", null, fmtDuration(stats.club_minutes))),
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot personal" }), t("persLoad"), el("strong", null, fmtDuration(stats.personal_minutes))),
        el("div", { cls: "load-stat" }, el("span", { cls: "load-dot free" }), t("freeLoad"), el("strong", null, fmtDuration(stats.free_minutes)))
      )
    );
  }

  function renderWeekGrid(mondayIso) {
    var tr = dict();
    var startHour = Math.min(8, Math.floor(toMin(S.data.settings.day_start) / 60));
    var endHour = Math.max(21, Math.ceil(toMin(S.data.settings.day_end) / 60));
    var spanMin = (endHour - startHour) * 60;

    var headCells = [el("div", null)];
    var cols = [];
    var hourCol = el("div", { cls: "grid-hours" });
    for (var h = startHour; h <= endHour; h += 2) {
      var topPct = (((h - startHour) * 60) / spanMin) * 100;
      hourCol.appendChild(el("div", { cls: "grid-hour-lbl", style: { top: topPct + "%" } }, pad2(h)));
    }
    cols.push(hourCol);

    for (var i = 0; i < 7; i++) {
      (function (idx) {
        var dIso = addDays(mondayIso, idx);
        var dObj = parseIsoDate(dIso);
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

    return el(
      "div",
      { cls: "grid-wrap" },
      el("div", { cls: "grid-head" }, headCells),
      el("div", { cls: "grid-body" }, cols)
    );
  }

  function renderWeekView() {
    var tr = dict();
    var mon = S.weekMonday || mondayOf(todayIso());
    var sun = addDays(mon, 6);
    var cw = isoWeekNumber(mon);
    var stats = S.data.week_stats && S.data.week_stats[mon];

    var icsBtn = el(
      "a",
      {
        href: "/api/calendar.ics",
        cls: "icon-btn",
        title: t("downloadIcs"),
        "aria-label": t("downloadIcs")
      },
      icon("cal")
    );

    var toggle = el(
      "div",
      { cls: "segmented" },
      el("button", { type: "button", cls: "seg-btn" + (S.weekMode === "list" ? " active" : ""), onclick: function () { S.weekMode = "list"; render(); } }, t("listMode")),
      el("button", { type: "button", cls: "seg-btn" + (S.weekMode === "grid" ? " active" : ""), onclick: function () { S.weekMode = "grid"; render(); } }, t("gridMode"))
    );

    var d1 = parseIsoDate(mon);
    var d2 = parseIsoDate(sun);
    var rangeLabel = d1.getDate() + " " + tr.months[d1.getMonth()].slice(0, 3) + " – " + d2.getDate() + " " + tr.months[d2.getMonth()].slice(0, 3);

    var nodes = [
      renderTopBar(t("cw") + " " + cw, rangeLabel, [icsBtn]),
      el(
        "div",
        { cls: "stepper" },
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.weekMonday = addDays(mon, -7); render(); } }, icon("left")),
        el("div", { cls: "stepper-center" }, toggle),
        el("button", { type: "button", cls: "stepper-btn", onclick: function () { S.weekMonday = addDays(mon, 7); render(); } }, icon("right"))
      )
    ];

    var loadCard = renderWeeklyLoadCard(stats);
    if (loadCard) nodes.push(loadCard);

    if (S.weekMode === "grid") {
      nodes.push(renderWeekGrid(mon));
    } else {
      var rows = [];
      for (var i = 0; i < 7; i++) {
        (function (idx) {
          var dIso = addDays(mon, idx);
          var dObj = parseIsoDate(dIso);
          var cards = (S.data.blocks && S.data.blocks[dIso]) || [];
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
                el(
                  "div",
                  { cls: "day-row-name" },
                  tr.days[idx],
                  el("span", { cls: "day-row-date" }, dObj.getDate() + "." + (dObj.getMonth() + 1) + ".")
                ),
                freeFrom === "all day"
                  ? el("span", { cls: "badge green" }, t("clubOff"))
                  : freeFrom
                  ? el("span", { cls: "badge green" }, t("freeFrom", { t: freeFrom }))
                  : null
              ),
              cards.length
                ? el(
                    "div",
                    { cls: "day-pills" },
                    cards.map(function (c) {
                      return el("span", { cls: "event-pill cat-" + c.category }, c.start + " " + c.display_title);
                    })
                  )
                : el("span", { style: { "font-size": "13px", color: "var(--ink-subtle)" } }, t("noEntries"))
            )
          );
        })(i);
      }
      nodes.push(el("div", { cls: "week-list" }, rows));
    }

    viewEl.textContent = "";
    appendChildSafe(viewEl, nodes);
  }

  // ------------------------------------------------------------------
  // Trilingual Rule-Based Chat View
  // ------------------------------------------------------------------
  function sendChatMessage(text) {
    var msg = (text || "").trim();
    if (!msg) return;
    S.chatLog.push({ role: "user", text: msg });
    render();
    api("chat", "POST", { text: msg })
      .then(function (reply) {
        S.chatLog.push({ role: "bot", reply: reply });
        refreshState(true);
      })
      .catch(function (err) {
        S.chatLog.push({ role: "bot", reply: { text: err.message } });
        render();
      });
  }

  function handleChatAction(btn, entry) {
    if (btn.action === "create_event") {
      api("events", "POST", btn.event)
        .then(function (ev) {
          entry.reply.buttons = [];
          entry.reply.text = ev.title + " (" + ev.start + "–" + ev.end + ")";
          entry.reply.undo = { kind: "event", id: ev.id };
          refreshState(true);
        })
        .catch(function (err) { showToast(err.message); });
    } else if (btn.action === "delete_event") {
      api("events/" + btn.id, "DELETE")
        .then(function () {
          entry.reply.buttons = [];
          entry.reply.text = t("deleted");
          refreshState(true);
        })
        .catch(function (err) { showToast(err.message); });
    }
  }

  function handleUndo(undoObj, entry) {
    var path =
      undoObj.kind === "series"
        ? "events/series/" + undoObj.id
        : undoObj.kind === "todo"
        ? "todos/" + undoObj.id
        : "events/" + undoObj.id;
    api(path, "DELETE")
      .then(function () {
        entry.reply.undo = null;
        entry.reply.text = t("undone");
        refreshState(true);
      })
      .catch(function (err) { showToast(err.message); });
  }

  function renderChatView() {
    var clearBtn = S.chatLog.length
      ? [
          el(
            "button",
            {
              type: "button",
              cls: "icon-btn",
              onclick: function () { S.chatLog = []; render(); }
            },
            icon("trash")
          )
        ]
      : [];

    var examples = dict().examples;
    var inputEl = el("input", {
      type: "text",
      cls: "chat-input",
      placeholder: t("chatPlaceholder")
    });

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
      el("button", { type: "submit", cls: "icon-btn primary", "aria-label": "Send" }, icon("send"))
    );

    var streamNodes = S.chatLog.map(function (entry) {
      if (entry.role === "user") {
        return el("div", { cls: "bubble user" }, entry.text);
      }
      var r = entry.reply || {};
      var cards = [];
      (r.events || []).forEach(function (e) {
        cards.push(
          el(
            "div",
            { cls: "mini-card" },
            el("strong", null, (e.day ? e.day + " · " : "") + e.title),
            el("span", null, e.time)
          )
        );
      });
      (r.free || []).forEach(function (fw) {
        cards.push(
          el(
            "div",
            { cls: "mini-card" },
            el("strong", { style: { color: "var(--green)" } }, fw.start + "–" + fw.end),
            el("span", null, fmtDuration(fw.minutes) + (fw.note ? " · " + fw.note : ""))
          )
        );
      });
      if (r.todo) {
        cards.push(el("div", { cls: "mini-card" }, el("strong", null, "✓ " + r.todo)));
      }

      var actionBtns = [];
      (r.buttons || []).forEach(function (b, bIdx) {
        actionBtns.push(
          el(
            "button",
            {
              type: "button",
              cls: "action-pill" + (bIdx > 0 ? " secondary" : ""),
              onclick: function () { handleChatAction(b, entry); }
            },
            b.label
          )
        );
      });
      if (r.undo) {
        actionBtns.push(
          el(
            "button",
            {
              type: "button",
              cls: "action-pill secondary",
              onclick: function () { handleUndo(r.undo, entry); }
            },
            t("undo")
          )
        );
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
    appendChildSafe(viewEl, [
      renderTopBar(t("quickAddTitle"), t("quickAddSub"), clearBtn),
      el(
        "div",
        { cls: "chips" },
        examples.map(function (ex) {
          return el("button", { type: "button", cls: "chip", onclick: function () { sendChatMessage(ex); } }, ex);
        })
      ),
      streamNodes.length ? el("div", { cls: "chat-stream" }, streamNodes) : null,
      form
    ]);
  }

  // ------------------------------------------------------------------
  // Weekly PDF Plan Upload & Review View
  // ------------------------------------------------------------------
  function renderPlanReview(draft) {
    var tr = dict();
    var nodes = [
      renderTopBar(t("reviewTitle", { cw: draft.iso_week }), draft.filename || "PDF"),
      draft.replaces_existing
        ? el("div", { cls: "banner info" }, t("replacesInfo", { cw: draft.iso_week }))
        : null
    ];

    (draft.warnings || []).forEach(function (w) {
      nodes.push(el("div", { cls: "banner warn" }, w));
    });

    if (draft.removed_events && draft.removed_events.length) {
      nodes.push(
        el(
          "div",
          { cls: "banner warn" },
          "− " + draft.removed_events.map(function (e) { return e.title; }).join(", ")
        )
      );
    }

    for (var i = 0; i < 7; i++) {
      (function (idx) {
        var dIso = addDays(draft.monday, idx);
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
              {
                type: "button",
                cls: "block-header",
                onclick: function () { S.openReviewDays[dIso] = !isOpen; render(); }
              },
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
                        onchange: function (chg) {
                          ev.hidden = !chg.target.checked;
                          render();
                        }
                      }),
                      el(
                        "div",
                        { style: { flex: "1", "min-width": "0" } },
                        el(
                          "div",
                          { style: { "font-weight": "600" } },
                          (ev.start ? ev.start + (ev.end ? "–" + ev.end : "") + " · " : "— · ") + ev.title
                        ),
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
          api("plan/commit", "POST", {
            monday: draft.monday,
            season: draft.season,
            filename: draft.filename,
            events: draft.events
          })
            .then(function () {
              var targetMon = draft.monday;
              S.draftPlan = null;
              S.openReviewDays = {};
              S.weekMonday = targetMon;
              S.tab = "week";
              refreshState();
            })
            .catch(function (err) {
              saveBtn.disabled = false;
              showToast(err.message);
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
    appendChildSafe(viewEl, nodes);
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
        var fd = new FormData();
        fd.append("file", f);
        showToast(t("readingPdf"));
        api("plan/parse", "POST", fd)
          .then(function (parsed) {
            S.draftPlan = parsed;
            S.openReviewDays = {};
            render();
          })
          .catch(function (err) {
            showToast(err.message);
            fileInput.value = "";
          });
      }
    });

    var plans = (S.data && S.data.plans) || [];
    var nodes = [
      renderTopBar(t("planTitle"), t("planSub")),
      el(
        "div",
        { cls: "upload-box" },
        fileInput,
        el("p", { style: { "margin": "0 0 14px", color: "var(--ink-muted)" } }, t("planHint")),
        el(
          "button",
          { type: "button", cls: "btn-primary", onclick: function () { fileInput.click(); } },
          icon("plan"),
          t("selectPdf")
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
                    onclick: function () {
                      S.weekMonday = p.monday;
                      S.tab = "week";
                      render();
                    }
                  },
                  el("div", { cls: "block-time" }, p.monday + " · " + p.visible_count),
                  el("div", { cls: "block-title" }, t("cw") + " " + p.iso_week + " / " + p.iso_year + (p.season ? " (" + p.season + ")" : ""))
                ),
                el(
                  "button",
                  {
                    type: "button",
                    cls: "icon-btn",
                    onclick: function () {
                      api("plan/" + p.id, "DELETE")
                        .then(function () { refreshState(); })
                        .catch(function (err) { showToast(err.message); });
                    }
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
    appendChildSafe(viewEl, nodes);
  }

  // ------------------------------------------------------------------
  // Bottom Sheets: Event, To-do, Settings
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
          var body = {
            title: titleIn.value,
            date: dateIn.value,
            start: startIn.value || null,
            end: endIn.value || null,
            notes: notesIn.value
          };
          var req = isNew ? api("events", "POST", body) : api("events/" + ev.id, "PATCH", body);
          req
            .then(function () {
              closeSheet();
              refreshState();
            })
            .catch(function (err) { showToast(err.message); });
        }
      },
      el("div", { cls: "field" }, el("label", null, t("titleLbl")), titleIn),
      el("div", { cls: "field" }, el("label", null, t("dateLbl")), dateIn),
      el(
        "div",
        { cls: "field-row" },
        el("div", { cls: "field" }, el("label", null, t("startLbl")), startIn),
        el("div", { cls: "field" }, el("label", null, t("endLbl")), endIn)
      ),
      el("div", { cls: "field" }, el("label", null, t("notesLbl")), notesIn),
      el("button", { type: "submit", cls: "btn-primary" }, isNew ? t("addEntryBtn") : t("saveChangesBtn")),
      !isNew && isPersonal
        ? el(
            "button",
            {
              type: "button",
              cls: "btn-danger",
              style: { "margin-top": "8px" },
              onclick: function () {
                api("events/" + ev.id, "DELETE")
                  .then(function () {
                    closeSheet();
                    refreshState();
                  })
                  .catch(function (err) { showToast(err.message); });
              }
            },
            t("delEntryBtn")
          )
        : null,
      !isNew && !isPersonal
        ? el(
            "button",
            {
              type: "button",
              cls: "btn-secondary",
              style: { "margin-top": "8px" },
              onclick: function () {
                api("events/" + ev.id, "PATCH", { hidden: !ev.hidden })
                  .then(function () {
                    closeSheet();
                    refreshState();
                  })
                  .catch(function (err) { showToast(err.message); });
              }
            },
            ev.hidden ? t("unmuteClub") : t("muteClub")
          )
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
          var body = { text: textIn.value, date: dateIn.value || null };
          var req = isNew ? api("todos", "POST", body) : api("todos/" + td.id, "PATCH", body);
          req
            .then(function () {
              closeSheet();
              refreshState();
            })
            .catch(function (err) { showToast(err.message); });
        }
      },
      el("div", { cls: "field" }, el("label", null, t("taskLbl")), textIn),
      el("div", { cls: "field" }, el("label", null, t("dueLbl")), dateIn),
      el("button", { type: "submit", cls: "btn-primary" }, isNew ? t("addTodoBtn") : t("saveTodoBtn")),
      !isNew
        ? el(
            "button",
            {
              type: "button",
              cls: "btn-danger",
              style: { "margin-top": "8px" },
              onclick: function () {
                api("todos/" + td.id, "DELETE")
                  .then(function () {
                    closeSheet();
                    refreshState();
                  })
                  .catch(function (err) { showToast(err.message); });
              }
            },
            t("delTodoBtn")
          )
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
            icon: "/static/icon-192.png",
            badge: "/static/icon-192.png",
            tag: item.tag || "moebius"
          });
        }).catch(function () {
          try { new Notification(item.title, { body: item.body || "", icon: "/static/icon-192.png" }); } catch (e) {}
        });
      } else {
        try { new Notification(item.title, { body: item.body || "", icon: "/static/icon-192.png" }); } catch (e) {}
      }
    } else {
      showToast(item.title + (item.body ? " — " + item.body : ""));
    }
  }

  function pollLocalNotifications() {
    if (S.offline || !S.data) return;
    api("notifications/pending")
      .then(function (res) {
        (res.notifications || []).forEach(displayLocalNotification);
      })
      .catch(function () {});
  }

  function enableLocalNotifications() {
    if (!("Notification" in window)) {
      showToast("Browser notifications unsupported; in-app alerts active.");
      return;
    }
    Notification.requestPermission().then(function (perm) {
      if (perm === "granted") {
        showToast("100% local notifications active.");
        render();
      }
    });
  }

  function openSettingsSheet() {
    var cfg = S.data.settings;
    var langOpts = [
      { code: "en", name: "English" },
      { code: "de", name: "Deutsch" },
      { code: "it", name: "Italiano" }
    ];
    var langSel = el(
      "select",
      null,
      langOpts.map(function (o) {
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

    var form = el(
      "form",
      {
        onsubmit: function (e) {
          e.preventDefault();
          var updated = {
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
          };
          api("settings", "PUT", updated)
            .then(function () {
              applyThemeAndLang(updated.theme, updated.language);
              closeSheet();
              refreshState();
            })
            .catch(function (err) { showToast(err.message); });
        }
      },
      el("div", { cls: "field" }, el("label", null, t("langLabel")), langSel),
      el("div", { cls: "field" }, el("label", null, t("themeLabel")), themeSel),
      el(
        "div",
        { cls: "field-row" },
        el("div", { cls: "field" }, el("label", null, t("dayStart")), startIn),
        el("div", { cls: "field" }, el("label", null, t("dayEnd")), endIn)
      ),
      el(
        "div",
        { cls: "field-row" },
        el("div", { cls: "field" }, el("label", null, t("minFree")), minFreeIn),
        el("div", { cls: "field" }, el("label", null, t("defTrain")), trainDurIn)
      ),
      el("div", { cls: "toggle-row" }, el("span", null, t("enableSched")), notifyOnIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("notifyBlock")), pushBlockIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("notifyEach")), pushEachIn),
      el(
        "div",
        { cls: "field-row", style: { "margin-top": "12px" } },
        el("div", { cls: "field" }, el("label", null, t("clubLead")), leadClubIn),
        el("div", { cls: "field" }, el("label", null, t("persLead")), leadPersIn)
      ),
      el("div", { cls: "toggle-row" }, el("span", null, t("evePreview")), eveOnIn),
      el("div", { cls: "field", style: { "margin-top": "8px" } }, el("label", null, t("eveTime")), eveTimeIn),
      el("div", { cls: "toggle-row" }, el("span", null, t("sunRemind")), upOnIn),
      el("div", { cls: "field", style: { "margin-top": "8px" } }, el("label", null, t("sunTime")), upTimeIn),
      el("button", { type: "submit", cls: "btn-primary", style: { "margin-top": "8px" } }, t("saveSettings")),
      el(
        "div",
        { style: { "margin-top": "14px", display: "flex", "flex-direction": "column", gap: "8px" } },
        el("button", { type: "button", cls: "btn-secondary", onclick: enableLocalNotifications }, t("allowBrowserNotif")),
        el(
          "button",
          {
            type: "button",
            cls: "btn-secondary",
            onclick: function () {
              api("notifications/test", "POST")
                .then(function () { pollLocalNotifications(); })
                .catch(function (err) { showToast(err.message); });
            }
          },
          t("testNotif")
        ),
        el("a", { href: "/api/calendar.ics", cls: "btn-secondary", style: { "text-decoration": "none" } }, t("downloadIcs")),
        S.me && !S.me.local
          ? el(
              "button",
              {
                type: "button",
                cls: "btn-danger",
                onclick: function () {
                  api("auth/logout", "POST").then(function () {
                    closeSheet();
                    renderLogin();
                  });
                }
              },
              t("signOut") + " (" + S.me.username + ")"
            )
          : null
      )
    );

    openSheet(t("settingsTitle"), form);
  }

  // ------------------------------------------------------------------
  // Main Render & Initialization
  // ------------------------------------------------------------------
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
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    }
    api("me")
      .then(function (me) {
        S.me = me;
        if (!me.authenticated) {
          renderLogin();
          return;
        }
        refreshState();
      })
      .catch(function () {
        refreshState();
      });

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && S.data && !isUserTyping()) {
        refreshState(true);
      }
    });
    setInterval(function () {
      if (S.data) {
        pollLocalNotifications();
        if (!document.hidden && !isUserTyping()) {
          render();
        }
      }
    }, 30000);
  }

  boot();
})();
