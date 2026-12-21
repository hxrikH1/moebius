/* möbius PWA · Kern: Zustand, Termine, Zeit-Hilfen, Regeln zum Verstehen von Sätzen (Deutsch), Erzählung lesen.
 * Portiert aus dem Prototyp (Runde 8–13). Der Zustand D liegt in IndexedDB (db.js, Fach "app").
 * Globale Namen, weil alle Dateien klassische <script>-Dateien sind: core.js → views.js → chat.js → app.js. */
"use strict";

const DB = window.MoebiusDB, E = window.MoebiusEngine, PDF = window.MoebiusPdfParser, BILL = window.MoebiusBilling;
const I18N = window.MoebiusI18n, t = I18N.t, tn = I18N.tn, lang = () => I18N.lang();
const APP_VERSION = "2026-12-20";

// ---------- kleine Helfer ----------
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const min = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const hm = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const hm2 = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const fmtMin = n => { const h = Math.floor(n / 60), m = n % 60; return [h ? h + ' ' + t('hours_short') : '', m ? m + ' ' + t('minutes_short') : ''].filter(Boolean).join(' ') || '0 ' + t('minutes_short'); };
const tage = w => t('daysShort')[w], tagl = w => t('days')[w], monat = m => t('months')[m];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const vonIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const heuteIso = () => iso(new Date());
const jetztMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
const wd = s => (vonIso(s).getDay() + 6) % 7; // Mo = 0
const plusTage = (s, n) => { const d = vonIso(s); d.setDate(d.getDate() + n); return iso(d); };
const montag = s => plusTage(s, -wd(s));
const datumLang = s => { const d = vonIso(s); return lang() === 'en' ? `${tagl(wd(s))}, ${monat(d.getMonth())} ${d.getDate()}` : `${tagl(wd(s))}, ${d.getDate()}. ${monat(d.getMonth())}`; };
const datumKurz = s => { const d = vonIso(s); return lang() === 'en' ? `${d.getDate()}/${d.getMonth() + 1}` : `${d.getDate()}.${d.getMonth() + 1}.`; };
const kw = s => { const d = vonIso(s); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); };
const uid = () => Math.random().toString(36).slice(2, 9);
const tagWort = d => { const h = heuteIso(); return d === h ? t('today_lc') : d === plusTage(h, 1) ? t('tomorrow_lc') : t('on_day', { day: tagl(wd(d)) }); };
const tagKurz = d => { const h = heuteIso(); return d === h ? t('today_lc') : d === plusTage(h, 1) ? t('tomorrow_lc') : `${tage(wd(d))} ${datumKurz(d)}`; };
const tagN = x => { const h = heuteIso(); return x === h ? t('today') : x === plusTage(h, 1) ? t('tomorrow') : tagl(wd(x)); };
const gross = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// ---------- Gespeicherter Stand (D) und flüchtiger Zustand (A) ----------
// Ein Termin ist einmalig (date) oder wöchentlich (wd + from). Ausnahmen je Tag: skip (fällt aus), moves (verschoben), done (gemacht).
// k = Art: pf Pflicht · tr Training · ex Prüfung · pr Privat. quelle = 'hand', 'chat' oder die id eines Plans.
function leer() {
  return { name: '', onboarded: false, profil: { art: 'schule', alltag: '', sport: ['laufen'], dauer: 45, zeit: 'abends', hart: 'we', frei: [], erz: '', erzV: [], ft: {} }, events: [], plans: [], msgs: [], msgsTag: '', ktx: {}, weg: {}, ki: undefined, kiConsent: false, importCache: {} };
}
let D = leer();
function uebernimm(s) { D = Object.assign(leer(), s); D.profil = Object.assign(leer().profil, s.profil || {}); D.profil.ft = D.profil.ft || {}; D.profil.frei = D.profil.frei || []; D.msgs = (D.msgs || []).filter(m => !(m.ki && !m.text)); D.importCache = D.importCache || {}; }
function speichern() { try { DB.saveAppState(D); } catch (e) { console.warn('Speichern ging nicht', e); } }
// tmp = Getipptes in Feldern ohne eigenes Zuhause (Chat-Leiste, Link, Name) · sprach = großer Sprachbereich im Chat offen · mic = wofür gerade gehört wird
let A = { scene: 'start', tag: heuteIso(), sheet: null, toast: null, hoert: false, hoerText: '', mic: null, micFehler: '', sprach: false, fokus: null, neu: {}, tmp: {}, es: { step: 0, termine: null }, imp: { step: 0, weg: '', text: '', items: [], ab: {}, woechentlich: true }, form: null, geteilt: null, undo: null, user: null, konto: { step: 'email', email: '', fehler: '', busy: false }, kiHist: [], kiLimit: null };
let TT = null, SRX = null;

// ---------- Termine: Einträge und ihre Vorkommen an einem Tag ----------
function inst(date) {
  const w = wd(date), out = [];
  for (const e of D.events) {
    if (e.wd !== undefined ? (e.wd !== w || (e.from && e.from > date) || (e.until && e.until < date)) : e.date !== date) continue;
    const mv = (e.moves || {})[date];
    out.push({ ...e, date, iid: e.id + '@' + date, s: mv ? mv.s : e.s, e: mv ? mv.e : e.e, verschoben: !!mv, off: (e.skip || []).includes(date), done: (e.done || []).includes(date) });
  }
  return out.sort((a, b) => min(a.s) - min(b.s));
}
const byIid = iid => { const [id, date] = String(iid).split('@'); return date ? inst(date).find(x => x.id === id) : null; };
const vergangen = e => e.date < heuteIso() || (e.date === heuteIso() && min(e.e) <= jetztMin());
function ueberlappt(a, b) { return min(a.s) < min(b.e) && min(b.s) < min(a.e); }
function konfliktVon(e) { if (e.k !== 'tr' || e.off) return null; return inst(e.date).find(x => x.id !== e.id && !x.off && (x.k === 'pf' || x.k === 'ex') && ueberlappt(x, e)) || null; }
function frei(d, mind = 45) { // freie Fenster 7–22 Uhr
  const evs = inst(d).filter(e => !e.off); let tt = 7 * 60; const out = [];
  evs.forEach(e => { if (min(e.s) - tt >= mind) out.push([tt, min(e.s)]); tt = Math.max(tt, min(e.e)); });
  if (22 * 60 - tt >= mind) out.push([tt, 22 * 60]);
  return out;
}
function wocheTage(mo) { return [0, 1, 2, 3, 4, 5, 6].map(i => plusTage(mo, i)); }
function bilanz(mo) {
  let pf = 0, tr = 0, n = 0, done = 0;
  wocheTage(mo).forEach(d => inst(d).filter(e => !e.off).forEach(e => { const m = min(e.e) - min(e.s); if (e.k === 'pf' || e.k === 'ex') pf += m; if (e.k === 'tr') { tr += m; n++; if (e.done || vergangen(e)) done++; } }));
  return { pf, tr, n, done };
}
// Vorschlag für ein Training, das sich mit Pflicht überschneidet: freies Fenster am selben Tag, passend zur Vorliebe.
function vorschlag(e) {
  const kf = konfliktVon(e); if (!kf) return null;
  const dauer = Math.min(min(e.e) - min(e.s), D.profil.dauer || 60), fen = frei(e.date, 20).filter(([a, b]) => b - a >= Math.min(dauer, 30));
  if (!fen.length) return null;
  const zeit = D.profil.zeit, passt = ([a]) => zeit === 'morgens' ? a < 12 * 60 : zeit === 'mittags' ? a >= 11 * 60 && a < 16 * 60 : a >= 16 * 60;
  const nachher = fen.filter(([a]) => a >= min(kf.e)), kand = nachher.filter(passt)[0] || nachher[0] || fen.filter(passt)[0] || fen[0];
  const s = kand[0] === min(kf.e) ? kand[0] + 15 : kand[0], len = Math.min(dauer, kand[1] - s);
  if (len < 20) return null;
  const warum = `${kand[0] >= min(kf.e) ? `Nach ${kf.t} bleibt bis ${hm(kand[1])} Uhr Zeit.` : `Vor ${kf.t} ist von ${hm(kand[0])} bis ${hm(kand[1])} frei.`}${len < min(e.e) - min(e.s) ? ` ${len} statt ${min(e.e) - min(e.s)} Minuten, mehr passt nicht hinein.` : ''}${passt(kand) ? ` ${zeit === 'abends' ? 'Abends' : zeit === 'morgens' ? 'Morgens' : 'Mittags'} passt dir besser, hast du gesagt.` : ''}`;
  return { iid: e.iid, s: hm2(s), e: hm2(s + len), warum, mit: kf.t };
}
function hinweise() {
  const h = [], heute = heuteIso();
  if (!D.events.length) return [];
  for (let i = 0; i < 14; i++) {
    const d = plusTage(heute, i), dayName = i === 0 ? t('today') : i === 1 ? t('tomorrow') : tagl(wd(d));
    inst(d).forEach(e => { const kf = konfliktVon(e); if (kf && !(e.date === heute && min(e.e) <= jetztMin())) { const v = vorschlag(e); h.push({ id: 'k:' + e.iid, d, titel: t('hint_overlap', { day: dayName, a: e.t, b: kf.t }), text: v ? t('hint_suggest', { title: e.t, s: v.s, e: v.e }) : t('hint_no_window'), aktion: t('view'), iid: e.iid }); } });
    inst(d).filter(e => e.k === 'ex' && !e.off).forEach(ex => { const vor = plusTage(d, -1); const hart = inst(vor).find(e => e.k === 'tr' && !e.off && (e.load || 0) >= 3); if (hart && !D.weg['ex:' + ex.iid]) h.push({ id: 'ex:' + ex.iid, d: vor, titel: t('hint_exam_title', { exam: ex.t, day: tagl(wd(d)) }), text: t('hint_exam_text', { title: hart.t }), aktion: t('seen'), weg: 'ex:' + ex.iid, gut: true }); });
  }
  return h;
}
function tagSatz(d) {
  const evs = inst(d).filter(e => !e.off), tr = evs.find(e => e.k === 'tr'), heute = d === heuteIso();
  if (!evs.length) return heute ? t('nothing_today') : t('nothing_planned');
  if (heute) { const offen = evs.filter(e => min(e.e) > jetztMin()).length; return offen ? `${tn('left', offen)}${tr && min(tr.e) > jetztMin() ? `, ${t('at_time', { title: esc(tr.t), t: tr.s })}` : ''}.` : t('all_done_today'); }
  return `${tn('events', evs.length)}, ${tr ? t('training_at', { t: tr.s }) : t('no_training')}.`;
}

// ---------- Text einlesen: ein Termin je Zeile ----------
const TAGMAP = { mo: 0, montag: 0, monday: 0, mon: 0, lunedì: 0, lunedi: 0, lun: 0, di: 1, dienstag: 1, tuesday: 1, tue: 1, martedì: 1, martedi: 1, mar: 1, mi: 2, mittwoch: 2, wednesday: 2, wed: 2, mercoledì: 2, mercoledi: 2, mer: 2, do: 3, donnerstag: 3, thursday: 3, thu: 3, giovedì: 3, giovedi: 3, gio: 3, fr: 4, freitag: 4, friday: 4, fri: 4, venerdì: 4, venerdi: 4, ven: 4, sa: 5, samstag: 5, saturday: 5, sat: 5, sabato: 5, sab: 5, so: 6, sonntag: 6, sunday: 6, sun: 6, domenica: 6, dom: 6 };
const ART_KEY = { pf: 'duty', tr: 'training', ex: 'exam', pr: 'private' };
const artName = k => t(ART_KEY[k] || 'duty');
function artRaten(x) { if (/klausur|prüfung|pruefung|test\b|arbeit\b|examen|exam\b|esame|verifica/i.test(x)) return 'ex'; if (/training|lauf|läuf|jogg|kraft|intervall|einheit|spiel\b|mobil|schwimm|rad\b|radfahr|gym|fitness|yoga|dehn|athletik|turnier|wettkampf|fußball|fussball|workout|\breha|\brun\b|match|practice|corsa|allenamento|partita|nuoto|palestra/i.test(x)) return 'tr'; if (/geburtstag|kino|arzt|physio|privat|essen|date|party|familie|birthday|doctor|dinner|family|compleanno|medico|cena|famiglia/i.test(x)) return 'pr'; return 'pf'; }
function textParsen(text) {
  const out = [], heute = heuteIso();
  text.split(/\n+/).map(l => l.trim()).filter(Boolean).forEach(line => {
    const m = line.match(/^(\d{1,2})\.(\d{1,2})\.?(\d{2,4})?\s+(.*)$/) || line.match(/^(\d{1,2})\/(\d{1,2})\/?(\d{2,4})?\s+(.*)$/) || null;
    let date = null, w = null, rest = line;
    if (m) { const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : vonIso(heute).getFullYear(); date = `${y}-${pad(+m[2])}-${pad(+m[1])}`; rest = m[4]; }
    else { const tt = line.match(/^([A-Za-zäöüìé]+)\.?\s+(.*)$/); if (tt && TAGMAP[tt[1].toLowerCase()] !== undefined) { w = TAGMAP[tt[1].toLowerCase()]; rest = tt[2]; } else return; }
    const z = rest.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\s*(?:-|–|bis|to|alle)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\s*(.*)$/i) || rest.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr)?\s+(.*)$/i);
    if (!z) return;
    let s, e, titel;
    if (z.length === 6) { s = +z[1] * 60 + (+z[2] || 0); e = +z[3] * 60 + (+z[4] || 0); titel = z[5]; } else { s = +z[1] * 60 + (+z[2] || 0); titel = z[3]; e = null; }
    if (!titel || !titel.trim()) return;
    const k = artRaten(titel); if (e === null) e = s + (k === 'tr' ? (D.profil.dauer || 60) : 60);
    const teile = titel.split(/\s[·,|]\s|\s{2,}|\s-\s/); const tt2 = teile[0].trim(), sub = teile.slice(1).join(' · ').trim();
    out.push({ id: uid(), t: tt2, sub: sub || artName(k), k, s: hm2(s), e: hm2(e), date, wd: w, load: k === 'tr' ? (/hart|intervall|tempo|wettkampf|spiel|hard|match|duro/i.test(titel) ? 3 : /locker|mobil|dehn|easy|lento|lenta/i.test(titel) ? 1 : 2) : undefined, uns: e - s > 6 * 60 || e <= s });
  });
  return out;
}
function terminAnlegen(x, woechentlich) {
  const e = { id: uid(), t: x.t, sub: x.sub || '', k: x.k, s: x.s, e: x.e, load: x.k === 'tr' ? (x.load || 2) : undefined, notiz: x.notiz || '', quelle: x.quelle || 'hand' };
  if (woechentlich && (x.wd !== undefined && x.wd !== null)) { e.wd = x.wd; e.from = x.from || x.date || heuteIso(); if (x.until) e.until = x.until; }
  else if (x.date) e.date = x.date;
  else { const h = heuteIso(); let d = h; for (let i = 0; i < 7; i++) { if (wd(d) === x.wd) break; d = plusTage(d, 1); } e.date = d; }
  D.events.push(e); return e;
}

// ---------- Etwas sofort ausführen und merken, wie es vorher war (Rückgängig) ----------
function tat(evId, fn) {
  const i = evId ? D.events.findIndex(x => x.id === evId) : -1, vor = i >= 0 ? JSON.parse(JSON.stringify(D.events[i])) : null, ids = new Set(D.events.map(x => x.id));
  fn();
  if (evId) alleTaten().forEach(x => { if (x.u && (x.u.evId === evId || x.u.neu.includes(evId))) x.fest = true; });
  speichern(); return { evId: evId || null, vor, neu: D.events.filter(x => !ids.has(x.id)).map(x => x.id) };
}
function tatZurueck(u) { D.events = D.events.filter(x => !u.neu.includes(x.id)); if (u.vor) { const i = D.events.findIndex(x => x.id === u.evId); if (i >= 0) D.events[i] = u.vor; else D.events.push(u.vor); } speichern(); }
function tatUndo(id) { const x = alleTaten().find(x => x.id === id); if (!x || x.zurueck) return; tatZurueck(x.u); x.zurueck = true; speichern(); }
const alleTaten = () => D.msgs.flatMap(m => [m.tat, ...(m.taten || [])].filter(Boolean));
const ueberschneidung = e => e ? inst(e.date).find(x => x.id !== e.id && !x.off && ueberlappt(x, e)) : null;
// ---------- Ganzen eingelesenen Plan verschieben (alle Termine mit quelle = id des Plans) ----------
// Nächstes Vorkommen ab einem Tag (wöchentlich) oder einfach das Datum (einmalig); null, wenn die Reihe vorbei ist
function erstesAb(e, ab) {
  if (e.wd === undefined) return e.date;
  const s = e.from && e.from > ab ? e.from : ab, d = plusTage(s, (e.wd - wd(s) + 7) % 7);
  return e.until && d > e.until ? null : d;
}
// Was mitwandert: laufende Reihen und einmalige Termine ab dieser Woche. Liegt alles weiter zurück, der ganze Plan.
function planTermine(id) {
  const h = heuteIso(), mo = montag(h), evs = D.events.filter(e => e.quelle === id && erstesAb(e, h)), neu = evs.filter(e => e.wd !== undefined || e.date >= mo);
  return neu.length ? neu : evs;
}
const planBeginn = evs => evs.map(e => erstesAb(e, heuteIso())).sort()[0];
function planVorschau(id, n) {
  const p = D.plans.find(x => x.id === id); if (!p) return { fehler: 'plan_id unbekannt' };
  if (!Number.isInteger(n) || !n || Math.abs(n) > 366) return { fehler: 'tage ungültig' };
  const evs = planTermine(id); if (!evs.length) return { fehler: 'der Plan hat keine Termine mehr' };
  const alt = planBeginn(evs), neu = plusTage(alt, n); if (n < 0 && neu < heuteIso()) return { fehler: 'der neue Beginn läge in der Vergangenheit' };
  return { id: uid(), planId: id, name: p.name, n: evs.length, tage: n, alt, neu, applied: false };
}
function planSchieben(v) {
  if (v.applied || v.weg) return false;
  const h = heuteIso(), evs = planTermine(v.planId); if (!evs.length || !D.plans.some(p => p.id === v.planId)) return false;
  const dt = (l, ok = () => true) => (l || []).filter(ok).map(d => plusTage(d, v.tage)), mv = (m, ok = () => true) => Object.fromEntries(Object.entries(m || {}).filter(([d]) => ok(d)).map(([d, z]) => [plusTage(d, v.tage), z]));
  v.u = { ids: D.events.filter(e => e.quelle === v.planId).map(e => e.id), alle: JSON.parse(JSON.stringify(evs)) };
  evs.forEach(e => {
    if (e.wd === undefined) { e.date = plusTage(e.date, v.tage); e.skip = dt(e.skip); e.moves = mv(e.moves); e.done = []; return; }
    const neu = plusTage(erstesAb(e, h), v.tage), start = { from: neu, wd: wd(neu), ...(e.until ? { until: plusTage(e.until, v.tage) } : {}), done: [] };
    if (erstesAb(e, e.from || h) < h) { // Die Reihe läuft schon: Vergangenes bleibt stehen, der Rest beginnt neu
      D.events.push({ ...JSON.parse(JSON.stringify(e)), ...start, id: uid(), skip: dt(e.skip, d => d >= h), moves: mv(e.moves, d => d >= h) }); e.until = plusTage(h, -1);
    } else Object.assign(e, start, { skip: dt(e.skip), moves: mv(e.moves) });
  });
  planTatenFest(v); v.applied = true; speichern(); return true;
}
function planZurueck(v) {
  if (!v.applied || v.zurueck || !D.plans.some(p => p.id === v.planId)) return false;
  D.events = D.events.filter(e => e.quelle !== v.planId || v.u.ids.includes(e.id));
  v.u.alle.forEach(a => { const i = D.events.findIndex(e => e.id === a.id); if (i >= 0) D.events[i] = JSON.parse(JSON.stringify(a)); });
  planTatenFest(v); v.zurueck = true; speichern(); return true;
}
// Ältere Einzel-Änderungen an diesen Terminen lassen sich danach nicht mehr einzeln zurücknehmen (sie kennen nur das alte Datum)
function planTatenFest(v) { alleTaten().forEach(x => { if (x.u && (v.u.ids.includes(x.u.evId) || x.u.neu.some(i => v.u.ids.includes(i)))) x.fest = true; }); }
const pvFinde = id => { const m = D.msgs.find(y => y.pv && y.pv.id === id); return m ? m.pv : null; };
const LAST = () => ['', t('load_1'), t('load_2'), t('load_3')];
function fuehreAus(ak, e) {
  const ev = D.events.find(x => x.id === e.id); if (!ev) return { who: 'mb', text: t('r_not_found') };
  const mk = (label, o) => ({ id: uid(), art: ak.art, label, t: e.t, k: e.k, date: e.date, tag: tagKurz(e.date), zeit: `${e.s}–${e.e}`, iid: e.iid, ...o });
  if (ak.art === 'move') {
    const dauer = min(e.e) - min(e.s), date = ak.date || e.date;
    let s = ak.delta != null ? min(e.s) + ak.delta : ak.s != null ? ak.s : min(e.s); s = Math.max(0, Math.min(s, 1440 - dauer));
    if (date === e.date && s === min(e.s)) return { who: 'mb', text: t('r_already', { title: e.t, day: tagWort(date), s: e.s }) };
    if (date < heuteIso()) return { who: 'mb', text: t('r_past') };
    const ns = hm2(s), ne = hm2(s + dauer); let nid = e.id;
    const u = tat(e.id, () => {
      if (date === e.date) { ev.moves = ev.moves || {}; if (ev.wd === undefined && ns === ev.s) delete ev.moves[date]; else ev.moves[date] = { s: ns, e: ne }; }
      else if (ev.wd !== undefined) { ev.skip = [...(ev.skip || []), e.date]; const n = { id: uid(), t: ev.t, sub: ev.sub, k: ev.k, s: ns, e: ne, date, load: ev.load, notiz: ev.notiz || '', quelle: ev.quelle }; D.events.push(n); nid = n.id; }
      else { ev.date = date; ev.s = ns; ev.e = ne; ev.moves = {}; ev.skip = []; ev.done = []; }
    });
    const kf = ueberschneidung(byIid(nid + '@' + date)), wo = date !== e.date ? tagKurz(date) + ' ' : '';
    return { who: 'mb', text: t('r_moved', { title: e.t, day: tagWort(date), s: ns, e: ne }) + (kf ? t('r_overlap', { with: kf.t }) : ''), tat: mk(t('moved_label'), { date, tag: tagKurz(date), von: `${date !== e.date ? tagKurz(e.date) + ' ' : ''}${e.s}–${e.e}`, zeit: `${ns}–${ne}`, iid: nid + '@' + date, u, kurz: t('toast_moved', { title: e.t, when: `${wo}${ns}–${ne}` }) + (kf ? t('toast_overlap', { with: kf.t }) : '') }) };
  }
  if (ak.art === 'aus' || (ak.art === 'weg' && ev.wd !== undefined)) {
    if (e.off) return { who: 'mb', text: t('r_cancel', { title: e.t, day: tagWort(e.date) }) };
    const u = tat(e.id, () => { ev.skip = [...(ev.skip || []), e.date]; });
    return { who: 'mb', text: t('r_cancel', { title: e.t, day: tagWort(e.date) }) + (ev.wd !== undefined ? t('r_other_weeks') : ''), tat: mk(t('cancels_label'), { u, kurz: t('toast_cancel', { title: e.t, day: tagWort(e.date) }) }) };
  }
  if (ak.art === 'weg') {
    const u = tat(e.id, () => { D.events = D.events.filter(x => x.id !== e.id); });
    return { who: 'mb', text: t('r_deleted', { title: e.t, day: tagWort(e.date) }), tat: mk(t('deleted_label'), { iid: null, u, kurz: t('toast_deleted', { title: e.t }) }) };
  }
  if (ak.art === 'done') {
    if (e.done) return { who: 'mb', text: t('r_done', { title: e.t }) };
    const u = tat(e.id, () => { ev.done = [...(ev.done || []), e.date]; });
    return { who: 'mb', text: t('r_done', { title: e.t }), tat: mk(t('done_label'), { u, kurz: t('toast_done', { title: e.t }) }) };
  }
  return { who: 'mb', text: t('r_cant') };
}
// Neuen Termin sofort eintragen und die Erledigt-Karte dazu liefern
function eintragen(x, woech, quelle) {
  let neu; const u = tat(null, () => { neu = terminAnlegen({ ...x, quelle: quelle || 'chat' }, woech); }), kf = ueberschneidung(byIid(neu.id + '@' + x.date));
  return { who: 'mb', text: t('r_entered', { title: x.t, day: tagWort(x.date), s: x.s, e: x.e, weekly: woech ? ', ' + t('every_week_lc') : '' }) + (x.notiz ? t('r_details') : '') + (kf ? t('r_overlap', { with: kf.t }) : ''), tat: { id: uid(), art: 'neu', label: t('entered_status'), t: x.t, k: x.k, date: x.date, tag: woech ? `${tage(wd(x.date))} · ${t('every_week_lc')}` : tagKurz(x.date), zeit: `${x.s}–${x.e}`, iid: neu.id + '@' + x.date, u, kurz: t('toast_entered', { title: x.t, when: `${tagKurz(x.date)} ${x.s}` }) + (kf ? t('toast_overlap', { with: kf.t }) : '') } };
}

// ================= Sprache verstehen (feste deutsche Regeln, keine KI) =================
const ZAHLW = { eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12 };
const WTAG = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonnabend: 5, sonntag: 6 };
const KTAG = { mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };
const MONW = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const WT_RE = '(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag)';
const EINH = '(?!\\d|[.:,]\\d|\\s*(?:km|kilometer|min\\b|minuten|m\\b|meter|mal\\b|x\\b|×|kg|wdh|sätze|stunden?\\b|std\\b|h\\b|tagen?\\b|wochen?\\b|runden?\\b|prozent|%))';
const maske = (x, bereiche) => { const c = x.split(''); bereiche.forEach(({ i, l }) => { for (let k = i; k < i + l && k < c.length; k++) c[k] = ' '; }); return c.join(''); };
function zeitenIn(x) {
  const out = [], hmm = (h, m) => { h = +h; m = +(m || 0); return h > 24 || m > 59 ? null : h * 60 + m; };
  const add = (m, s, e) => { if (s == null || s >= 1440) return; const i = m.index, l = m[0].length; if (out.some(o => i < o.i + o.l && i + l > o.i)) return; out.push({ i, l, s, e: e != null && e <= 1440 ? e : null }); };
  const lauf = (re, fn) => { let m; while ((m = re.exec(x))) fn(m); };
  lauf(new RegExp('(?:von\\s+|um\\s+|ab\\s+)?\\b(\\d{1,2})(?:[:.](\\d{2}))?\\s*(?:uhr\\s*)?(?:-|–|bis)\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*uhr)?' + EINH, 'g'), m => add(m, hmm(m[1], m[2]), hmm(m[3], m[4])));
  lauf(/(?:um\s+|ab\s+|auf\s+|gegen\s+)?\b(\d{1,2})[:.](\d{2})(?:\s*uhr)?/g, m => add(m, hmm(m[1], m[2])));
  lauf(new RegExp('(?:um\\s+|ab\\s+|auf\\s+|gegen\\s+)?\\b(\\d{1,2})\\s*uhr(?:\\s*(\\d{2})' + EINH + ')?', 'g'), m => add(m, hmm(m[1], m[2])));
  lauf(/(?:um\s+|ab\s+|auf\s+|gegen\s+)?halb\s+(\d{1,2}|eins|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)\b/g, m => { const h = +m[1] || ZAHLW[m[1]]; add(m, (h - 1) * 60 + 30); });
  lauf(new RegExp('\\b(?:um|ab|auf|gegen)\\s+(\\d{1,2})' + EINH, 'g'), m => add(m, hmm(m[1])));
  return out.sort((a, b) => a.i - b.i);
}
function pmFix(z, umfeld) {
  if (!z) return z;
  const frueh = /morgens|\bfrüh\b|vormittag|nachts/.test(umfeld), spaet = /abends|nachmittag|\bspät\b/.test(umfeld);
  const f = x => x == null ? x : ((!frueh && x < 7 * 60) || (spaet && x < 12 * 60)) ? x + 720 : x;
  const s = f(z.s); let e = f(z.e);
  if (e != null && e <= s) e = e + 720 <= 1440 && e + 720 > s ? e + 720 : null;
  return { ...z, s, e };
}
function dauerIn(x) {
  let m;
  if ((m = x.match(/(\d{1,3})\s*(?:min\b|minuten)/))) return +m[1];
  if ((m = x.match(/(\d+)(?:[.,](\d))?\s*(?:stunden?\b|std\b)/))) return Math.round((+m[1] + (m[2] ? +m[2] / 10 : 0)) * 60);
  if (/anderthalb|eineinhalb/.test(x)) return 90;
  if (/halbe stunde/.test(x)) return 30;
  if (/eine stunde/.test(x)) return 60;
  if (/zwei stunden/.test(x)) return 120;
  return null;
}
function deltaIn(x) {
  const m = x.match(/(\d{1,3}|eine halbe|eine|halbe|anderthalb|zwei|drei)\s*(stunden?|std\b|min\w*)\s*(später|früher|nach hinten|nach vorn)/);
  if (!m) return null;
  const n = { 'eine halbe': .5, halbe: .5, eine: 1, anderthalb: 1.5, zwei: 2, drei: 3 }[m[1]] ?? +m[1];
  return Math.round(/^min/.test(m[2]) ? n : n * 60) * (/früher|vorn/.test(m[3]) ? -1 : 1);
}
function datumIn(x) {
  const h = heuteIso(), jahr = vonIso(h).getFullYear();
  const bau = (m, tag, mon, j) => { if (tag < 1 || tag > 31 || mon < 1 || mon > 12) return null; const y = j ? (String(j).length === 2 ? 2000 + +j : +j) : jahr; let d = `${y}-${pad(mon)}-${pad(tag)}`; if (!j && d < h) d = `${y + 1}-${pad(mon)}-${pad(tag)}`; return { i: m.index, l: m[0].length, date: d }; };
  let m = x.match(/(?:am\s+)?\b(\d{1,2})\.\s?(\d{1,2})\.(\d{4}|\d{2})?/);
  if (m) { const r = bau(m, +m[1], +m[2], m[3]); if (r) return r; }
  m = x.match(new RegExp('(?:am\\s+)?\\b(\\d{1,2})\\.?\\s+(' + MONW.join('|') + ')(?:\\s+(\\d{4}))?'));
  if (m) return bau(m, +m[1], MONW.indexOf(m[2]) + 1, m[3]);
  return null;
}
function naechster(w, s, naechsteWoche) {
  const h = heuteIso(); if (naechsteWoche) return plusTage(montag(h), 7 + w);
  let d = h; for (let i = 0; i < 7; i++) { if (wd(d) === w && !(i === 0 && s != null && s <= jetztMin())) return d; d = plusTage(d, 1); }
  return plusTage(h, 7);
}
function tagNennungen(x, s, dm) {
  const h = heuteIso(), out = [], nw = /nächste[nr]?\s+woche|kommende[nr]?\s+woche/.test(x); let m;
  const R = /übermorgen|\bmorgen\b|\bheute\b/g;
  while ((m = R.exec(x))) out.push({ i: m.index, l: m[0].length, date: plusTage(h, m[0] === 'heute' ? 0 : m[0] === 'morgen' ? 1 : 2) });
  const W = new RegExp('(?:am\\s+|jeden\\s+|nächsten\\s+|diesen\\s+)?\\b(' + WT_RE + ')(s)?\\b', 'g');
  while ((m = W.exec(x))) out.push({ i: m.index, l: m[0].length, wd: WTAG[m[1]], pl: !!m[2] || /jeden/.test(m[0]), date: naechster(WTAG[m[1]], s, nw) });
  const K = /\b(mo|di|mi|do|fr|sa|so)\.?(?=\s+(?:um\s+)?\d)/g;
  while ((m = K.exec(x))) out.push({ i: m.index, l: m[0].length, wd: KTAG[m[1]], date: naechster(KTAG[m[1]], s, nw) });
  if (dm) out.push({ i: dm.i, l: dm.l, date: dm.date });
  return out.sort((a, b) => a.i - b.i);
}
function wtageIn(x) {
  const out = new Set(); let m;
  const B = new RegExp('(' + WT_RE + ')s?\\s+bis\\s+(' + WT_RE + ')s?', 'g');
  while ((m = B.exec(x))) { let a = WTAG[m[1]]; const b = WTAG[m[2]]; for (let n = 0; n < 7; n++) { out.add(a); if (a === b) break; a = (a + 1) % 7; } }
  x = x.replace(B, y => ' '.repeat(y.length));
  const W = new RegExp('\\b(' + WT_RE + ')s?\\b', 'g'); while ((m = W.exec(x))) out.add(WTAG[m[1]]);
  if (/wochenende/.test(x)) { out.add(5); out.add(6); }
  if (/werktags|wochentags|unter der woche/.test(x)) [0, 1, 2, 3, 4].forEach(y => out.add(y));
  if (/jeden tag|täglich/.test(x)) [0, 1, 2, 3, 4, 5, 6].forEach(y => out.add(y));
  return [...out].sort();
}
const SPORTW = [
  [/intervall/, 'Intervalle'], [/tempolauf|tempodauerlauf/, 'Tempolauf'], [/\b(lauf|läuf|jogg|dauerlauf)/, 'Lauf'],
  [/kraft|\bgym\b|fitnessstudio|hantel|gewichte/, 'Krafttraining'], [/fu(ß|ss)ball|kicken/, 'Fußball'], [/schwimm/, 'Schwimmen'],
  [/rennrad|fahrrad|radfahr|radtour|\brad\b|radeln|biken/, 'Radfahren'], [/yoga/, 'Yoga'], [/dehn|mobil|stretch/, 'Mobility'],
  [/physio/, 'Physio'], [/\breha/, 'Reha'], [/\bspiel\b|punktspiel|testspiel|turnier|wettkampf/, 'Spiel'], [/workout|\bfitness/, 'Fitness'],
  [/training|\beinheit\b|\bsport\b/, 'Training'],
];
const LEER = /^(ich|wir|du|gehe?|geh|mache?|mach|will|möchte|muss|habe?|hab|haben|bin|am|um|uhr|bitte|trage?|trag|ein|eintragen|neuen?|neuer|termin|noch|dann|mal|heute|morgen|übermorgen|jede[nrs]?|immer|woche|wöchentlich|nächste[nrs]?|diese[nrs]?|kommende[nrs]?|abends|morgens|nachmittags|mittags|vormittags|früh|ist|steht|an|plane?|möbius)$/i;
const RANDW = /^(zum|zur|zu|in|im|die|der|das|den|dem|einen|eine|einem|und|für|von|ab|mit|auf|bei|beim|wegen)$/i;
function titelUndInhalt(orig, weg) {
  let w = maske(orig, weg).replace(/[„“"«»!?]/g, ' ').split(/[\s,;]+/).map(x => x.replace(/\.$/, '')).filter(x => x && !LEER.test(x));
  const trimm = a => { a = a.slice(); while (a.length && RANDW.test(a[0])) a.shift(); while (a.length && RANDW.test(a[a.length - 1])) a.pop(); return a; };
  const sp = SPORTW.find(([re]) => re.test(w.join(' ').toLowerCase()));
  if (sp) return { t: sp[1], inhalt: trimm(w.filter(x => !sp[0].test(x.toLowerCase()))).join(' ') };
  w = trimm(w); if (!w.length) return { t: 'Termin', inhalt: '' };
  let j = w.findIndex((x, i) => i > 0 && RANDW.test(x)); if (j < 0 || j > 3) j = Math.min(3, w.length);
  const rest = w.slice(j); while (rest.length && RANDW.test(rest[rest.length - 1])) rest.pop();
  return { t: gross(w.slice(0, j).join(' ')), inhalt: rest.join(' ') };
}

// ---------- Erster Start: aus einer freien Erzählung die Angaben und feste Termine ablesen ----------
const SPORT_ERK = [[/\b(lauf|läuf|jogg|run|corsa)/, 'laufen'], [/kraft|\bgym\b|fitnessstudio|hantel|gewichte|strength|palestra/, 'kraft'], [/fu(ß|ss)ball|kicken|football|soccer|calcio/, 'fussball'], [/rennrad|fahrrad|radfahr|\brad\b|radeln|biken|cycling|\bbike|bici/, 'rad'], [/schwimm|swim|nuoto/, 'schwimmen'], [/\bfitness(?!studio)|yoga|workout/, 'fitness']];
const SONST_RE = /tennis|handball|basketball|volleyball|boxen|klettern|tanzen|turnen|leichtathletik|hockey|rudern|reiten|kampfsport|judo|karate|badminton|tischtennis|golf|triathlon|skifahren/g;
const PFLICHTW = [[/berufsschule/, 'Berufsschule'], [/schule|unterricht/, 'Schule'], [/\buni\b|vorlesung|hochschule/, 'Uni'], [/ausbildung/, 'Ausbildung'], [/schicht/, 'Schicht'], [/arbeit|büro|\bjob\b|dienst(?!ag)/, 'Arbeit']];
const TRAINW = /train|einheit|\bsport|workout|\blauf|läuf|jogg/;
const nah = (x, i, re, n = 45) => re.test(x.slice(Math.max(0, i - n), i + n));
function freiStellen(x) {
  const stellen = [], tageSet = new Set(), F = /\bfrei\b|ruhetag|trainingsfrei|kein training|keinen sport/g; let m;
  const treffer = s => { const T = new RegExp('\\b(' + WT_RE + ')s?\\b|wochenende', 'g'), l = []; let k; while ((k = T.exec(s))) l.push({ i: k.index, l: k[0].length, w: k[1] ? [WTAG[k[1]]] : [5, 6] }); return l; };
  const kette = /^\s*(?:,|und|oder|sowie)?\s*(?:am\s+|an\s+)?$/, stoert = s => s.length > 32 || /\d/.test(s) || SPORTW.some(([re]) => re.test(s));
  while ((m = F.exec(x))) {
    const a = Math.max(0, m.index - 60, x.lastIndexOf('.', m.index) + 1), davor = x.slice(a, m.index); let off = a, gruppe = [], l = treffer(davor);
    if (l.length && !stoert(davor.slice(l[l.length - 1].i + l[l.length - 1].l))) { gruppe = [l[l.length - 1]]; for (let n = l.length - 2; n >= 0; n--) { if (kette.test(davor.slice(l[n].i + l[n].l, gruppe[0].i))) gruppe.unshift(l[n]); else break; } }
    else { off = m.index + m[0].length; const danach = x.slice(off, off + 40).split(/[.\d]/)[0]; l = treffer(danach); if (l.length && !stoert(danach.slice(0, l[0].i))) { gruppe = [l[0]]; for (let n = 1; n < l.length; n++) { const g = gruppe[gruppe.length - 1]; if (kette.test(danach.slice(g.i + g.l, l[n].i))) gruppe.push(l[n]); else break; } } }
    gruppe.forEach(g => { g.w.forEach(y => tageSet.add(y)); stellen.push({ i: off + g.i, l: g.l }); });
  }
  return { stellen, tage: [...tageSet].sort() };
}
function termineAusErz(text) {
  let x = text.toLowerCase().replace(/\s+/g, ' ');
  x = maske(x, freiStellen(x).stellen);
  const zs = zeitenIn(x), out = [];
  zs.forEach((roh, n) => {
    const a = Math.max(n ? zs[n - 1].i + zs[n - 1].l : 0, x.lastIndexOf('.', roh.i) + 1), bMax = n + 1 < zs.length ? zs[n + 1].i : x.length, punkt = x.indexOf('.', roh.i + roh.l), b = punkt >= 0 && punkt < bMax ? punkt : bMax;
    let davor = x.slice(a, roh.i); const danach = x.slice(roh.i + roh.l, b);
    const ersterTag = davor.search(new RegExp('\\b' + WT_RE + 's?\\b|wochenende|werktags')); if (n && ersterTag > 0) { const kopf = davor.slice(0, ersterTag), schnitt = Math.max(kopf.lastIndexOf(' und '), kopf.lastIndexOf(','), kopf.lastIndexOf(' dann '), kopf.lastIndexOf(' außerdem ')); if (schnitt >= 0) davor = davor.slice(schnitt + 1); }
    const z = pmFix(roh, davor.slice(-30) + danach.slice(0, 20));
    let tg = wtageIn(davor);
    if (!tg.length) { const m = danach.match(new RegExp('^\\s*(?:(?:am|an|jeden|immer)\\s+)?((?:' + WT_RE + 's?|wochenende)(?:(?:\\s*,\\s*|\\s+und\\s+)(?:am\\s+)?' + WT_RE + 's?)*)')); if (m) tg = wtageIn(m[1]); else if (n + 1 === zs.length) tg = wtageIn(danach); }
    const letzter = (liste, s) => { let best = null; liste.forEach(([re, name]) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(s))) if (!best || m.index > best.i) best = { i: m.index, name }; }); return best; };
    const erster = (liste, s) => { let best = null; liste.forEach(([re, name]) => { const m = s.match(re); if (m && (!best || m.index < best.i)) best = { i: m.index, name }; }); return best; };
    const spD = letzter(SPORTW, davor), pfD = letzter(PFLICHTW, davor);
    let art = null, name = '';
    if (spD && (!pfD || spD.i > pfD.i)) { art = 'tr'; name = spD.name; } else if (pfD) { art = 'pf'; name = pfD.name; }
    else { const spN = erster(SPORTW, danach), pfN = erster(PFLICHTW, danach); if (spN && (!pfN || spN.i < pfN.i)) { art = 'tr'; name = spN.name; } else if (pfN) { art = 'pf'; name = pfN.name; } else if (/trainier/.test(davor)) { art = 'tr'; name = 'Training'; } }
    if (!art) return;
    if (!tg.length) { if (art === 'pf') tg = [0, 1, 2, 3, 4]; else return; }
    const e = z.e != null ? z.e : Math.min(1440, z.s + (art === 'tr' ? (D.profil.dauer || 60) : 60));
    tg.forEach(w => out.push({ id: uid(), t: name, sub: artName(art), k: art, s: hm2(z.s), e: hm2(e), date: null, wd: w, load: art === 'tr' ? 2 : undefined, uns: e <= z.s || e - z.s > 10 * 60 }));
  });
  return out;
}
function artAus(x) { x = (x || '').toLowerCase(); return /schule|schüler|gymnasium|abitur|\babi\b|\bklasse\b|unterricht|school|scuola/.test(x) && !/berufsschule/.test(x) ? 'schule' : /\buni\b|studi|vorlesung|ausbildung|azubi|berufsschule|hochschule|university|università/.test(x) ? 'uni' : /arbeit|\bjob\b|schicht|dienst(?!ag)|büro|beruf|startup|start-up|firma|selbstständig|gründ|work|lavoro/.test(x) ? 'dienst' : null; }
function alltagKurz(text) {
  let s = (text || '').replace(/(?:ich hei(?:ß|ss)e|mein name ist|my name is|mi chiamo)\s+[A-Za-zÄÖÜäöüß]+[.,]?\s*/i, '').trim().split(/(?<=[.!?])\s+/)[0] || '';
  s = s.replace(/^(?:also|ja|äh|ähm|hallo|well|so|allora|und|and|e|dann)[, ]+/i, '').replace(/[.!?]+$/, '').trim(); s = gross(s);
  if (s.length > 80) { s = s.slice(0, 80); s = s.slice(0, Math.max(40, s.lastIndexOf(' '))) + ' …'; }
  return s;
}
const PF_SPORT = () => ({ laufen: t('sp_laufen'), kraft: t('sp_kraft'), fussball: t('sp_fussball'), rad: t('sp_rad'), schwimmen: t('sp_schwimmen'), fitness: t('sp_fitness'), sonst: t('sp_sonst') });
function alltagLesen(text) {
  const x = text.toLowerCase().replace(/\s+/g, ' '), p = D.profil, v = [];
  const nm = text.match(/(?:ich hei(?:ß|ss)e|mein name ist|my name is|mi chiamo)\s+([A-Za-zÄÖÜäöüß]{2,})/i);
  if (nm) { D.name = gross(nm[1]); v.push(D.name); }
  const art = artAus(x); if (art) p.art = art;
  p.alltag = alltagKurz(text); if (p.alltag) v.push(p.alltag);
  const sp = []; SPORT_ERK.forEach(([re, id]) => { if (re.test(x)) sp.push(id); });
  const sonst = [...new Set(x.match(SONST_RE) || [])];
  if (sonst.length) { sp.push('sonst'); const alt = (p.ft.k1 || '').toLowerCase(); const neu = sonst.filter(y => !alt.includes(y)).map(gross); if (neu.length) p.ft.k1 = [p.ft.k1, neu.join(', ')].filter(Boolean).join(', '); }
  if (sp.length) { p.sport = sp; sp.forEach(id => v.push(id === 'sonst' ? sonst.map(gross).join(', ') : PF_SPORT()[id])); }
  const DR = /(\d{1,3})\s*(?:min\b|minuten)|(\d)(?:[.,](\d))?\s*(?:stunden?\b|std\b)|anderthalb|eineinhalb|eine stunde|halbe stunde/g; let m;
  while ((m = DR.exec(x))) { if (!nah(x, m.index, TRAINW)) continue; const d = dauerIn(m[0]); if (d) { p.dauer = [30, 45, 60, 90].reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a); v.push(`${p.dauer} min`); break; } }
  const ZT = [[/abends|nach der (?:schule|arbeit|uni)|nach feierabend|nachmittags|evening/g, 'abends'], [/morgens|\bfrüh\b|vor der (?:schule|arbeit|uni)|morning/g, 'morgens'], [/mittags|mittagspause|noon|lunch/g, 'mittags']];
  const treffer = []; ZT.forEach(([re, val]) => { let k; while ((k = re.exec(x))) treffer.push({ val, nahe: nah(x, k.index, TRAINW, 40) }); });
  const zt = (treffer.find(y => y.nahe) || (new Set(treffer.map(y => y.val)).size === 1 ? treffer[0] : null));
  if (zt) { p.zeit = zt.val; v.push(t('p_' + (zt.val === 'abends' ? 'evening' : zt.val === 'morgens' ? 'morning' : 'noon'))); }
  if (/wochenende[^.]{0,40}(hart|lang|intensiv|spiel)|(hart|lang|intensiv|spiel)[^.]{0,40}wochenende/.test(x)) p.hart = 'we';
  else if (/unter der woche[^.]{0,40}(hart|intensiv)|(hart|intensiv)[^.]{0,40}unter der woche/.test(x)) p.hart = 'woche';
  const fr = freiStellen(x).tage; if (fr.length) { p.frei = fr; v.push(t('free_prefix') + fr.map(w => tage(w)).join(', ')); }
  p.erz = text.trim(); p.erzV = v; A.es.termine = null;
  const n = erzT().length; if (n) v.push(tn('fixed', n));
  speichern(); return v;
}
const erzT = () => A.es.termine || (A.es.termine = D.profil.erz ? termineAusErz(D.profil.erz) : []);

// ---------- Konto, KI, Pro ----------
const authDa = () => !!(window.MoebiusAuth && window.MoebiusAuth.isConfigured());
const kiAn = () => !!(authDa() && A.user && window.MoebiusAuth.hasInvite(A.user) && D.ki !== false && D.kiConsent);
const kiMoeglich = () => !!(authDa() && A.user && window.MoebiusAuth.hasInvite(A.user));
const isPro = () => DB.isPro() || !!(A.user && window.MoebiusAuth && window.MoebiusAuth.hasPro(A.user));
function trackUmami(name, props) { try { if (window.umami && typeof window.umami.track === 'function') window.umami.track(name, props || undefined); } catch (e) { /* ignore */ } }
