/* möbius Serverless Domain Engine (100% Client-Side Schedule, Trilingual Chat, iCal & Reminders).
 * Single Source of Truth for UI block cards, free windows, weekly workload, EN/DE/IT NLP, and .ics export. */
(function (root) {
  "use strict";

  var DEFAULT_DURATIONS = {
    training: 90, team: 45, meal: 45, travel: 240, club: 60,
    u23: 120, match: 120, individual: 60, off: 60, personal: 60
  };

  var CATEGORY_RANK = {
    match: 9, training: 8, individual: 7, personal: 6, club: 5,
    u23: 4, travel: 3, team: 2, meal: 1, off: 0
  };

  var BLOCK_GAP_MINUTES = 30;
  var AWAY_RE = /\((?:a|away|t|trasferta)\)|\baway\b|\bauswärts\b|\btrasferta\b/i;
  var HOME_RE = /\((?:h|home|c|casa)\)|\bhome\b|\bheim\b|\bcasa\b/i;
  var DEPART_RE = /abfahrt|abflug|anreise|depart|departure|flight|bus\b|partenza|volo|trasferta/i;

  function pad2(n) { return (n < 10 ? "0" : "") + n; }

  function parseIso(iso) {
    var p = iso.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0);
  }

  function toIso(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function addDays(iso, delta) {
    var d = parseIso(iso);
    d.setDate(d.getDate() + delta);
    return toIso(d);
  }

  function weekdayIndex(iso) {
    return (parseIso(iso).getDay() + 6) % 7;
  }

  function mondayOf(iso) {
    return addDays(iso, -weekdayIndex(iso));
  }

  function isoWeekAndYear(iso) {
    var thu = parseIso(addDays(mondayOf(iso), 3));
    var isoYear = thu.getFullYear();
    var jan4 = new Date(isoYear, 0, 4, 12);
    var firstThu = parseIso(addDays(mondayOf(toIso(jan4)), 3));
    var week = 1 + Math.round((thu - firstThu) / 604800000);
    return { week: week, year: isoYear };
  }

  function toMinutes(hhmm) {
    var p = hhmm.split(":");
    return (+p[0]) * 60 + (+p[1]);
  }

  function toHhmm(m) {
    var c = Math.max(0, Math.min(Math.round(m), 1439));
    return pad2(Math.floor(c / 60)) + ":" + pad2(c % 60);
  }

  function formatDuration(minutes) {
    var m = Math.max(0, Math.round(minutes));
    var h = Math.floor(m / 60);
    var r = m % 60;
    if (!h) return r + " min";
    return r ? (h + "h " + r + "m") : (h + "h");
  }

  function defaultDuration(category, title, trainingDuration) {
    var low = (title || "").toLowerCase();
    var td = trainingDuration || 90;
    if (category === "training") return td;
    if (category === "team" && !/besprechung|meeting|video|briefing|analysis|analyse|riunione|analisi/.test(low)) return 30;
    if (category === "meal" && /brunch/.test(low)) return 60;
    if (category === "club" && /versammlung|assembly|assemblea/.test(low)) return 120;
    if (category === "club" && /pressekonferenz|press|conferenza\s+stampa/.test(low)) return 45;
    return DEFAULT_DURATIONS[category] || 60;
  }

  function fillEndTimes(events, trainingDuration) {
    var byDay = {};
    events.forEach(function (ev) {
      if (!byDay[ev.date]) byDay[ev.date] = [];
      byDay[ev.date].push(ev);
    });
    Object.keys(byDay).forEach(function (day) {
      var timed = byDay[day]
        .filter(function (e) { return !!e.start; })
        .sort(function (a, b) { return toMinutes(a.start) - toMinutes(b.start); });
      timed.forEach(function (ev, idx) {
        if (ev.end) {
          if (ev.end_estimated === undefined) ev.end_estimated = false;
          return;
        }
        var s = toMinutes(ev.start);
        var e = s + defaultDuration(ev.category || "team", ev.title || "", trainingDuration);
        for (var j = idx + 1; j < timed.length; j++) {
          var ns = toMinutes(timed[j].start);
          if (ns > s) {
            e = Math.min(e, ns);
            break;
          }
        }
        ev.end = toHhmm(e);
        ev.end_estimated = true;
      });
    });
    return events;
  }

  function effectiveStart(ev) {
    var s = toMinutes(ev.start);
    if (ev.meet) s = Math.min(s, toMinutes(ev.meet));
    return s;
  }

  function effectiveEnd(ev) {
    var s = toMinutes(ev.start);
    var e = ev.end ? toMinutes(ev.end) : s + 60;
    return e > s ? e : 1440;
  }

  function visibleEvents(events, dateStr) {
    return events
      .filter(function (e) {
        return e.start && !e.hidden && (!dateStr || e.date === dateStr);
      })
      .sort(function (a, b) {
        return effectiveStart(a) - effectiveStart(b) || effectiveEnd(a) - effectiveEnd(b);
      });
  }

  function matchVenueBadge(ev) {
    if (ev.category !== "match") return "";
    var t = ev.title || "";
    if (AWAY_RE.test(t)) return "Away";
    if (HOME_RE.test(t)) return "Home";
    return "";
  }

  function cleanDisplayTitle(ev) {
    var t = ev.title || "";
    if (ev.category === "match") {
      return t.replace(/\s*\((?:a|h|away|home|t|c|trasferta|casa)\)\s*$/i, "").trim();
    }
    return t;
  }

  function dominantEvent(items) {
    var best = items[0];
    for (var i = 1; i < items.length; i++) {
      if ((CATEGORY_RANK[items[i].category] || 0) > (CATEGORY_RANK[best.category] || 0)) {
        best = items[i];
      }
    }
    return best;
  }

  function buildCards(events, dateStr, minFreeMinutes) {
    var minFree = minFreeMinutes || 45;
    var dayItems = visibleEvents(events, dateStr);
    var whistle = 0;
    dayItems.forEach(function (e) {
      if (e.category === "match") whistle = Math.max(whistle, effectiveEnd(e));
    });
    var maxGap = Math.min(BLOCK_GAP_MINUTES, Math.max(0, minFree - 1));

    var rawGroups = [];
    var lastClub = null;

    dayItems.forEach(function (ev) {
      var s = effectiveStart(ev);
      var e = effectiveEnd(ev);
      var solo = ev.category === "personal" || ev.category === "u23" || ev.source === "personal";

      if (
        !solo &&
        lastClub &&
        (s < whistle || (s - lastClub.end <= maxGap && ev.category !== "travel"))
      ) {
        lastClub.items.push(ev);
        lastClub.end = Math.max(lastClub.end, e);
        return;
      }

      var grp = { start: s, end: e, items: [ev] };
      rawGroups.push(grp);
      if (!solo) lastClub = grp;
    });

    return rawGroups.map(function (g) {
      var lead = dominantEvent(g.items);
      return {
        id: g.items[0].id || (dateStr + "-" + g.start),
        date: dateStr,
        start: toHhmm(g.start),
        end: toHhmm(g.end),
        start_min: g.start,
        end_min: g.end,
        duration_min: Math.max(0, g.end - g.start),
        category: lead.category || "team",
        source: lead.source || "plan",
        title: lead.title || "",
        display_title: cleanDisplayTitle(lead),
        venue: matchVenueBadge(lead),
        count: g.items.length,
        items: g.items
      };
    });
  }

  function occupiedBlocks(events, dateStr, mergeGap) {
    var gap = mergeGap !== undefined ? mergeGap : BLOCK_GAP_MINUTES;
    var dayItems = visibleEvents(events, dateStr);
    var matches = dayItems.filter(function (e) { return e.category === "match"; });
    var preMatch = [];
    if (matches.length) {
      var matchEnd = Math.max.apply(null, matches.map(effectiveEnd));
      preMatch = dayItems.filter(function (e) { return e.source !== "personal" && effectiveStart(e) < matchEnd; });
    }
    var parts = [];
    if (preMatch.length) {
      parts.push({
        start: Math.min.apply(null, preMatch.map(effectiveStart)),
        end: Math.max.apply(null, preMatch.map(effectiveEnd)),
        items: preMatch.slice()
      });
    }
    dayItems.forEach(function (ev) {
      if (preMatch.indexOf(ev) !== -1) return;
      parts.push({ start: effectiveStart(ev), end: effectiveEnd(ev), items: [ev] });
    });
    parts.sort(function (a, b) { return a.start - b.start || a.end - b.end; });

    var merged = [];
    parts.forEach(function (p) {
      var last = merged[merged.length - 1];
      if (last && p.start - last.end < gap) {
        last.end = Math.max(last.end, p.end);
        last.items = last.items.concat(p.items);
      } else {
        merged.push({ start: p.start, end: p.end, items: p.items.slice() });
      }
    });
    return merged;
  }

  function freeWindows(events, dateStr, dayStart, dayEnd, minFree, afterMin) {
    var low = toMinutes(dayStart || "08:00");
    var high = toMinutes(dayEnd || "22:00");
    var minDur = minFree || 45;
    if (afterMin !== null && afterMin !== undefined) {
      low = Math.max(low, Math.floor((afterMin + 4) / 5) * 5);
    }

    var gaps = [];
    var cursor = low;
    occupiedBlocks(events, dateStr, 1).forEach(function (b) {
      if (b.start - cursor >= minDur && cursor < high) {
        gaps.push([cursor, Math.min(b.start, high)]);
      }
      cursor = Math.max(cursor, b.end);
    });
    if (high - cursor >= minDur) {
      gaps.push([cursor, high]);
    }

    var dayTimed = visibleEvents(events, dateStr);
    var awayEnds = dayTimed
      .filter(function (e) { return e.category === "match" && AWAY_RE.test(e.title || ""); })
      .map(effectiveEnd);
    var departures = dayTimed
      .filter(function (e) { return e.category === "travel" && DEPART_RE.test(e.title || ""); })
      .map(effectiveStart);
    var untimed = events.filter(function (e) {
      return e.date === dateStr && !e.start && !e.hidden && e.category !== "off";
    });

    var out = [];
    gaps.forEach(function (g) {
      var s = g[0], e = g[1];
      if (e - s < minDur) return;
      var note = "";
      if (awayEnds.some(function (x) { return s >= x; })) note = "Return travel not in plan";
      else if (departures.some(function (x) { return s >= x; })) note = "Away trip";

      var pending = [];
      untimed.forEach(function (u) {
        var fits = u.half_day === "morning" ? s < 780 : (u.half_day === "afternoon" ? e > 720 : true);
        if (fits && pending.indexOf(u.title) === -1) pending.push(u.title);
      });
      if (pending.length) {
        note = (note ? note + " · " : "") + "Unscheduled: " + pending.slice(0, 2).join(", ");
      }
      out.push({ start: toHhmm(s), end: toHhmm(e), minutes: e - s, note: note });
    });
    return out;
  }

  function clubFreeFrom(events, dateStr) {
    var clubTimed = visibleEvents(events, dateStr).filter(function (e) {
      return e.source !== "personal" && e.category !== "personal";
    });
    if (!clubTimed.length) return "all day";
    var lastEnd = Math.max.apply(null, clubTimed.map(effectiveEnd));
    return lastEnd >= 22 * 60 ? null : toHhmm(lastEnd);
  }

  function weekSummary(events, mondayIso, dayStart, dayEnd, minFree) {
    var clubMin = 0, persMin = 0, freeMin = 0, sessions = 0;
    var freeMap = {};
    for (var i = 0; i < 7; i++) {
      var dIso = addDays(mondayIso, i);
      visibleEvents(events, dIso).forEach(function (ev) {
        var dur = Math.max(0, effectiveEnd(ev) - effectiveStart(ev));
        if (ev.source === "personal" || ev.category === "personal") {
          persMin += dur;
        } else if (ev.category !== "off") {
          clubMin += dur;
          if (["training", "match", "individual", "u23"].indexOf(ev.category) !== -1) sessions++;
        }
      });
      freeWindows(events, dIso, dayStart, dayEnd, minFree).forEach(function (fw) {
        freeMin += fw.minutes;
      });
      freeMap[dIso] = clubFreeFrom(events, dIso);
    }
    return {
      monday: mondayIso,
      club_minutes: clubMin,
      personal_minutes: persMin,
      free_minutes: freeMin,
      sessions_count: sessions,
      free_from: freeMap
    };
  }

  function findConflicts(events, dateStr, start, end, excludeId) {
    var s = toMinutes(start);
    var e = toMinutes(end);
    if (e <= s) e = 1440;
    return visibleEvents(events, dateStr).filter(function (ev) {
      return ev.id !== excludeId && effectiveStart(ev) < e && effectiveEnd(ev) > s;
    });
  }

  function findSlot(events, dateStr, durationMin, afterMin, dayStart, dayEnd) {
    var slots = freeWindows(events, dateStr, dayStart, dayEnd, durationMin, afterMin);
    if (!slots.length) return null;
    var s = toMinutes(slots[0].start);
    return [slots[0].start, toHhmm(s + durationMin)];
  }

  // ==================================================================
  // Trilingual (EN · DE · IT) Deterministic Rule-Based Chat
  // ==================================================================

  var WEEKDAYS_BY_LANG = {
    en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    de: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],
    it: ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"]
  };

  var WEEKDAY_MAP = {
    monday: 0, mon: 0, montag: 0, mo: 0, "lunedì": 0, lunedi: 0, lun: 0,
    tuesday: 1, tue: 1, tues: 1, dienstag: 1, di: 1, "martedì": 1, martedi: 1, mar: 1,
    wednesday: 2, wed: 2, mittwoch: 2, mi: 2, "mercoledì": 2, mercoledi: 2, mer: 2,
    thursday: 3, thu: 3, thur: 3, thurs: 3, donnerstag: 3, "do": 3, "giovedì": 3, giovedi: 3, gio: 3,
    friday: 4, fri: 4, freitag: 4, fr: 4, "venerdì": 4, venerdi: 4, ven: 4,
    saturday: 5, sat: 5, samstag: 5, sa: 5, sabato: 5, sab: 5,
    sunday: 6, sun: 6, sonntag: 6, so: 6, domenica: 6, dom: 6
  };

  var MONTHS = {
    january: 1, januar: 1, gennaio: 1, jan: 1, gen: 1,
    february: 2, februar: 2, febbraio: 2, feb: 2,
    march: 3, "märz": 3, maerz: 3, marzo: 3, "mär": 3, mar: 3,
    april: 4, aprile: 4, apr: 4,
    may: 5, mai: 5, maggio: 5, mag: 5,
    june: 6, juni: 6, giugno: 6, jun: 6, giu: 6,
    july: 7, juli: 7, luglio: 7, jul: 7, lug: 7,
    august: 8, agosto: 8, aug: 8, ago: 8,
    september: 9, settembre: 9, sep: 9, sept: 9, set: 9, sett: 9,
    october: 10, oktober: 10, ottobre: 10, oct: 10, okt: 10, ott: 10,
    november: 11, novembre: 11, nov: 11,
    december: 12, dezember: 12, dicembre: 12, dec: 12, dez: 12, dic: 12
  };

  var NUM_WORDS = {
    one: 1, a: 1, an: 1, ein: 1, eine: 1, einer: 1, einen: 1, un: 1, uno: 1, una: 1,
    two: 2, zwei: 2, due: 2, three: 3, drei: 3, tre: 3, four: 4, vier: 4, quattro: 4,
    five: 5, "fünf": 5, cinque: 5, six: 6, sechs: 6, sei: 6, seven: 7, sieben: 7, sette: 7,
    eight: 8, acht: 8, otto: 8, nine: 9, neun: 9, nove: 9, ten: 10, zehn: 10, dieci: 10,
    eleven: 11, elf: 11, undici: 11, twelve: 12, "zwölf": 12, dodici: 12
  };

  var WD_FULL = "monday|tuesday|wednesday|thursday|friday|saturday|sunday|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|lunedì|lunedi|martedì|martedi|mercoledì|mercoledi|giovedì|giovedi|venerdì|venerdi|sabato|domenica";
  var WD_SHORT = "mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|mo|di|mi|do|fr|sa|so|lun|mar|mer|gio|ven|sab|dom";
  var NW_PAT = Object.keys(NUM_WORDS).sort(function (a, b) { return b.length - a.length; }).join("|");
  var MONTH_PAT = Object.keys(MONTHS).sort(function (a, b) { return b.length - a.length; }).join("|");

  var CHAT_TR = {
    en: {
      today: "today", tomorrow: "tomorrow", in2: "in 2 days", unscheduled: "unscheduled",
      empty_hint: 'Try e.g. "Tomorrow 10 to 11 run", "Morgen 10 bis 11 laufen", or "Domani dalle 10 alle 11 corsa".',
      no_free: "No free windows left {day}.", free_head: "{day} you are free:",
      not_found: "Nothing matching found in your calendar.",
      week_empty: "No events scheduled yet for CW {cw}.",
      week_head: "CW {cw} highlights (excluding check-ins & meals):",
      day_empty: "{day} has nothing scheduled.", day_head: "{day} on your schedule:",
      del_one: "Delete this personal entry?", del_many: "Which entry should I delete?",
      del_btn: "Delete {day} {time}", del_none: "No matching personal entry found. Club plan items can be hidden by tapping them.",
      recur_need_time: 'Please include a start time for recurring entries, e.g. "Every Tuesday 19:00 yoga".',
      recur_ok: "Scheduled every {wd} ({n} weeks):",
      daily_hint: 'For repeating entries, specify a weekday like "Every Tuesday 19:00 yoga".',
      what_add: 'What should I add? Try "Run tomorrow 10 to 11" or "Todo pack boots".',
      todo_dated: "Added to-do for {day}.", todo_plain: "Added to-do.",
      default_title: "Personal Entry", no_slot: "No {dur} free window available {day}.",
      slot_ask: "{s}–{e} is free {day}. Schedule it?", add_btn: "Add {s}–{e}",
      too_late: "That time is too close to midnight to schedule.",
      passed_ask: "{s} has already passed today. When did you mean?",
      tomorrow_btn: "Tomorrow {s}–{e}", today_anyway: "Log for today anyway",
      conflict: "Conflicts with {names}.", anyway_btn: "Schedule anyway", move_btn: "Move to {s}–{e}",
      scheduled: "Scheduled:", scheduled_for: "Scheduled for {day}:"
    },
    de: {
      today: "heute", tomorrow: "morgen", in2: "übermorgen", unscheduled: "ohne Uhrzeit",
      empty_hint: 'Schreib z. B. „Morgen 10 bis 11 Uhr laufen“ oder „Wann habe ich Donnerstag frei?“.',
      no_free: "{day} ist nichts mehr frei.", free_head: "{day} hast du frei:",
      not_found: "Dazu finde ich im Kalender nichts.",
      week_empty: "Für KW {cw} ist noch nichts im Kalender.",
      week_head: "KW {cw} (ohne Treffs und Essen):",
      day_empty: "{day} steht nichts im Kalender.", day_head: "{day} steht an:",
      del_one: "Soll ich diesen Eintrag löschen?", del_many: "Welchen Eintrag soll ich löschen?",
      del_btn: "{day} {time} löschen", del_none: "Keinen passenden eigenen Eintrag gefunden.",
      recur_need_time: 'Bitte gib eine Uhrzeit an, z. B. „Jeden Dienstag 19:00 Yoga“.',
      recur_ok: "Jeden {wd} eingetragen ({n} Wochen):",
      daily_hint: 'Bitte nenne einen Wochentag, z. B. „Jeden Dienstag 19:00 Yoga“.',
      what_add: 'Was soll ich eintragen? Z. B. „Laufen morgen 10 bis 11“.',
      todo_dated: "Als To-do für {day} notiert.", todo_plain: "Als To-do notiert.",
      default_title: "Eigener Termin", no_slot: "{day} ist kein Platz für {dur} frei.",
      slot_ask: "{s}–{e} ist {day} frei. Eintragen?", add_btn: "{s}–{e} eintragen",
      too_late: "So spät am Tag kann nichts mehr eingetragen werden.",
      passed_ask: "{s} Uhr ist heute schon vorbei. Wann meinst du?",
      tomorrow_btn: "Morgen {s}–{e}", today_anyway: "Heute nachtragen",
      conflict: "Überschneidet sich mit {names}.", anyway_btn: "Trotzdem eintragen", move_btn: "Auf {s}–{e} legen",
      scheduled: "Eingetragen:", scheduled_for: "Eingetragen für {day}:"
    },
    it: {
      today: "oggi", tomorrow: "domani", in2: "dopodomani", unscheduled: "senza orario",
      empty_hint: 'Prova ad es. "Domani dalle 10 alle 11 corsa" o "Quando sono libero giovedì?".',
      no_free: "Nessuna finestra libera {day}.", free_head: "{day} sei libero:",
      not_found: "Nessun impegno corrispondente trovato in calendario.",
      week_empty: "Nessun evento in calendario per la settimana {cw}.",
      week_head: "Settimana {cw} (esclusi ritrovi e pasti):",
      day_empty: "{day} non c'è nulla in programma.", day_head: "{day} in programma:",
      del_one: "Vuoi eliminare questo impegno personale?", del_many: "Quale impegno devo eliminare?",
      del_btn: "Elimina {day} {time}", del_none: "Nessun impegno personale trovato.",
      recur_need_time: 'Indica un orario per gli impegni ricorrenti, es. "Ogni martedì alle 19 yoga".',
      recur_ok: "Programmato ogni {wd} ({n} settimane):",
      daily_hint: 'Per le ripetizioni indica un giorno della settimana, es. "Ogni martedì alle 19 yoga".',
      what_add: 'Cosa devo aggiungere? Prova "Corsa domani dalle 10 alle 11".',
      todo_dated: "Promemoria aggiunto per {day}.", todo_plain: "Promemoria aggiunto.",
      default_title: "Impegno personale", no_slot: "Nessuna finestra libera di {dur} {day}.",
      slot_ask: "{s}–{e} è libero {day}. Programmare?", add_btn: "Aggiungi {s}–{e}",
      too_late: "Orario troppo vicino a mezzanotte per programmare.",
      passed_ask: "Le {s} sono già passate oggi. Quando intendevi?",
      tomorrow_btn: "Domani {s}–{e}", today_anyway: "Registra comunque per oggi",
      conflict: "In conflitto con {names}.", anyway_btn: "Programma comunque", move_btn: "Sposta a {s}–{e}",
      scheduled: "Programmato:", scheduled_for: "Programmato per {day}:"
    }
  };

  function tr(lang, key, vars) {
    var table = CHAT_TR[lang] || CHAT_TR.en;
    var s = table[key] || CHAT_TR.en[key] || key;
    if (vars) {
      for (var k in vars) s = s.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]);
    }
    return s;
  }

  function relDayLabel(targetIso, todayIsoStr, cap, lang) {
    var days = WEEKDAYS_BY_LANG[lang] || WEEKDAYS_BY_LANG.en;
    var diff = Math.round((parseIso(targetIso) - parseIso(todayIsoStr)) / 86400000);
    var txt;
    if (diff === 0) txt = tr(lang, "today");
    else if (diff === 1) txt = tr(lang, "tomorrow");
    else if (diff === 2) txt = tr(lang, "in2");
    else {
      var d = parseIso(targetIso);
      txt = days[weekdayIndex(targetIso)] + ", " + pad2(d.getDate()) + "." + pad2(d.getMonth() + 1) + ".";
    }
    return cap ? (txt.charAt(0).toUpperCase() + txt.slice(1)) : txt;
  }

  function describeEvent(ev, lang) {
    return {
      id: ev.id,
      title: ev.title,
      time: ev.start ? (ev.start + "–" + ev.end) : tr(lang, "unscheduled"),
      category: ev.category,
      date: ev.date
    };
  }

  function stripSpan(str, idx, len) {
    return str.slice(0, idx) + " " + str.slice(idx + len);
  }

  function extractRecurrence(text, todayStr) {
    var re = new RegExp("\\b(?:every|each|weekly(?:\\s+on)?|immer|jede[nrsm]?|wöchentlich(?:\\s+am)?|ogni|tutte\\s+le|tutti\\s+i)\\s+(" + WD_FULL + "|" + WD_SHORT + ")s?(?![A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù])", "i");
    var m = re.exec(text);
    if (!m) return { weeks: null, first: todayStr, rest: text };
    var tok = m[1].toLowerCase().replace(/s$/, "");
    var wd = WEEKDAY_MAP[tok];
    if (wd === undefined) return { weeks: null, first: todayStr, rest: text };
    var offset = (wd - weekdayIndex(todayStr) + 7) % 7;
    var first = addDays(todayStr, offset);
    var rest = stripSpan(text, m.index, m[0].length);
    var weeks = 4;
    var wm = /\b(?:for|für|per)\s+(\d)\s*(?:weeks?|wochen?|settiman[ea])\b/i.exec(rest);
    if (wm) {
      weeks = Math.max(2, Math.min(8, +wm[1]));
      rest = stripSpan(rest, wm.index, wm[0].length);
    }
    return { weeks: weeks, first: first, rest: rest };
  }

  function extractDate(text, todayStr) {
    var m;
    var todayObj = parseIso(todayStr);
    var curYear = todayObj.getFullYear();

    m = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text);
    if (m) {
      return { date: m[1] + "-" + m[2] + "-" + m[3], rest: stripSpan(text, m.index, m[0].length), mentioned: true };
    }

    m = /\b(?:on\s+|am\s+|il\s+)?(\d{1,2})[./]\s*(\d{1,2})[./]?(?:\s*(\d{4}|\d{2}))?(?!\d)/i.exec(text);
    if (m && (m[0].indexOf(".") !== -1 || m[0].indexOf("/") !== -1)) {
      var after = text.slice(m.index + m[0].length).trim().toLowerCase();
      if (after.indexOf("uhr") !== 0 && !/^(?:am|pm)\b/.test(after)) {
        var yr = m[3] ? (+m[3] < 100 ? +m[3] + 2000 : +m[3]) : curYear;
        var cand = new Date(yr, +m[2] - 1, +m[1], 12);
        if (cand.getMonth() === +m[2] - 1 && cand.getDate() === +m[1]) {
          if (!m[3] && (todayObj - cand) > 60 * 86400000) cand.setFullYear(yr + 1);
          var cleaned = stripSpan(text, m.index, m[0].length).replace(
            new RegExp("\\b(?:on\\s+|am\\s+|il\\s+)?(?:" + WD_FULL + ")s?,?", "gi"),
            " "
          );
          return { date: toIso(cand), rest: cleaned, mentioned: true };
        }
      }
    }

    var mNamed = new RegExp("\\b(?:on\\s+|am\\s+|il\\s+)?(\\d{1,2})(?:st|nd|rd|th|°|\\.)?\\s+(?:of\\s+|di\\s+)?(" + MONTH_PAT + ")\\.?(?![A-Za-z])", "i").exec(text);
    if (mNamed) {
      var moNum = MONTHS[mNamed[2].toLowerCase()];
      var d1 = new Date(curYear, moNum - 1, +mNamed[1], 12);
      if ((todayObj - d1) > 60 * 86400000) d1.setFullYear(curYear + 1);
      return { date: toIso(d1), rest: stripSpan(text, mNamed.index, mNamed[0].length), mentioned: true };
    }

    m = /\bday\s+after\s+tomorrow\b|\bübermorgen\b|\buebermorgen\b|\bdopodomani\b/i.exec(text);
    if (m) return { date: addDays(todayStr, 2), rest: stripSpan(text, m.index, m[0].length), mentioned: true };

    m = /\btoday\b|\btonight\b|\bheute\b|\boggi\b|\bstasera\b|\bstamattina\b/i.exec(text);
    if (m) return { date: todayStr, rest: stripSpan(text, m.index, m[0].length), mentioned: true };

    m = /\btomorrow\b|\bmorgen\b(?!s)|\bdomani\b/i.exec(text);
    if (m && !new RegExp("\\b(?:" + WD_FULL + ")\\s+morgen\\b", "i").test(text)) {
      return { date: addDays(todayStr, 1), rest: stripSpan(text, m.index, m[0].length), mentioned: true };
    }

    var itPost = new RegExp("(?:^|\\s)(?:il\\s+)?(" + WD_FULL + ")(\\s+(?:prossim[oa]|della\\s+prossima\\s+settimana|di\\s+questa\\s+settimana))(?![A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù])", "i").exec(text);
    if (itPost) {
      var wdIt = WEEKDAY_MAP[itPost[1].toLowerCase()];
      var offIt = (wdIt - weekdayIndex(todayStr) + 7) % 7;
      var post = itPost[2].toLowerCase();
      if (post.indexOf("settimana") !== -1 && post.indexOf("prossima") !== -1) {
        return { date: addDays(addDays(mondayOf(todayStr), 7), wdIt), rest: stripSpan(text, itPost.index, itPost[0].length), mentioned: true };
      }
      if (offIt === 0 && post.indexOf("prossim") !== -1) offIt = 7;
      return { date: addDays(todayStr, offIt), rest: stripSpan(text, itPost.index, itPost[0].length), mentioned: true };
    }

    var wdRe = new RegExp(
      "(?:^|\\s)(?:on\\s+|am\\s+|il\\s+)?((?:über)?nächste[nrs]?\\s+(?:woche\\s+)?|next\\s+(?:week\\s+)?|this\\s+|kommende[nrs]?\\s+|diese[nrs]?\\s+|prossim[oa]\\s+(?:settimana\\s+)?|settimana\\s+prossima\\s+|quest[oa]\\s+)?(" +
      WD_FULL + ")s?(?:\\s+(?:früh|morgen|morning|mattina))?(?![A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù])|" +
      "(?:^|\\s)(?:on\\s+|am\\s+|il\\s+)?(" + WD_SHORT + ")\\.?(?=[\\s,]+(?:\\d|at|from|um|ab|von|alle|dalle|ore|halb|viertel|free|frei|libero))",
      "i"
    );
    m = wdRe.exec(text);
    if (m) {
      var tok = (m[2] || m[3]).toLowerCase();
      var wd = WEEKDAY_MAP[tok];
      var off = (wd - weekdayIndex(todayStr) + 7) % 7;
      var pre = (m[1] || "").toLowerCase();
      if (/woche|week|settimana/.test(pre)) {
        return { date: addDays(addDays(mondayOf(todayStr), 7), wd), rest: stripSpan(text, m.index, m[0].length), mentioned: true };
      }
      if (off === 0 && /next|nächste|kommende|prossim/.test(pre)) off = 7;
      return { date: addDays(todayStr, off), rest: stripSpan(text, m.index, m[0].length), mentioned: true };
    }

    return { date: todayStr, rest: text, mentioned: false };
  }

  function extractDuration(text) {
    var mIt = /(?:\bper\s+)?\b(un'?\s*ora\s+e\s+mezz[ao]|mezz'?\s*ora|un'?\s*ora)\b/i.exec(text);
    if (mIt) {
      var ph = mIt[1].toLowerCase();
      var mins = ph.indexOf("e mezz") !== -1 ? 90 : (ph.indexOf("mezz") === 0 ? 30 : 60);
      return { duration: mins, rest: stripSpan(text, mIt.index, mIt[0].length) };
    }
    var re = new RegExp("(?:\b(?:for|für|per)\\s+)?\\b(\\d+(?:[.,]\\d+)?|" + NW_PAT + "|anderthalb|eineinhalb|(?:a\\s+|eine\\s+)?half|(?:eine\\s+)?halbe)\\s*(hours?|hrs?|hr|stunden?|std\\.?|ore|ora|h|minutes?|mins?|minuten?|minuti|minuto|min\\.?)(?![a-zäöüàèéìòù])", "i");
    var m = re.exec(text);
    if (!m) return { duration: null, rest: text };
    var raw = m[1].toLowerCase().trim();
    var val;
    if (raw === "anderthalb" || raw === "eineinhalb") val = 1.5;
    else if (raw.indexOf("half") !== -1 || raw.indexOf("halbe") !== -1) val = 0.5;
    else if (NUM_WORDS[raw]) val = NUM_WORDS[raw];
    else val = parseFloat(raw.replace(",", "."));
    var unit = m[2].toLowerCase();
    var isHours = /^(h|s|or)/.test(unit);
    var total = Math.round(val * (isHours ? 60 : 1));
    if (total < 5 || total > 720) return { duration: null, rest: text };
    return { duration: total, rest: stripSpan(text, m.index, m[0].length) };
  }

  function tokenToMinutes(tok) {
    var apM = /\b(am|pm)\b/i.exec(tok);
    var ap = apM ? apM[1].toLowerCase() : null;
    var nums = tok.match(/\d+/g) || ["0"];
    var h = +nums[0];
    var m = nums.length > 1 ? +nums[1] : 0;
    if (ap === "pm" && h < 12) h += 12;
    else if (ap === "am" && h === 12) h = 0;
    return { min: (h === 24 ? 0 : h) * 60 + m, ap: ap };
  }

  function adjustDaypart(mins, ap, fullText) {
    if (ap || mins >= 720) return mins;
    if (/\b(evening|afternoon|tonight|abends?|nachmittags?|heute abend|pomeriggio|sera|stasera)\b/i.test(fullText) && mins >= 60) {
      return mins + 720;
    }
    if (/\b(morning|morgens|früh|nachts|vormittags?|mattina|stamattina|notte|stanotte)\b/i.test(fullText)) {
      return mins;
    }
    if (mins >= 60 && mins < 360) return mins + 720;
    return mins;
  }

  var TIME_TOK = "(?:2[0-4]|[01]?\\d)(?!\\d)(?:\\s*[:.]\\s*[0-5]\\d(?!\\d)(?!\\.)|\\s*uhr\\s*[0-5]\\d(?!\\d)|)(?:\\s*(?:am|pm)\\b)?";
  var DAYPART_PAT = "(?:in\\s+the\\s+morning|in\\s+the\\s+afternoon|in\\s+the\\s+evening|di\\s+mattina|di\\s+pomeriggio|di\\s+sera|morgens|vormittags|mittags|nachmittags|abends|nachts|früh|morning|afternoon|evening|tonight|stamattina|mattina|pomeriggio|stasera|sera|stanotte|notte)";

  function extractTime(text) {
    var spanRe = new RegExp(
      "(?:\\b(?:from|between|von|ab|um|at|dalle(?:\\s+ore)?|tra\\s+le|fra\\s+le)\\s+)?\\b(" + TIME_TOK + ")\\s*(?:uhr\\s*)?(?:" + DAYPART_PAT + "\\s*)?(?:-|–|—|\\bto\\b|\\band\\b|\\bbis(?:\\s+um)?|\\balle(?:\\s+ore)?\\b|\\be\\s+le\\b)\\s*(" + TIME_TOK + ")\\b\\s*(?:uhr\\b)?(?:\\s*" + DAYPART_PAT + "\\b)?",
      "i"
    );
    var m = spanRe.exec(text);
    if (m) {
      var tail = text.slice(m.index + m[0].length);
      if (!/^\s*(reps?|sets?|wdh|wiederholung|sätze|saetze|ripetizioni|serie|times\b|volte\b|mal\b|x\b|km\b|kg\b)/i.test(tail)) {
        var t1 = tokenToMinutes(m[1]);
        var t2 = tokenToMinutes(m[2]);
        var a = adjustDaypart(t1.min, t1.ap, text);
        var b = adjustDaypart(t2.min, t2.ap, text);
        if (b <= a && b + 720 < 1440 && b + 720 > a) b += 720;
        return { start: a, end: b, rest: stripSpan(text, m.index, m[0].length) };
      }
    }

    var halfRe = new RegExp("(?:\\bum\\s+)?\\b(halb|viertel\\s+vor|viertel\\s+nach|viertel|dreiviertel)\\s+(\\d{1,2}|" + NW_PAT + ")\\b(?:\\s*uhr\\b)?", "i");
    m = halfRe.exec(text);
    if (m) {
      var rh = m[2].toLowerCase();
      var hh = NUM_WORDS[rh] || (/^\d+$/.test(rh) ? +rh : null);
      if (hh !== null && hh <= 24) {
        var kind = m[1].toLowerCase().replace(/\s+/g, " ");
        var offs = { "halb": -30, "viertel vor": -15, "viertel nach": 15, "viertel": -45, "dreiviertel": -15 };
        var hm = hh * 60 + offs[kind];
        if (hm >= 0) {
          return { start: adjustDaypart(hm, null, text), end: null, rest: stripSpan(text, m.index, m[0].length) };
        }
      }
    }

    var singleRe = new RegExp(
      "(?:\\b(at|from|around|um|ab|gegen|von|alle(?:\\s+ore)?|ore|verso\\s+le|intorno\\s+alle)\\s+)?\\b(" + TIME_TOK + ")(\\s*(?:uhr|o'clock)\\b)?(\\s*" + DAYPART_PAT + "\\b)?",
      "gi"
    );
    while ((m = singleRe.exec(text)) !== null) {
      var prep = m[1], tok = m[2], uhr = m[3];
      var clue = !!(uhr || prep || /[:.]|uhr|\b(?:am|pm)\b/i.test(tok));
      var after = text.slice(m.index + m[0].length);
      if (!clue || /^\s*(km|kg|min|mins|minutes|minuti|hr|hrs|hours|ore|ora|std|stunde|sets?|reps?|serie|sätze|saetze|mal\b|volte\b|x\b|€|euro|\$|%)/i.test(after)) {
        continue;
      }
      var parsed = tokenToMinutes(tok);
      return { start: adjustDaypart(parsed.min, parsed.ap, text), end: null, rest: stripSpan(text, m.index, m[0].length) };
    }
    return { start: null, end: null, rest: text };
  }

  var FILLER_RE = /\b(please|add|schedule|book|put|create|i\s+want\s+to|i\s+need\s+to|i'm\s+going\s+to|going\s+to|appointment|event|calendar|into\s+my|in\s+my|o'clock|bitte|trag(?:e)?|eintragen|ein|hinzufügen|füg(?:e)?|hinzu|ich|will|möchte|muss|gehe?|habe?|noch|mal|einen?\s+termin|termin|kalender|in\s+den|uhr|per\s+favore|aggiungi|inserisci|segna|metti|prenota|crea|voglio|vorrei|devo|vado\s+a|un\s+impegno|impegno|appuntamento|nel\s+calendario|in\s+calendario|calendario|abends?|morgens|nachmittags?|vormittags?|nachts|früh|mittags|tonight|morning|afternoon|evening|stamattina|mattina|pomeriggio|stasera|sera|stanotte)\b/gi;

  function buildTitle(raw) {
    var t = raw.replace(/^\s*(?:to-?do|task|remind\s+me(?:\s+to)?|remember\s+to|aufgabe|merk(?:e)?(?:\s+dir)?|erinner(?:e)?\s+mich(?:\s+an|\s+daran)?|promemoria|da\s+fare|compito|ricordami(?:\s+di)?|ricorda(?:\s+di)?)\b\s*:?/i, " ");
    var clean = t.replace(FILLER_RE, " ");
    if (clean.replace(/[^A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù0-9]/g, "").length < 2) clean = t;
    clean = clean.replace(/(?:^|\s)(?:on|at|from|to|for|around|with|am|um|von|bis|ab|für|gegen|zum|zur|dann|und|and|il|alle|dalle|per|con|poi|e|,|-|–|:)(?=\s*$)/gi, " ");
    clean = clean.replace(/^\s*(?:on|at|from|to|for|around|am|um|von|bis|ab|für|gegen|dann|und|and|il|alle|dalle|per|di|poi|e|,|-|–|:)\s+/gi, " ");
    clean = clean.replace(/\s+/g, " ").replace(/^[\s,.\-–:;!]+|[\s,.\-–:;!]+$/g, "");
    if (!clean) return "";
    return (clean.charAt(0).toUpperCase() + clean.slice(1)).slice(0, 120);
  }

  function answerQuestion(text, events, todayStr, nowMin, settings, lang) {
    var dInfo = extractDate(text, todayStr);
    var targetIso = dInfo.date;
    var mentioned = dInfo.mentioned;
    var low = text.toLowerCase();
    var days = WEEKDAYS_BY_LANG[lang] || WEEKDAYS_BY_LANG.en;

    if (/\bfree\b|\bfrei\b|\bliber[oa]\b|\bopen\b|\bgaps?\b|\bslots?\b|\blücke|\bzeit\b|\btempo\b/.test(low)) {
      var after = targetIso === todayStr ? nowMin : null;
      var wins = freeWindows(events, targetIso, settings.day_start, settings.day_end, settings.min_free_minutes, after);
      var capLbl = relDayLabel(targetIso, todayStr, true, lang);
      var lowLbl = relDayLabel(targetIso, todayStr, false, lang);
      if (!wins.length) return { text: tr(lang, "no_free", { day: lang === "de" ? capLbl : lowLbl }) };
      return {
        text: tr(lang, "free_head", { day: capLbl }),
        free: wins.map(function (w) { return Object.assign({}, w, { date: targetIso }); })
      };
    }

    var kwM = /\b(match|game|spiel|partita|gara|amichevole|training|practice|allenamento|seduta|meet|treff|ritrovo|departure|abfahrt|partenza|trasferta|meeting|besprechung|riunione|gym|kraft|palestra|press|pressekonferenz|conferenza|u23|primavera|meal|essen|pranzo|cena|physio|fisioterapia|fisio|treatment|behandlung|terapia)\w*/.exec(low);
    if (/^\s*(?:when|wann|quando)\b/.test(low) && kwM) {
      var word = kwM[1];
      var upcoming = events.filter(function (ev) {
        if (ev.hidden) return false;
        var ok;
        if (["match", "game", "spiel", "partita", "gara", "amichevole"].indexOf(word) !== -1) {
          ok = /u\s?-?\d{2}|youth|nachwuchs|primavera/.test(low) ? (ev.category === "match" || ev.category === "u23") : ev.category === "match";
        } else if (["training", "practice", "allenamento", "seduta"].indexOf(word) !== -1) {
          ok = ev.category === "training" || ev.title.toLowerCase().indexOf(word) !== -1;
        } else if (["physio", "fisioterapia", "fisio", "treatment", "behandlung", "terapia"].indexOf(word) !== -1) {
          ok = ev.category === "individual" || ev.title.toLowerCase().indexOf(word) !== -1;
        } else {
          ok = ev.title.toLowerCase().indexOf(word) !== -1;
        }
        if (!ok) return false;
        if (mentioned) return ev.date === targetIso;
        return ev.date > todayStr || (ev.date === todayStr && (!ev.start || effectiveStart(ev) >= nowMin));
      });
      upcoming.sort(function (a, b) {
        return a.date !== b.date ? (a.date < b.date ? -1 : 1) : ((a.start || "99:99") < (b.start || "99:99") ? -1 : 1);
      });
      if (upcoming.length) {
        return {
          text: relDayLabel(upcoming[0].date, todayStr, true, lang) + ":",
          events: upcoming.slice(0, mentioned ? 4 : 1).map(function (e) { return describeEvent(e, lang); })
        };
      }
      return { text: tr(lang, "not_found") };
    }

    if (/\bweek\b|\bwoche\b|\bsettimana\b/.test(low) && !mentioned) {
      var mon = mondayOf(todayStr);
      if (/\bnext\b|\bnächste|\bprossim[oa]/.test(low)) mon = addDays(mon, 7);
      var sun = addDays(mon, 6);
      var imp = events.filter(function (ev) {
        return ev.date >= mon && ev.date <= sun && !ev.hidden &&
          ["training", "match", "personal", "individual", "club", "u23", "travel"].indexOf(ev.category) !== -1;
      });
      var cw = isoWeekAndYear(mon).week;
      if (!imp.length) return { text: tr(lang, "week_empty", { cw: cw }) };
      return {
        text: tr(lang, "week_head", { cw: cw }),
        events: imp.map(function (ev) {
          return Object.assign(describeEvent(ev, lang), { day: days[weekdayIndex(ev.date)].slice(0, 3) });
        })
      };
    }

    var dayList = events.filter(function (ev) { return ev.date === targetIso && !ev.hidden; });
    var lbl = relDayLabel(targetIso, todayStr, true, lang);
    if (!dayList.length) return { text: tr(lang, "day_empty", { day: lbl }) };
    dayList.sort(function (a, b) { return (a.start || "00:00") < (b.start || "00:00") ? -1 : 1; });
    return {
      text: tr(lang, "day_head", { day: lbl }),
      events: dayList.map(function (e) { return describeEvent(e, lang); })
    };
  }

  var QUESTION_RE = /^\s*(when|what|how\s+(?:long|does)|do\s+i\s+have|am\s+i|show|which|where\b|is\s+there|wann|was|wie\s+(?:lange|sieht)|hab(?:e)?\s+ich|bin\s+ich|zeig|welche|wo\b|ist\s|quando|cosa|che\s+(?:impegni|cosa|programma)|com'?\s*è|come\s+(?:è|va)|ho\s+(?:tempo|impegni)|sono\s+libero|mostra|qual[ei]?\b|dov'?\s*è|c'?\s*è)/i;
  var DELETE_RE = /^\s*(?:delete|remove|cancel|clear|lösch(?:e|en)?|streich(?:e|en)?|entfern(?:e|en)?|cancell(?:a|are)|elimin(?:a|are)|rimuov(?:i|ere)|annull(?:a|are))\s+(.+)$|^\s*(.+?)\s+(?:delete|remove|cancel|löschen|streichen|absagen|cancella|elimina|rimuovi|annulla)\s*[.!]?$/i;

  function interpretChat(text, events, todayStr, nowMin, settings) {
    var lang = String((settings && settings.language) || "en").toLowerCase();
    if (!CHAT_TR[lang]) lang = "en";
    var days = WEEKDAYS_BY_LANG[lang];

    var cleaned = (text || "").replace(/\s+/g, " ").trim();
    if (!cleaned) return { text: tr(lang, "empty_hint") };

    if (QUESTION_RE.test(cleaned) || cleaned.slice(-1) === "?") {
      return answerQuestion(cleaned, events, todayStr, nowMin, settings, lang);
    }

    var dm = DELETE_RE.exec(cleaned);
    if (dm) {
      var body = dm[1] || dm[2];
      var dDel = extractDate(body, todayStr);
      var tDel = extractTime(dDel.rest);
      var kw = buildTitle(tDel.rest).toLowerCase();
      var hits = events.filter(function (ev) {
        return ev.source === "personal" &&
          ev.date >= todayStr &&
          (!dDel.mentioned || ev.date === dDel.date) &&
          (tDel.start === null || ev.start === toHhmm(tDel.start)) &&
          (!kw || ev.title.toLowerCase().indexOf(kw) !== -1 || kw.indexOf(ev.title.toLowerCase()) !== -1);
      });
      if (hits.length) {
        return {
          text: hits.length === 1 ? tr(lang, "del_one") : tr(lang, "del_many"),
          events: hits.slice(0, 4).map(function (e) { return describeEvent(e, lang); }),
          buttons: hits.slice(0, 4).map(function (ev) {
            return {
              label: tr(lang, "del_btn", { day: relDayLabel(ev.date, todayStr, true, lang), time: ev.start || "" }).trim(),
              action: "delete_event",
              id: ev.id
            };
          })
        };
      }
      return { text: tr(lang, "del_none") };
    }

    var rec = extractRecurrence(cleaned, todayStr);
    if (rec.weeks) {
      var rDur = extractDuration(rec.rest);
      var rTime = extractTime(rDur.rest);
      var rTitle = buildTitle(rTime.rest) || tr(lang, "default_title");
      if (rTime.start === null) return { text: tr(lang, "recur_need_time") };
      var rEnd = (rTime.end === null || rTime.end <= rTime.start) ? Math.min(rTime.start + (rDur.duration || 60), 1439) : rTime.end;
      var series = [];
      for (var w = 0; w < rec.weeks; w++) {
        series.push({
          title: rTitle,
          date: addDays(rec.first, 7 * w),
          start: toHhmm(rTime.start),
          end: toHhmm(rEnd)
        });
      }
      return {
        text: tr(lang, "recur_ok", { wd: days[weekdayIndex(rec.first)], n: rec.weeks }),
        action: { type: "series", events: series }
      };
    }

    if (/\b(daily|täglich|ogni\s+giorno|quotidianamente)\b/i.test(cleaned)) {
      return { text: tr(lang, "daily_hint") };
    }

    var isTodo = /^\s*(to-?do|task|remind|remember|aufgabe|merk|erinner|promemoria|da\s+fare|compito|ricorda)/i.test(cleaned);
    var dRes = extractDate(cleaned, todayStr);
    var durRes = extractDuration(dRes.rest);
    var timeRes = extractTime(durRes.rest);
    var title = buildTitle(timeRes.rest);

    if (timeRes.start === null && (durRes.duration === null || isTodo)) {
      if (!title) return { text: tr(lang, "what_add") };
      return {
        text: dRes.mentioned ? tr(lang, "todo_dated", { day: relDayLabel(dRes.date, todayStr, false, lang) }) : tr(lang, "todo_plain"),
        action: { type: "todo", text: title, date: dRes.mentioned ? dRes.date : null }
      };
    }

    if (!title) title = tr(lang, "default_title");

    if (timeRes.start === null && durRes.duration !== null) {
      var slot = findSlot(
        events, dRes.date, durRes.duration,
        dRes.date === todayStr ? nowMin : null,
        settings.day_start, settings.day_end
      );
      if (!slot) {
        return { text: tr(lang, "no_slot", { dur: formatDuration(durRes.duration), day: relDayLabel(dRes.date, todayStr, false, lang) }) };
      }
      var propSlot = { title: title, date: dRes.date, start: slot[0], end: slot[1] };
      return {
        text: tr(lang, "slot_ask", { s: slot[0], e: slot[1], day: relDayLabel(dRes.date, todayStr, false, lang) }),
        buttons: [{ label: tr(lang, "add_btn", { s: slot[0], e: slot[1] }), action: "create_event", event: propSlot }]
      };
    }

    var sMin = timeRes.start;
    var eMin = timeRes.end !== null ? timeRes.end : sMin + (durRes.duration || 60);
    if (eMin <= sMin || eMin >= 1440) eMin = Math.min(sMin + (durRes.duration || 60), 1439);
    if (eMin - sMin < 5) return { text: tr(lang, "too_late") };

    var proposal = { title: title, date: dRes.date, start: toHhmm(sMin), end: toHhmm(eMin) };

    if (dRes.date === todayStr && !dRes.mentioned && sMin < nowMin) {
      var tom = addDays(todayStr, 1);
      return {
        text: tr(lang, "passed_ask", { s: proposal.start }),
        buttons: [
          { label: tr(lang, "tomorrow_btn", { s: proposal.start, e: proposal.end }), action: "create_event", event: Object.assign({}, proposal, { date: tom }) },
          { label: tr(lang, "today_anyway"), action: "create_event", event: proposal }
        ]
      };
    }

    var clashes = findConflicts(events, proposal.date, proposal.start, proposal.end);
    if (clashes.length) {
      var names = clashes.slice(0, 2).map(function (c) { return c.title + " (" + c.start + "–" + c.end + ")"; }).join(", ");
      var btns = [{ label: tr(lang, "anyway_btn"), action: "create_event", event: proposal }];
      var alt = findSlot(
        events, proposal.date, eMin - sMin,
        Math.max(sMin, dRes.date === todayStr ? nowMin : 0),
        settings.day_start, settings.day_end
      );
      if (alt) {
        btns.unshift({
          label: tr(lang, "move_btn", { s: alt[0], e: alt[1] }),
          action: "create_event",
          event: Object.assign({}, proposal, { start: alt[0], end: alt[1] })
        });
      }
      return { text: tr(lang, "conflict", { names: names }), buttons: btns };
    }

    return { text: tr(lang, "scheduled"), action: { type: "event", event: proposal } };
  }

  // ==================================================================
  // RFC 5545 iCalendar (.ics) Exporter
  // ==================================================================
  function escIcs(val) {
    return String(val || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  var PROFILE_VALID_CATS = {
    training: 1, team: 1, meal: 1, travel: 1, club: 1,
    u23: 1, match: 1, individual: 1, off: 1, personal: 1
  };
  var PROFILE_CAT_ALIASES = { medical: "individual", physio: "individual", meeting: "team" };

  function applyPdfProfile(events, profile) {
    if (!profile || typeof profile !== "object") return events;
    var rules = Array.isArray(profile.rules) ? profile.rules : [];
    var muteWords = (Array.isArray(profile.auto_mute) ? profile.auto_mute : [])
      .map(function (w) { return String(w || "").trim().toLowerCase(); })
      .filter(Boolean);

    events.forEach(function (ev) {
      var low = String(ev.title || "").toLowerCase();
      for (var i = 0; i < rules.length; i++) {
        var kw = String((rules[i] && rules[i].keyword) || "").trim().toLowerCase();
        var rawCat = String((rules[i] && rules[i].category) || "").trim().toLowerCase();
        var cat = PROFILE_CAT_ALIASES[rawCat] || rawCat;
        if (kw && PROFILE_VALID_CATS[cat] && low.indexOf(kw) !== -1) {
          ev.category = cat;
          break;
        }
      }
      if (muteWords.length && muteWords.some(function (mw) { return low.indexOf(mw) !== -1; })) {
        ev.hidden = true;
      }
    });
    return events;
  }

  function exportIcs(events, calendarName, opts) {
    var options = opts || {};
    var catFilter = options.categoryFilter || "all";
    var alarmMin = Number(options.alarmMinutes || 0);
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    var lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//moebius//Athlete Weekly Schedule Loop//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:" + escIcs(calendarName || "möbius Schedule")
    ];
    events.forEach(function (ev) {
      if (ev.hidden) return;
      var isPers = ev.source === "personal" || ev.category === "personal";
      if (catFilter === "club" && isPers) return;
      if (catFilter === "personal" && !isPers) return;

      var uid = (ev.id || "ev") + "@komplexitaet.online";
      var dayCompact = ev.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + uid);
      lines.push("DTSTAMP:" + stamp);
      if (ev.start) {
        var s = (ev.meet || ev.start).replace(":", "");
        var e = (ev.end || ev.start).replace(":", "");
        lines.push("DTSTART:" + dayCompact + "T" + s + "00");
        lines.push("DTEND:" + dayCompact + "T" + e + "00");
      } else {
        lines.push("DTSTART;VALUE=DATE:" + dayCompact);
      }
      lines.push("SUMMARY:" + escIcs(ev.title));
      var desc = [];
      if (ev.meet && ev.start && ev.meet !== ev.start) desc.push("Meet: " + ev.meet + " | Start: " + ev.start);
      if (ev.notes) desc.push(ev.notes);
      if (desc.length) lines.push("DESCRIPTION:" + escIcs(desc.join(" — ")));
      lines.push("CATEGORIES:" + escIcs((ev.category || "plan").toUpperCase()));
      if (alarmMin > 0 && ev.start) {
        lines.push("BEGIN:VALARM");
        lines.push("TRIGGER:-PT" + Math.round(alarmMin) + "M");
        lines.push("ACTION:DISPLAY");
        lines.push("DESCRIPTION:" + escIcs(ev.title));
        lines.push("END:VALARM");
      }
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  // ==================================================================
  // Local In-Browser Reminder Check
  // ==================================================================
  function evaluateDueReminders(events, todos, plans, settings, nowObj, wasSentFn) {
    if (!settings || settings.notify_enabled === false) return [];
    var lang = WEEKDAYS_BY_LANG[settings.language] ? settings.language : "en";
    var todayStr = toIso(nowObj);
    var nowMin = nowObj.getHours() * 60 + nowObj.getMinutes();
    var due = [];

    var inMinFmt = lang === "it" ? "Tra {m} min: {t}" : "In {m} min: {t}";
    buildCards(events, todayStr, settings.min_free_minutes).forEach(function (card) {
      var first = true;
      card.items.forEach(function (ev) {
        var isPers = ev.source === "personal" || ev.category === "personal";
        var notify = isPers || settings.push_each || (settings.push_block && (first || ev.category === "match"));
        first = false;
        if (!notify) return;
        var lead = isPers ? settings.lead_personal : settings.lead_club;
        var sM = effectiveStart(ev);
        var key = "ev|" + todayStr + "|" + toHhmm(sM) + "|" + ev.title;
        if (sM - lead <= nowMin && nowMin < sM && !wasSentFn(key)) {
          due.push({
            key: key,
            title: inMinFmt.replace("{m}", String(sM - nowMin)).replace("{t}", ev.title),
            body: toHhmm(sM) + (ev.notes ? " · " + ev.notes : "")
          });
        }
      });
    });

    var eveTarget = toMinutes(settings.evening_time || "20:00");
    var tomStr = addDays(todayStr, 1);
    var eveKey = "evening|" + tomStr;
    if (settings.evening_enabled && eveTarget <= nowMin && nowMin <= eveTarget + 120 && !wasSentFn(eveKey)) {
      var tomVis = visibleEvents(events, tomStr);
      var openTd = (todos || []).filter(function (td) { return !td.done && (!td.date || td.date <= tomStr); });
      if (tomVis.length || openTd.length) {
        var wdName = WEEKDAYS_BY_LANG[lang][weekdayIndex(tomStr)];
        var head = lang === "it" ? ("Domani, " + wdName) : (lang === "de" ? ("Morgen, " + wdName) : ("Tomorrow, " + wdName));
        var parts = tomVis.slice(0, 3).map(function (e) { return e.start + " " + e.title; });
        due.push({ key: eveKey, title: head, body: parts.join(" · ") });
      }
    }

    var upTarget = toMinutes(settings.upload_time || "18:00");
    if (settings.upload_enabled && weekdayIndex(todayStr) === 6 && upTarget <= nowMin && nowMin <= upTarget + 120) {
      var nextMon = addDays(todayStr, 1);
      var upKey = "upload|" + nextMon;
      var hasPlan = (plans || []).some(function (p) { return p.monday === nextMon; });
      if (!hasPlan && !wasSentFn(upKey)) {
        var cw = isoWeekAndYear(nextMon).week;
        due.push({
          key: upKey,
          title: lang === "it" ? "Nuovo piano settimanale?" : (lang === "de" ? "Neuer Wochenplan?" : "New weekly plan ready?"),
          body: "CW " + cw
        });
      }
    }

    return due;
  }

  var api = {
    parseIso: parseIso,
    toIso: toIso,
    addDays: addDays,
    weekdayIndex: weekdayIndex,
    mondayOf: mondayOf,
    isoWeekAndYear: isoWeekAndYear,
    toMinutes: toMinutes,
    toHhmm: toHhmm,
    formatDuration: formatDuration,
    defaultDuration: defaultDuration,
    fillEndTimes: fillEndTimes,
    effectiveStart: effectiveStart,
    effectiveEnd: effectiveEnd,
    visibleEvents: visibleEvents,
    buildCards: buildCards,
    occupiedBlocks: occupiedBlocks,
    freeWindows: freeWindows,
    clubFreeFrom: clubFreeFrom,
    weekSummary: weekSummary,
    findConflicts: findConflicts,
    findSlot: findSlot,
    interpretChat: interpretChat,
    describeEvent: describeEvent,
    relDayLabel: relDayLabel,
    tr: tr,
    exportIcs: exportIcs,
    applyPdfProfile: applyPdfProfile,
    evaluateDueReminders: evaluateDueReminders
  };

  root.MoebiusEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
