/* möbius 100% On-Device Persistence Layer (IndexedDB + JSON Backup Export/Import).
 * Zero cloud database, zero server calls — all data stays strictly inside your device browser. */
(function (root) {
  "use strict";

  var DB_NAME = "moebius_local_pwa";
  var DB_VERSION = 1;

  function initialLanguage() {
    if (typeof localStorage !== "undefined") {
      try {
        var saved = localStorage.getItem("moebius-lang");
        if (saved === "en" || saved === "de" || saved === "it") return saved;
      } catch (e) { /* ignore */ }
    }
    return "en";
  }

  var DEFAULT_SETTINGS = {
    day_start: "08:00",
    day_end: "22:00",
    min_free_minutes: 45,
    training_duration: 90,
    notify_enabled: true,
    push_block: true,
    push_each: false,
    lead_club: 30,
    lead_personal: 15,
    evening_enabled: true,
    evening_time: "20:00",
    upload_enabled: true,
    upload_time: "18:00",
    theme: "light",
    language: initialLanguage(),
    active_pdf_profile: "default",
    pdf_profiles: []
  };

  var DEFAULT_ENTITLEMENT = {
    tier: "standard",
    source: null,
    transaction_id: null,
    customer_email: null,
    activated_at: null
  };

  function newId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID().replace(/-/g, "");
    }
    var hex = "";
    for (var i = 0; i < 32; i++) {
      hex += Math.floor(Math.random() * 16).toString(16);
    }
    return hex;
  }

  function mergeSettings(raw) {
    var out = {};
    for (var k in DEFAULT_SETTINGS) out[k] = DEFAULT_SETTINGS[k];
    if (raw && typeof raw === "object") {
      for (var s in raw) {
        if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, s)) {
          out[s] = raw[s];
        }
      }
    }
    return out;
  }

  // In-memory state mirrored persistently to IndexedDB (or localStorage fallback)
  var mem = {
    ready: false,
    idb: null,
    sortSeq: 1,
    settings: mergeSettings(null),
    plans: {},
    events: {},
    todos: {},
    muted: {},
    sent: {},
    entitlement: Object.assign({}, DEFAULT_ENTITLEMENT),
    app: null // state of the new UI (events in the weekly model, profile, plans); see app core.js
  };

  function openIdb() {
    return new Promise(function (resolve) {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      try {
        var req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains("kv")) {
            db.createObjectStore("kv");
          }
        };
        req.onsuccess = function (ev) { resolve(ev.target.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  function idbGet(db, key) {
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction("kv", "readonly");
        var r = tx.objectStore("kv").get(key);
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
  }

  function idbSet(db, key, val) {
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(val, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (e) {
        resolve(false);
      }
    });
  }

  function serializeStore() {
    return {
      version: 1,
      exported_at: new Date().toISOString(),
      sortSeq: mem.sortSeq,
      settings: mem.settings,
      plans: mem.plans,
      events: mem.events,
      todos: mem.todos,
      muted: Object.keys(mem.muted),
      sent: mem.sent,
      entitlement: mem.entitlement,
      app: mem.app
    };
  }

  function hydrateStore(data) {
    if (!data || typeof data !== "object") return;
    mem.sortSeq = Number(data.sortSeq || 1);
    mem.settings = mergeSettings(data.settings);
    mem.plans = data.plans && typeof data.plans === "object" ? data.plans : {};
    mem.events = data.events && typeof data.events === "object" ? data.events : {};
    mem.todos = data.todos && typeof data.todos === "object" ? data.todos : {};
    mem.muted = {};
    if (Array.isArray(data.muted)) {
      data.muted.forEach(function (k) { mem.muted[k] = true; });
    }
    mem.sent = data.sent && typeof data.sent === "object" ? data.sent : {};
    if (data.entitlement && typeof data.entitlement === "object") {
      mem.entitlement = {
        tier: data.entitlement.tier === "pro" ? "pro" : "standard",
        source: data.entitlement.source || null,
        transaction_id: data.entitlement.transaction_id || null,
        customer_email: data.entitlement.customer_email || null,
        activated_at: data.entitlement.activated_at || null
      };
    } else {
      mem.entitlement = Object.assign({}, DEFAULT_ENTITLEMENT);
    }
    mem.app = data.app && typeof data.app === "object" ? data.app : null;
  }

  function persist() {
    var snap = serializeStore();
    if (mem.idb) {
      return idbSet(mem.idb, "snapshot", snap);
    }
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem("moebius_snapshot_v1", JSON.stringify(snap));
      } catch (e) { /* quota */ }
    }
    return Promise.resolve(true);
  }

  function init() {
    if (mem.ready) return Promise.resolve();
    return openIdb().then(function (db) {
      mem.idb = db;
      if (db) {
        return idbGet(db, "snapshot").then(function (saved) {
          if (saved) hydrateStore(saved);
          mem.ready = true;
        });
      }
      if (typeof localStorage !== "undefined") {
        try {
          var raw = localStorage.getItem("moebius_snapshot_v1");
          if (raw) hydrateStore(JSON.parse(raw));
        } catch (e) { /* ignore */ }
      }
      mem.ready = true;
    });
  }

  function resetAll() {
    mem.sortSeq = 1;
    mem.settings = mergeSettings(null);
    mem.plans = {};
    mem.events = {};
    mem.todos = {};
    mem.muted = {};
    mem.sent = {};
    mem.entitlement = Object.assign({}, DEFAULT_ENTITLEMENT);
    mem.app = null;
    return persist();
  }

  // New UI state (one object, read once at boot, written on every change).
  function getAppState() {
    return mem.app ? JSON.parse(JSON.stringify(mem.app)) : null;
  }

  function saveAppState(state) {
    mem.app = state && typeof state === "object" ? JSON.parse(JSON.stringify(state)) : null;
    return persist();
  }

  function getEntitlement() {
    return Object.assign({}, mem.entitlement);
  }

  function isPro() {
    return mem.entitlement.tier === "pro";
  }

  function activatePro(receipt) {
    var r = receipt || {};
    mem.entitlement = {
      tier: "pro",
      source: r.source || "paddle",
      transaction_id: r.transaction_id || null,
      customer_email: r.customer_email || null,
      activated_at: r.activated_at || new Date().toISOString()
    };
    return persist().then(function () { return getEntitlement(); });
  }

  function downgradeToStandard() {
    mem.entitlement = Object.assign({}, DEFAULT_ENTITLEMENT);
    return persist().then(function () { return getEntitlement(); });
  }

  function getSettings() {
    return mergeSettings(mem.settings);
  }

  function saveSettings(next) {
    mem.settings = mergeSettings(next);
    return persist().then(function () { return getSettings(); });
  }

  function normalizeEvent(rec) {
    return {
      id: rec.id,
      date: rec.date,
      start: rec.start || null,
      end: rec.end || null,
      meet: rec.meet || null,
      title: rec.title,
      notes: rec.notes || "",
      category: rec.category || "personal",
      source: rec.source || "personal",
      half_day: rec.half_day || null,
      end_estimated: !!rec.end_estimated,
      hidden: !!rec.hidden,
      plan_start: rec.plan_start || null,
      time_modified: !!rec.time_modified,
      plan_id: rec.plan_id || null,
      series_id: rec.series_id || null,
      sort_order: rec.sort_order || 0
    };
  }

  function listEvents(fromDate, toDate) {
    var low = fromDate || "0000-00-00";
    var high = toDate || "9999-12-31";
    var out = [];
    for (var id in mem.events) {
      var ev = mem.events[id];
      if (ev.date >= low && ev.date <= high) {
        out.push(normalizeEvent(ev));
      }
    }
    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      var aNull = a.start === null ? 1 : 0;
      var bNull = b.start === null ? 1 : 0;
      if (aNull !== bNull) return aNull - bNull;
      if ((a.start || "") !== (b.start || "")) return (a.start || "") < (b.start || "") ? -1 : 1;
      return (a.sort_order || 0) - (b.sort_order || 0);
    });
    return out;
  }

  function getEvent(id) {
    return mem.events[id] ? normalizeEvent(mem.events[id]) : null;
  }

  function insertEventRaw(data) {
    var id = data.id || newId();
    mem.events[id] = normalizeEvent(Object.assign({}, data, { id: id, sort_order: mem.sortSeq++ }));
    return id;
  }

  function createEvent(data) {
    var id = insertEventRaw(data);
    return persist().then(function () { return getEvent(id); });
  }

  function createEventsBulk(items) {
    var ids = items.map(function (it) { return insertEventRaw(it); });
    return persist().then(function () {
      return ids.map(function (id) { return getEvent(id); });
    });
  }

  function updateEvent(id, changes) {
    var rec = mem.events[id];
    if (!rec) return Promise.resolve(null);
    var allowed = ["date", "start", "end", "meet", "title", "notes", "category", "end_estimated", "hidden", "time_modified"];
    allowed.forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(changes, k)) {
        rec[k] = changes[k];
      }
    });
    mem.events[id] = normalizeEvent(rec);
    return persist().then(function () { return getEvent(id); });
  }

  function deleteEvent(id) {
    if (!mem.events[id]) return Promise.resolve(0);
    delete mem.events[id];
    return persist().then(function () { return 1; });
  }

  function deleteSeries(seriesId) {
    var count = 0;
    for (var id in mem.events) {
      if (mem.events[id].series_id === seriesId) {
        delete mem.events[id];
        count++;
      }
    }
    return persist().then(function () { return count; });
  }

  function listPlans() {
    var out = [];
    for (var pid in mem.plans) {
      var p = Object.assign({}, mem.plans[pid]);
      var vis = 0;
      for (var eid in mem.events) {
        if (mem.events[eid].plan_id === pid && !mem.events[eid].hidden) vis++;
      }
      p.visible_count = vis;
      out.push(p);
    }
    out.sort(function (a, b) { return a.monday < b.monday ? 1 : (a.monday > b.monday ? -1 : 0); });
    return out;
  }

  function getPlanByMonday(monday) {
    for (var pid in mem.plans) {
      if (mem.plans[pid].monday === monday) return Object.assign({}, mem.plans[pid]);
    }
    return null;
  }

  function replacePlan(meta, events) {
    for (var pid in mem.plans) {
      if (mem.plans[pid].monday === meta.monday) {
        for (var eid in mem.events) {
          if (mem.events[eid].plan_id === pid) delete mem.events[eid];
        }
        delete mem.plans[pid];
      }
    }
    var newPid = newId();
    mem.plans[newPid] = {
      id: newPid,
      monday: meta.monday,
      iso_week: Number(meta.iso_week),
      iso_year: Number(meta.iso_year),
      season: meta.season || null,
      filename: meta.filename || "",
      uploaded_at: meta.uploaded_at
    };
    events.forEach(function (ev) {
      insertEventRaw(Object.assign({}, ev, { id: null, plan_id: newPid, source: "plan" }));
    });
    return persist().then(function () { return newPid; });
  }

  function deletePlan(pid) {
    if (!mem.plans[pid]) return Promise.resolve(0);
    for (var eid in mem.events) {
      if (mem.events[eid].plan_id === pid) delete mem.events[eid];
    }
    delete mem.plans[pid];
    return persist().then(function () { return 1; });
  }

  function getMutedTitles() {
    return Object.assign({}, mem.muted);
  }

  function updateMutedTitles(enabledKeys, mutedKeys) {
    (enabledKeys || []).forEach(function (k) { delete mem.muted[k]; });
    (mutedKeys || []).forEach(function (k) { mem.muted[k] = true; });
    return persist();
  }

  function listTodos() {
    var out = [];
    for (var tid in mem.todos) out.push(Object.assign({}, mem.todos[tid]));
    out.sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      return (a.created_at || 0) - (b.created_at || 0);
    });
    return out;
  }

  function createTodo(text, dueDate) {
    var tid = newId();
    mem.todos[tid] = {
      id: tid,
      text: text,
      date: dueDate || null,
      done: false,
      done_at: null,
      created_at: Date.now() / 1000
    };
    return persist().then(function () { return tid; });
  }

  function updateTodo(tid, changes) {
    var rec = mem.todos[tid];
    if (!rec) return Promise.resolve(0);
    if (Object.prototype.hasOwnProperty.call(changes, "text")) rec.text = changes.text;
    if (Object.prototype.hasOwnProperty.call(changes, "date")) rec.date = changes.date;
    if (Object.prototype.hasOwnProperty.call(changes, "done")) {
      rec.done = !!changes.done;
      rec.done_at = rec.done ? new Date().toISOString().slice(0, 16) : null;
    }
    return persist().then(function () { return 1; });
  }

  function deleteTodo(tid) {
    if (!mem.todos[tid]) return Promise.resolve(0);
    delete mem.todos[tid];
    return persist().then(function () { return 1; });
  }

  function wasNotificationSent(key) {
    return !!mem.sent[key];
  }

  function markNotificationSent(key) {
    var now = Date.now() / 1000;
    var cutoff = now - 30 * 86400;
    mem.sent[key] = now;
    for (var k in mem.sent) {
      if (mem.sent[k] < cutoff) delete mem.sent[k];
    }
    return persist();
  }

  function exportBackup() {
    return serializeStore();
  }

  function importBackup(data) {
    if (!data || typeof data !== "object" || (!data.events && !data.plans && !data.todos && !data.app)) {
      return Promise.reject(new Error("Invalid möbius backup file."));
    }
    hydrateStore(data);
    return persist();
  }

  var api = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    newId: newId,
    init: init,
    resetAll: resetAll,
    getSettings: getSettings,
    saveSettings: saveSettings,
    listEvents: listEvents,
    getEvent: getEvent,
    createEvent: createEvent,
    createEventsBulk: createEventsBulk,
    updateEvent: updateEvent,
    deleteEvent: deleteEvent,
    deleteSeries: deleteSeries,
    listPlans: listPlans,
    getPlanByMonday: getPlanByMonday,
    replacePlan: replacePlan,
    deletePlan: deletePlan,
    getMutedTitles: getMutedTitles,
    updateMutedTitles: updateMutedTitles,
    listTodos: listTodos,
    createTodo: createTodo,
    updateTodo: updateTodo,
    deleteTodo: deleteTodo,
    wasNotificationSent: wasNotificationSent,
    markNotificationSent: markNotificationSent,
    exportBackup: exportBackup,
    importBackup: importBackup,
    getAppState: getAppState,
    saveAppState: saveAppState,
    getEntitlement: getEntitlement,
    isPro: isPro,
    activatePro: activatePro,
    downgradeToStandard: downgradeToStandard
  };

  root.MoebiusDB = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
