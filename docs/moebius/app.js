/* möbius PWA · Steuerung: Klicks, Eingaben, Mikro, Zeichnen, Start. Verbindet Kern (core.js), Ansichten (views.js), Chat (chat.js)
 * mit dem Unterbau: db.js (Speicher), auth.js (Konto), ai-import.js (Plan per KI), pdf-parser.js (Vorlagen-PDF), engine.js (.ics), billing.js (Pro). */
"use strict";

const root = document.getElementById('app');
const VOR = { toast: null };
const AI = () => window.MoebiusAiImport;

// ---------- Zeichnen ----------
function zeichne() {
  if (A.scene === 'erststart') return seiteErststart();
  if (A.scene === 'chat') return seiteChat();
  if (A.scene === 'woche') return seiteWoche();
  if (A.scene === 'einlesen') return seiteEinlesen();
  if (A.scene === 'zusammen') return seiteZusammen();
  return seiteStart();
}
function render() {
  const akt = document.activeElement, fokus = akt && root.contains(akt) ? { sel: akt.getAttribute('data-f') ? `[data-f="${akt.getAttribute('data-f')}"]` : akt.hasAttribute('data-chatinput') ? '[data-chatinput]' : akt.hasAttribute('data-imptext') ? '[data-imptext]' : akt.hasAttribute('data-emailinput') ? '[data-emailinput]' : akt.hasAttribute('data-codeinput') ? '[data-codeinput]' : akt.hasAttribute('data-inviteinput') ? '[data-inviteinput]' : akt.hasAttribute('data-linkinput') ? '[data-linkinput]' : akt.getAttribute('data-ft') ? `[data-ft="${akt.getAttribute('data-ft')}"]` : null, s: akt.selectionStart, e: akt.selectionEnd } : null;
  const scroll = {}; root.querySelectorAll('[data-area]').forEach(el => { if (el.scrollTop) scroll[el.dataset.area] = el.scrollTop; });
  root.innerHTML = `<div class="screen sc-${A.scene} ${A.scene === 'erststart' ? 'es-screen' : ''}">${zeichne()}${hoerBlock()}${toast()}</div>`;
  root.querySelectorAll('[data-area]').forEach(el => { if (scroll[el.dataset.area] && el.dataset.area !== 'verlauf') el.scrollTop = scroll[el.dataset.area]; });
  const v = root.querySelector('.verlauf'); if (v) { v.scrollTop = A.unten || !scroll.verlauf ? v.scrollHeight : scroll.verlauf; A.unten = false; }
  if (fokus && fokus.sel) { const el = root.querySelector(fokus.sel); if (el) { el.focus({ preventScroll: true }); try { if (fokus.s != null) el.setSelectionRange(fokus.s, fokus.e); } catch (e) { /* type=date/time */ } } }
  if (A.fokus) { const el = root.querySelector(A.fokus); if (el) { el.focus(); if (el.setSelectionRange && el.type !== 'date' && el.type !== 'time' && el.type !== 'email') { const n = el.value.length; try { el.setSelectionRange(n, n); } catch (e) { /* ignore */ } } } A.fokus = null; }
  A.neu = {}; A.wisch = null;
}
function geh(sc) { if (A.scene !== sc) { A.scene = sc; A.sheet = null; A.sprach = false; } render(); }
function oeffne(sheet, fokus) { A.sheet = sheet; A.neu = { blatt: true }; if (fokus) A.fokus = fokus; render(); }
function zu() { micStop(); A.sheet = null; A.form = null; A.lk = null; if (A.imp.liest) A.imp.liest = false; render(); }

// ---------- Mikro ----------
// webkitSpeechRecognition: hört zu, Zwischenstand landet in A.hoerText. Ziel: chat (Leiste) · gross (Sprachbereich/Erzählung) · ft:k1 (Feld) · lk (Lücke)
// Dazu der Pegel: ein AnalyserNode misst die Lautstärke, die Wellenbalken und der Mikro-Ring folgen der Stimme (statt einer festen Schleife).
const PEGEL = { ctx: null, an: null, stream: null, buf: null, raf: 0, hist: [0, 0, 0, 0, 0], glatt: 0, aus: false };
function pegelStart() {
  if (PEGEL.aus || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false);
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { PEGEL.aus = true; return Promise.resolve(false); }
  try { if (!PEGEL.ctx) PEGEL.ctx = new AC(); if (PEGEL.ctx.state === 'suspended') PEGEL.ctx.resume().catch(() => { }); } catch (e) { PEGEL.aus = true; return Promise.resolve(false); } // im Klick anlegen, sonst bleibt er auf iOS stumm
  return navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    if (!A.hoert) { stream.getTracks().forEach(t0 => t0.stop()); return false; }
    PEGEL.an = PEGEL.ctx.createAnalyser(); PEGEL.an.fftSize = 512; PEGEL.an.smoothingTimeConstant = .5; PEGEL.buf = new Uint8Array(PEGEL.an.fftSize);
    PEGEL.ctx.createMediaStreamSource(stream).connect(PEGEL.an); PEGEL.stream = stream; pegelLoop(); return true;
  }).catch(() => { PEGEL.aus = true; return false; });
}
function pegelLoop() {
  cancelAnimationFrame(PEGEL.raf);
  const tick = () => {
    if (!A.hoert || !PEGEL.an) { pegelStop(); return; }
    PEGEL.an.getByteTimeDomainData(PEGEL.buf); let q = 0; for (let i = 0; i < PEGEL.buf.length; i++) { const v = (PEGEL.buf[i] - 128) / 128; q += v * v; }
    const rms = Math.sqrt(q / PEGEL.buf.length), p = Math.min(1, Math.max(0, (rms - .008) * 7)); // 0 = still, 1 = laut
    PEGEL.hist.push(p); PEGEL.hist.shift(); PEGEL.glatt = Math.max(p, PEGEL.glatt * .82);
    const h = PEGEL.hist, folge = [h[2], h[3], h[4], h[3], h[2]]; // neuester Wert in der Mitte
    root.querySelectorAll('.welle').forEach(w => { w.classList.add('live'); const b = w.children; for (let i = 0; i < b.length; i++) b[i].style.height = Math.round(6 + (folge[i] || 0) * 24) + 'px'; });
    root.querySelectorAll('.sp-mic').forEach(b => b.style.setProperty('--pegel', PEGEL.glatt.toFixed(3)));
    PEGEL.raf = requestAnimationFrame(tick);
  };
  PEGEL.raf = requestAnimationFrame(tick);
}
function pegelStop() {
  cancelAnimationFrame(PEGEL.raf); PEGEL.raf = 0; PEGEL.hist = [0, 0, 0, 0, 0]; PEGEL.glatt = 0;
  if (PEGEL.stream) { PEGEL.stream.getTracks().forEach(t0 => t0.stop()); PEGEL.stream = null; }
  if (PEGEL.an) { try { PEGEL.an.disconnect(); } catch (e) { /* ignore */ } PEGEL.an = null; }
  root.querySelectorAll('.welle.live').forEach(w => { w.classList.remove('live'); for (const b of w.children) b.style.height = ''; });
  root.querySelectorAll('.sp-mic').forEach(b => b.style.removeProperty('--pegel'));
}
function micStart(ziel) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { A.micFehler = t('mic_unsupported'); zeigeToast(t('mic_unsupported')); render(); return; }
  micStop(true);
  A.mic = ziel; A.hoert = true; A.hoerText = ''; A.micFehler = '';
  let fertig = '';
  const los = () => { // Erkennung starten; nach dem Pegel, damit beide sauber ans Mikro kommen
    if (A.mic !== ziel || !A.hoert) return;
    const r = new SR(); r.lang = t('speechLang'); r.interimResults = true; r.continuous = ziel.gross || ziel.lk || false; r.maxAlternatives = 1; SRX = r;
    const t0 = Date.now(); let hatte = false;
    r.onresult = ev => { hatte = true; let zwischen = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const x = ev.results[i][0].transcript; if (ev.results[i].isFinal) fertig += (fertig ? ' ' : '') + x.trim(); else zwischen += x; } A.hoerText = (fertig + ' ' + zwischen).trim(); const el = root.querySelector('[data-hoertext]'); if (el) el.textContent = A.hoerText; else render(); };
    r.onerror = ev => { if (ev.error === 'no-speech' || ev.error === 'aborted') return; A.micFehler = ev.error === 'not-allowed' ? t('mic_denied') : t('mic_error'); micStop(); render(); };
    r.onend = () => {
      if (SRX !== r) return;
      if (!hatte && Date.now() - t0 < 1500 && PEGEL.stream && !ziel.ohnePegel) { ziel.ohnePegel = true; PEGEL.aus = true; pegelStop(); los(); return; } // Browser verträgt Pegel + Erkennung nicht zugleich: ohne Pegel neu
      if (A.mic && (A.mic.gross || A.mic.lk) && A.hoert && !A.mic.ende) { try { r.start(); return; } catch (e) { /* fällt durch */ } }
      micFertig();
    };
    try { r.start(); } catch (e) { A.micFehler = t('mic_error'); A.hoert = false; A.mic = null; SRX = null; render(); }
  };
  render();
  pegelStart().then(los, los);
}
function micStop(still) { const r = SRX; SRX = null; if (r) { try { r.onend = null; r.stop(); } catch (e) { /* ignore */ } } A.hoert = false; pegelStop(); const z = A.mic; A.mic = null; if (!still && z) render(); return z; }
function micFertig() {
  const z = A.mic, text = (A.hoerText || '').trim(); if (z) z.ende = true; micStop(true); A.hoerText = '';
  if (!z) { render(); return; }
  if (z.ft) { D.profil.ft[z.ft] = [D.profil.ft[z.ft], text].filter(Boolean).join(' '); speichern(); render(); return; }
  if (z.lk) { if (A.lk) A.lk.text = [A.lk.text, text].filter(Boolean).join('\n'); render(); return; }
  if (z.erz) { if (text) { const v = alltagLesen([D.profil.erz, text].filter(Boolean).join(' ')); if (!v.length) A.micFehler = t('ob_nothing'); } render(); return; }
  if (text) sende(text, z.gross ? 'chat' : 'start'); else render();
}

// ---------- Termine über Blätter ----------
function terminSpeichern() {
  const f = formLesen(); if (!f.t || !f.t.trim()) { zeigeToast(t('f_need_title')); render(); return; }
  if (!f.s || !f.e || min(f.e) <= min(f.s)) { zeigeToast(t('f_bad_time')); render(); return; }
  const k = f.k || artRaten(f.t), date = f.date || A.tag;
  if (f.id) {
    const ev = D.events.find(x => x.id === f.id); if (!ev) return zu();
    ev.t = f.t.trim(); ev.k = k; ev.s = f.s; ev.e = f.e; ev.sub = (f.sub || '').trim() || artName(k); ev.notiz = (f.notiz || '').trim(); ev.load = k === 'tr' ? (f.load || 2) : undefined;
    if (f.woechentlich && ev.wd === undefined) { ev.wd = wd(date); ev.from = date; delete ev.date; ev.moves = {}; }
    else if (!f.woechentlich && ev.wd !== undefined) { delete ev.wd; delete ev.from; delete ev.until; ev.date = date; ev.moves = {}; ev.skip = []; ev.done = []; }
    else if (ev.wd !== undefined) { ev.wd = wd(date); delete ev.moves?.[date]; }
    else ev.date = date;
    speichern(); A.tag = date; A.sheet = null; A.form = null; zeigeToast(t('toast_saved', { title: ev.t })); render(); return;
  }
  const x = { t: f.t.trim(), sub: (f.sub || '').trim() || artName(k), k, s: f.s, e: f.e, date, wd: wd(date), load: k === 'tr' ? (f.load || 2) : undefined, notiz: (f.notiz || '').trim() };
  const r = eintragen(x, !!f.woechentlich, 'hand'); A.sheet = null; A.form = null; A.tag = date; if (A.scene === 'chat' || A.scene === 'erststart') A.scene = 'start';
  zeigeToast(r.tat.kurz, () => { tatZurueck(r.tat.u); render(); }); render();
}
function terminLoeschen() {
  const f = A.form; if (!f || !f.id) return zu();
  const ev = D.events.find(x => x.id === f.id), vor = JSON.parse(JSON.stringify(ev)); D.events = D.events.filter(x => x.id !== f.id); speichern(); A.sheet = null; A.form = null;
  zeigeToast(t('toast_deleted', { title: vor.t }), () => { D.events.push(vor); speichern(); render(); }); render();
}
function moveSpeichern() {
  const f = formLesen(), e = byIid(f.iid); if (!e) return zu();
  const r = fuehreAus({ art: 'move', date: f.date || e.date, s: f.s ? min(f.s) : null, delta: null }, e); A.sheet = null; A.form = null; if (r.tat) { A.tag = r.tat.date; zeigeToast(r.tat.kurz, () => { tatZurueck(r.tat.u); render(); }); } else zeigeToast(r.text.replace(/\*\*/g, '')); render();
}
function evAktion(art, iid) {
  const e = byIid(iid); if (!e) return;
  const ev = D.events.find(x => x.id === e.id);
  if (art === 'done') { if (e.done) { ev.done = (ev.done || []).filter(d => d !== e.date); speichern(); render(); return; } const r = fuehreAus({ art: 'done' }, e); if (r.tat) zeigeToast(r.tat.kurz, () => { tatZurueck(r.tat.u); render(); }); render(); return; }
  if (art === 'off') { if (e.off) { ev.skip = (ev.skip || []).filter(d => d !== e.date); speichern(); render(); return; } const r = fuehreAus({ art: 'aus' }, e); if (r.tat) zeigeToast(r.tat.kurz, () => { tatZurueck(r.tat.u); render(); }); render(); return; }
  if (art === 'undo') { if (ev.moves) delete ev.moves[e.date]; speichern(); render(); return; }
  if (art === 'prop') { const v = vorschlag(e); if (v) { ev.moves = ev.moves || {}; ev.moves[e.date] = { s: v.s, e: v.e }; speichern(); zeigeToast(t('toast_moved', { title: e.t, when: `${v.s}–${v.e}` }), () => { delete ev.moves[e.date]; speichern(); render(); }); } render(); }
}

// ---------- Plan einlesen (Text, Erzählung, Vorlagen-PDF, KI) ----------
function impNeu(nurVorschau) {
  A.imp = { step: 0, weg: '', text: '', items: [], ab: {}, woechentlich: true, nurVorschau: false, warnungen: [] };
  if (nurVorschau === 'erz') { A.imp.items = erzT().map(x => ({ ...x })); A.imp.step = 1; A.imp.nurVorschau = true; A.imp.name = t('pl_from_story'); A.imp.icon = 'mic'; }
  oeffne('import', nurVorschau ? null : '[data-imptext]');
}
function impLesen() {
  const ta = root.querySelector('[data-imptext]'); if (ta) A.imp.text = ta.value;
  const items = textParsen(A.imp.text || ''); if (!items.length) { zeigeToast(t('imp_nothing_found')); render(); return; }
  A.imp.items = items; A.imp.step = 1; A.imp.ab = {}; A.imp.name = A.imp.name || t('pl_from_text'); A.imp.icon = A.imp.icon || 'text'; render();
}
const K_ALT = { training: 'tr', match: 'tr', u23: 'tr', individual: 'tr', team: 'pf', meal: 'pf', travel: 'pf', club: 'pf', personal: 'pr' };
const K_KI = { pflicht: 'pf', sport: 'tr', privat: 'pr' };
function impDatei(file) {
  if (!file) return;
  A.imp.liest = true; A.imp.name = file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40); A.imp.icon = /pdf/i.test(file.type) ? 'doc' : 'camera'; render();
  const fertig = (items, warnungen) => { A.imp.liest = false; if (!items.length) { zeigeToast(t('imp_nothing_found')); render(); return; } A.imp.items = items; A.imp.warnungen = warnungen || []; A.imp.step = 1; A.imp.ab = {}; items.forEach(x => { if (x.uns) A.imp.ab[x.id] = false; }); render(); };
  const fehler = (msg) => { A.imp.liest = false; zeigeToast(msg); render(); };
  const perKI = () => {
    if (!kiAn()) return fehler(kiMoeglich() ? t('imp_need_consent') : authDa() ? t('imp_need_login') : t('imp_ki_unavailable'));
    return AI().prepare(file).then(p => {
      const cached = D.importCache[p.hash];
      const run = cached ? Promise.resolve(cached) : AI().importPlan(p, heuteIso(), lang(), file.name).then(r => { D.importCache[p.hash] = r; const keys = Object.keys(D.importCache); if (keys.length > 20) delete D.importCache[keys[0]]; speichern(); trackUmami('plan_import_ki', { kind: p.kind, pages: p.pages }); return r; });
      return run.then(r0 => {
        if (r0.limit) A.kiLimit = r0.limit;
        const r = r0.plan || r0; // die Funktion antwortet { plan, limit, usage }
        const items = (r.eintraege || []).map(x => { const k = K_KI[x.kategorie] || 'pf', kk = k === 'pf' && artRaten(x.titel) === 'ex' ? 'ex' : k, s = x.start || '08:00', e = x.ende && min(x.ende) > min(s) ? x.ende : hm2(Math.min(1439, min(s) + 60)); return { id: uid(), t: String(x.titel || t('event_word')).slice(0, 40), sub: x.notizen ? String(x.notizen).slice(0, 60) : artName(kk), k: kk, s, e, date: x.wiederholung === 'einmal' && x.datum ? x.datum : null, wd: x.wiederholung === 'woechentlich' ? x.wochentag : (x.datum ? wd(x.datum) : (x.wochentag ?? null)), load: kk === 'tr' ? 2 : undefined, uns: !!x.unsicher, from: r.gueltig_von || undefined, until: r.gueltig_bis || undefined }; }).filter(x => x.date || (x.wd !== null && x.wd !== undefined));
        if (r.plan_titel) A.imp.name = String(r.plan_titel).slice(0, 40);
        A.imp.woechentlich = items.some(x => x.date === null);
        fertig(items, r.warnungen || []);
      });
    }).catch(err => {
      const code = err && (err.error || err.message);
      fehler(code === 'too_big' ? t('imp_too_big') : code === 'too_many_pages' ? t('imp_too_many_pages') : code === 'pdf_limit' ? t('imp_limit') : code === 'invite_required' || code === 'not_logged_in' ? t('imp_need_login') : (err && err.message && err.status ? err.message : t('imp_failed')));
    });
  };
  if (!/pdf/i.test(file.type) && !/\.pdf$/i.test(file.name)) return perKI();
  // Stufe 1: die kostenlose möbius-Vorlage (Mo–So-Tabelle) ohne KI. Klappt das nicht, Stufe 2: KI.
  file.arrayBuffer().then(buf => PDF.parsePlanPdf(buf.slice(0))).then(r => {
    const items = (r.events || []).filter(ev => !ev.hidden && ev.date).map(ev => { const k = K_ALT[ev.category] || 'pf', s = ev.meet || ev.start || '08:00', e = ev.end && min(ev.end) > min(s) ? ev.end : hm2(Math.min(1439, min(s) + 60)); return { id: uid(), t: String(ev.title || t('event_word')).slice(0, 40), sub: ev.notes ? String(ev.notes).slice(0, 60) : artName(k), k, s, e, date: ev.date, wd: wd(ev.date), load: k === 'tr' ? 2 : undefined, uns: false }; });
    A.imp.woechentlich = false; trackUmami('plan_import_template'); fertig(items, r.warnings || []);
  }).catch(() => perKI());
}
function impEintragen() {
  const items = A.imp.items.filter(x => !A.imp.ab[x.id]); if (!items.length) return;
  const plan = { id: uid(), name: A.imp.name || t('pl_from_text'), anzahl: items.length, datum: datumKurz(heuteIso()) + (lang() === 'en' ? '' : vonIso(heuteIso()).getFullYear()), icon: A.imp.icon || 'text' };
  D.plans.push(plan); const woech = A.imp.woechentlich;
  items.forEach(x => terminAnlegen({ ...x, quelle: plan.id }, woech && x.wd !== null && x.wd !== undefined));
  speichern(); A.sheet = null; A.scene = 'start'; const erste = inst(heuteIso()).length ? heuteIso() : (items.find(x => x.date) || {}).date || heuteIso(); A.tag = erste;
  trackUmami('plan_entered', { n: items.length });
  zeigeToast(tn('imp_done', items.length, { name: plan.name }), () => { D.events = D.events.filter(e => e.quelle !== plan.id); D.plans = D.plans.filter(p => p.id !== plan.id); speichern(); render(); }); render();
}
function planWeg(id) {
  const p = D.plans.find(x => x.id === id); if (!p) return zu(); const evs = D.events.filter(e => e.quelle === id);
  D.events = D.events.filter(e => e.quelle !== id); D.plans = D.plans.filter(x => x.id !== id); speichern(); A.sheet = null;
  zeigeToast(t('toast_plan_removed', { name: p.name }), () => { D.plans.push(p); D.events.push(...evs); speichern(); render(); }); render();
}

// ---------- Konto, KI-Einwilligung, Pro ----------
// Supabase meldet Fehler auf Englisch (err.code). Hier wird daraus ein Satz in der Sprache der App.
function authFehler(err, sonst) {
  const code = err && (err.code || err.error) || '', msg = err && err.message || '';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || /after (\d+) seconds/.test(msg)) { const m = msg.match(/after (\d+) seconds/); return t('acc_err_rate', { s: m ? m[1] : 60 }); }
  if (code === 'otp_expired' || code === 'otp_disabled' || /expired or is invalid/i.test(msg)) return t('acc_err_code');
  if (code === 'email_address_invalid' || code === 'validation_failed' || /valid email/i.test(msg)) return t('acc_err_email');
  if (code === 'email_provider_disabled' || code === 'signup_disabled') return t('acc_err_send');
  if (!code && /fetch|network|load failed/i.test(msg)) return t('acc_err_send');
  return t(sonst);
}
function kontoSenden() {
  const el = root.querySelector('[data-emailinput]'), email = (el ? el.value : A.konto.email || '').trim(); A.konto.email = email; A.konto.fehler = '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { A.konto.fehler = t('acc_err_email'); render(); return; }
  A.konto.busy = true; render();
  window.MoebiusAuth.sendCode(email).then(() => { const neu = A.konto.step === 'code'; A.konto.step = 'code'; A.tmp.code = ''; A.fokus = '[data-codeinput]'; trackUmami('login_code_sent'); if (neu) zeigeToast(t('acc_code_resent')); }).catch(err => { A.konto.fehler = authFehler(err, 'acc_err_send'); }).finally(() => { A.konto.busy = false; render(); });
}
function kontoCode() {
  const el = root.querySelector('[data-codeinput]'), code = (el ? el.value : A.tmp.code || '').replace(/\D/g, ''); A.tmp.code = code; A.konto.fehler = '';
  if (code.length !== 6) { A.konto.fehler = t('acc_err_code'); render(); return; }
  A.konto.busy = true; render();
  window.MoebiusAuth.verifyCode(A.konto.email, code).then(s => { A.user = s ? s.user : null; A.konto.step = 'email'; A.tmp.code = ''; trackUmami('login_ok'); zeigeToast(t('acc_welcome')); }).catch(err => { A.konto.fehler = authFehler(err, 'acc_err_code'); A.tmp.code = ''; A.fokus = '[data-codeinput]'; }).finally(() => { A.konto.busy = false; render(); });
}
function kontoInvite() {
  const el = root.querySelector('[data-inviteinput]'), code = (el ? el.value : A.tmp.invite || '').trim().toUpperCase(); A.tmp.invite = code; A.konto.fehler = '';
  if (!code) return; A.konto.busy = true; render();
  window.MoebiusAuth.redeemInvite(code, lang()).then(() => window.MoebiusAuth.getUser()).then(u => { A.user = u; A.tmp.invite = ''; trackUmami('invite_ok'); zeigeToast(t('acc_invite_ok')); }).catch(err => { A.konto.fehler = err && err.message && err.status ? err.message : authFehler(err, 'acc_err_invite'); }).finally(() => { A.konto.busy = false; render(); });
}
function kontoAus() { window.MoebiusAuth.signOut().catch(() => { }).finally(() => { A.user = null; A.kiHist = []; A.kiLimit = null; A.sheet = null; render(); }); }
function proKauf() {
  if (!BILL || !BILL.isConfigured()) { zeigeToast(t('pro_not_configured')); render(); return; }
  const cycle = A.tmp.cycle === 'year' ? 'year' : 'month';
  try { BILL.initializePaddle(); } catch (e) { /* Paddle lädt ggf. noch */ }
  BILL.openCheckout({ cycle, tierName: 'Pro', locale: lang() }, receipt => { DB.activatePro(Object.assign({}, receipt, { plan_cycle: cycle })).then(() => { trackUmami('pro_checkout_done'); zeigeToast(t('pro_thanks')); render(); }); }).catch(err => { zeigeToast((err && err.message) || t('pro_checkout_failed')); render(); });
  trackUmami('pro_checkout_open', { cycle });
}
function proRestore() {
  const el = root.querySelector('[data-txninput]'), code = (el ? el.value : A.tmp.txn || '').trim(); A.tmp.txn = code;
  if (!BILL.validateTransactionId(code)) { zeigeToast(t('pro_bad_txn')); render(); return; }
  DB.activatePro({ source: 'paddle-restore', transaction_id: code }).then(() => { zeigeToast(t('pro_restored')); render(); });
}

// ---------- Einstellungen: Sprache, .ics, Sicherung ----------
function download(name, inhalt, typ) { const b = new Blob([inhalt], { type: typ }), u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 800); }
function icsExport() {
  const tage = isPro() ? 56 : 7, h = heuteIso(), K = { pf: 'club', tr: 'training', ex: 'club', pr: 'personal' }, evs = [];
  for (let i = 0; i < tage; i++) inst(plusTage(h, i)).forEach(e => { if (!e.off) evs.push({ id: e.id + '-' + e.date, date: e.date, start: e.s, end: e.e, title: e.t, notes: [e.sub !== artName(e.k) ? e.sub : '', e.notiz].filter(Boolean).join(' · '), category: K[e.k] }); });
  if (!evs.length) { zeigeToast(t('st_ics_empty')); render(); return; }
  download(`moebius-${h}.ics`, E.exportIcs(evs, 'möbius', {}), 'text/calendar'); trackUmami('ics_export', { pro: isPro() ? 1 : 0, n: evs.length }); zeigeToast(tn('st_ics_done', evs.length)); render();
}
function datenExport() { speichern(); download(`moebius-sicherung-${heuteIso()}.json`, JSON.stringify(DB.exportBackup(), null, 1), 'application/json'); zeigeToast(t('st_export_done')); render(); }
function datenImport(file) {
  if (!file) return;
  file.text().then(txt => DB.importBackup(JSON.parse(txt))).then(() => { const s = DB.getAppState(); if (s) uebernimm(s); chatFrisch(); A.sheet = null; zeigeToast(t('st_import_done')); render(); }).catch(() => { zeigeToast(t('st_import_failed')); render(); });
}
function allesLoeschen() {
  micStop(true); kiStopp();
  DB.resetAll().then(() => { D = leer(); A = Object.assign(A, { scene: 'erststart', tag: heuteIso(), sheet: null, es: { step: 0, termine: null }, kiHist: [], geteilt: null, tmp: {} }); speichern(); render(); });
}
function spracheSetzen(code) { I18N.setLang(code); A.tmp.name = undefined; speichern(); render(); }

// ---------- Zusammen: freie Zeiten teilen ----------
function teilen() {
  const url = `${location.origin}${location.pathname}#z=${freiCode()}`, text = t('tg_share_msg', { name: D.name || 'möbius' });
  const kopie = () => navigator.clipboard.writeText(url).then(() => { zeigeToast(t('tg_copied')); render(); }, () => { A.tmp.link = url; zeigeToast(t('tg_copy_failed')); render(); });
  if (navigator.share) navigator.share({ title: 'möbius', text, url }).catch(kopie); else kopie();
  trackUmami('share_free_time');
}
function linkOeffnen(v) {
  const m = String(v || '').match(/#z=([A-Za-z0-9_-]+)/) || [null, String(v || '').trim()], j = freiLesen(m[1] || ''); if (!j) { zeigeToast(t('tg_bad_link')); render(); return; }
  A.geteilt = gemeinsam(j); A.tmp.link = ''; render();
}

// ---------- Erster Start ----------
function esWeiter(richtung) {
  const st = A.es.step;
  if (st === 1) { const el = root.querySelector('[data-f="esname"]'); if (el) D.name = el.value.trim(); }
  if (st === 2) { const el = root.querySelector('[data-f="esalltag"]'); if (el) { D.profil.alltag = el.value.trim(); const art = artAus(D.profil.alltag); if (art) D.profil.art = art; } }
  speichern(); A.es.step = Math.max(0, Math.min(5, st + richtung)); A.fokus = A.es.step === 1 ? '[data-f="esname"]' : A.es.step === 2 ? '[data-f="esalltag"]' : null; render();
}
function esFertig(dann) {
  const nm = root.querySelector('[data-f="esname"]'); if (nm) D.name = nm.value.trim();
  D.onboarded = true; speichern(); A.scene = 'start'; A.tag = heuteIso(); trackUmami('onboarding_done', { via: dann || 'look' });
  if (dann === 'erz') { impNeu('erz'); return; }
  if (dann === 'impneu') { impNeu(); return; }
  if (dann === 'schnell') { A.form = { k: 'tr', date: heuteIso(), s: '17:00', e: '18:00' }; oeffne('termin', '[data-f="t"]'); return; }
  if (dann === 'datei') { impNeu(); setTimeout(() => { const f = root.querySelector('[data-plandatei]'); if (f) f.click(); }, 50); return; }
  render();
}

// ---------- Klicks ----------
const KLICKBAR = '[data-a],[data-go],[data-tag],[data-woche],[data-ev],[data-plan],[data-chip],[data-prop],[data-anders],[data-undoprop],[data-neu],[data-neuw],[data-tatundo],[data-wahl],[data-pz],[data-pzok],[data-pzweg],[data-pzundo],[data-pvok],[data-pvweg],[data-pvundo],[data-ck],[data-impw],[data-pf],[data-pff],[data-pfs],[data-fk],[data-fload],[data-fw],[data-move],[data-done],[data-off],[data-evundo],[data-evprop],[data-bearbeiten],[data-weg],[data-lang],[data-cycle],[data-alltagwort],[data-id]';
function klick(ev) {
  const el = ev.target.closest(KLICKBAR); if (!el || !root.contains(el)) return;
  const d = el.dataset;
  if (d.a) return aktion(d.a, el);
  if (d.chip) return sende(d.chip, 'chat');
  if (d.tag && d.go) { A.tag = d.tag; return geh(d.go); }
  if (d.tag) { A.wisch = d.tag > A.tag ? 'links' : 'rechts'; A.tag = d.tag; return render(); }
  if (d.woche) { A.tag = plusTage(A.tag, 7 * +d.woche); return render(); }
  if (d.go) return geh(d.go);
  if (d.ev) { A.sheet = 'ev:' + d.ev; A.neu = { blatt: true }; return render(); }
  if (d.plan) return oeffne('plan:' + d.plan);
  if (d.prop) { propUebernehmen(d.prop); antworte({ who: 'mb', text: t('r_accepted'), tipps: [t('q_undo'), t('q_today')] }); return render(); }
  if (d.undoprop) { propUebernehmen(d.undoprop, true); return render(); }
  if (d.anders) { const m = D.msgs.find(x => x.prop && x.prop.id === d.anders), e = m && byIid(m.prop.iid); if (e) { A.form = { iid: e.iid, date: e.date, s: e.s }; oeffne('move'); } return; }
  if (d.neu) { neuUebernehmen(d.neu); const m = D.msgs.find(x => x.neu && x.neu.id === d.neu); if (m) antworte({ who: 'mb', text: t('r_entered_short', { title: m.neu.item.t }), tipps: [t('q_undo'), t('q_today')] }); return render(); }
  if (d.neuw) { neuUebernehmen(d.neuw, true); return render(); }
  if (d.tatundo) { tatUndo(d.tatundo); return render(); }
  if (d.wahl) { const [wid, iid] = d.wahl.split('|'); const m = D.msgs.find(x => x.wahl && x.wahl.id === wid), e = byIid(iid); if (m && e) { m.wahl.erledigt = true; const r = aendere(m.wahl.ak, e); antworte(r); if (r.tat) zeigeToast(r.tat.kurz, () => tatUndo(r.tat.id)); } return render(); }
  if (d.pz) { const [pid, i] = d.pz.split('|'), p = planFinde(pid); if (p && p.items[+i]) p.items[+i].raus = !p.items[+i].raus; speichern(); return render(); }
  if (d.pzok) { const n = planEintragen(d.pzok); antworte({ who: 'mb', text: n ? t('r_plan_entered', { n }) : t('r_plan_gone'), tipps: [t('q_undo'), t('q_week')] }); return render(); }
  if (d.pzweg) { const p = planFinde(d.pzweg); if (p) p.weg = true; offenZu(d.pzweg); speichern(); return render(); }
  if (d.pzundo) { planUndo(d.pzundo); return render(); }
  if (d.pvok) { const p = pvFinde(d.pvok); antworte(pvAnnehmen(d.pvok)); if (p && p.applied) zeigeToast(t('toast_plan_moved', { name: p.name, day: tagKw(p.neu) }), () => { planZurueck(p); render(); }); return render(); }
  if (d.pvweg) { const p = pvFinde(d.pvweg); if (p) p.weg = true; offenZu(d.pvweg); speichern(); return render(); }
  if (d.pvundo) { const p = pvFinde(d.pvundo); if (p) planZurueck(p); return render(); }
  if (d.ck) { A.imp.ab[d.ck] = !A.imp.ab[d.ck]; return render(); }
  if (d.impw) { A.imp.woechentlich = d.impw === '1'; return render(); }
  if (d.pf) { const [k, v] = d.pf.split(':'); D.profil[k] = k === 'dauer' ? +v : v; speichern(); return render(); }
  if (d.pff) { const w = +d.pff; D.profil.frei = D.profil.frei.includes(w) ? D.profil.frei.filter(x => x !== w) : [...D.profil.frei, w].sort(); speichern(); return render(); }
  if (d.pfs) { const s = D.profil.sport; D.profil.sport = s.includes(d.pfs) ? s.filter(x => x !== d.pfs) : [...s, d.pfs]; speichern(); return render(); }
  if (d.fk) { formLesen().k = d.fk; return render(); }
  if (d.fload) { formLesen().load = +d.fload; return render(); }
  if (d.fw) { const f = formLesen(); f.woechentlich = !f.woechentlich; return render(); }
  if (d.move) { const e = byIid(d.move); if (e) { A.form = { iid: e.iid, date: e.date, s: e.s }; oeffne('move'); } return; }
  if (d.done) return evAktion('done', d.done);
  if (d.off) return evAktion('off', d.off);
  if (d.evundo) return evAktion('undo', d.evundo);
  if (d.evprop) return evAktion('prop', d.evprop);
  if (d.bearbeiten) { const e = byIid(d.bearbeiten); if (e) { const ev = D.events.find(x => x.id === e.id); A.form = { id: ev.id, t: ev.t, k: ev.k, date: e.date, s: e.s, e: e.e, sub: ev.sub === artName(ev.k) ? '' : ev.sub, notiz: ev.notiz || '', load: ev.load, woechentlich: ev.wd !== undefined }; oeffne('termin', '[data-f="t"]'); } return; }
  if (d.weg) { D.weg[d.weg] = true; speichern(); return render(); }
  if (d.lang) return spracheSetzen(d.lang);
  if (d.cycle) { A.tmp.cycle = d.cycle; return render(); }
  if (d.alltagwort) { const ta = root.querySelector('[data-f="esalltag"]'); if (ta) { ta.value = [ta.value.trim(), d.alltagwort].filter(Boolean).join(ta.value.trim() ? ', ' : ''); D.profil.alltag = ta.value; speichern(); ta.focus(); } return; }
}
function aktion(a, el) {
  const d = el.dataset;
  switch (a) {
    case 'plus': return oeffne('plus');
    case 'mehr': return oeffne('mehr');
    case 'blattzu': return zu();
    case 'chatzu': micStop(true); A.scene = 'start'; A.sprach = false; return render();
    case 'chatleeren': kiStopp(); D.msgs = []; D.ktx = {}; A.kiHist = []; speichern(); return render();
    case 'schnell': A.form = { k: 'tr', date: d.datum || A.tag, s: '17:00', e: '18:00' }; return oeffne('termin', '[data-f="t"]');
    case 'termin': A.form = { k: 'tr', date: d.datum || A.tag, s: d.von || '17:00', e: d.bis || '18:00' }; A.lk = null; return oeffne('termin', '[data-f="t"]');
    case 'terminok': return terminSpeichern();
    case 'loeschtermin': return terminLoeschen();
    case 'moveok': return moveSpeichern();
    case 'luecke': A.lk = { date: d.datum, von: d.von ? min(d.von) : null, bis: d.bis ? min(d.bis) : null, text: '' }; return oeffne('luecke', '[data-f="lktext"]');
    case 'lkmic': { const ta = root.querySelector('[data-f="lktext"]'); if (ta && A.lk) A.lk.text = ta.value; if (A.hoert) return micFertig(); return micStart({ lk: true }); }
    case 'lkok': { const ta = root.querySelector('[data-f="lktext"]'); if (ta && A.lk) A.lk.text = ta.value; lueckeEintragen(); return render(); }
    case 'hinweise': return oeffne('hinweise');
    case 'hint': zeigeToast(d.t || ''); return render();
    case 'impneu': return impNeu();
    case 'implesen': return impLesen();
    case 'impback': A.imp.step = 0; A.imp.nurVorschau = false; return render();
    case 'impabbruch': A.imp.liest = false; return render();
    case 'impdatei': { const f = root.querySelector('[data-plandatei]'); if (f) f.click(); return; }
    case 'eintragen': return impEintragen();
    case 'planweg': return planWeg(d.id);
    case 'profil': return oeffne('profil');
    case 'profilok': { const el2 = root.querySelector('[data-ft="k1"]'); if (el2) D.profil.ft.k1 = el2.value; speichern(); return zu(); }
    case 'einstellungen': A.tmp.name = undefined; return oeffne('einstellungen');
    case 'nameok': { const el2 = root.querySelector('[data-f="name"]'); if (el2) D.name = el2.value.trim(); speichern(); return zu(); }
    case 'loeschen': return oeffne('loeschen');
    case 'loeschenja': return allesLoeschen();
    case 'ics': return icsExport();
    case 'export': return datenExport();
    case 'import': { const f = root.querySelector('[data-datei]'); if (f) f.click(); return; }
    case 'konto': A.konto.fehler = ''; return oeffne('konto', A.user ? null : '[data-emailinput]');
    case 'kontosenden': return kontoSenden();
    case 'kontocode': return kontoCode();
    case 'kontoemail': A.konto.step = 'email'; A.konto.fehler = ''; return render();
    case 'kontoinvite': return kontoInvite();
    case 'kontoaus': return kontoAus();
    case 'kian': D.kiConsent = true; D.ki = true; speichern(); trackUmami('ki_consent'); return render();
    case 'kiaus': D.ki = false; speichern(); return render();
    case 'kiwechsel': if (!D.kiConsent) { D.kiConsent = true; D.ki = true; } else D.ki = D.ki === false ? true : false; speichern(); return render();
    case 'pro': return oeffne('pro');
    case 'prokauf': return proKauf();
    case 'prorestore': return proRestore();
    case 'teilen': return teilen();
    case 'linkoeffnen': { const i = root.querySelector('[data-linkinput]'); return linkOeffnen(i ? i.value : A.tmp.link); }
    case 'sprich': if (A.scene === 'erststart') return micStart({ gross: true, erz: true }); A.scene = 'chat'; A.sheet = null; A.sprach = true; A.neu = { chat: true }; render(); return micStart({ gross: true });
    case 'eszuhoeren': return micStart({ gross: true, erz: true });
    case 'esneu': D.profil.erz = ''; D.profil.erzV = []; A.es.termine = null; speichern(); return micStart({ gross: true, erz: true });
    case 'tippen': micStop(true); A.sprach = false; A.fokus = '[data-chatinput]'; return render();
    case 'mic': { if (A.hoert) return micFertig(); if (d.ziel) return micStart({ ft: d.ziel }); const i = root.querySelector('[data-chatinput]'); if (i) A.tmp.chat = i.value; const chat = A.scene === 'chat'; if (chat) { const v = root.querySelector('.verlauf'); A.unten = !!v && v.scrollHeight - v.scrollTop - v.clientHeight < 40; A.sprach = true; } return micStart({ gross: chat }); } // im Chat zeigt der große Sprachbereich, dass möbius zuhört
    case 'micfertig': return micFertig();
    case 'send': { const i = root.querySelector('[data-chatinput]'); if (i && i.value.trim()) sende(i.value, A.scene === 'chat' ? 'chat' : 'start'); A.fokus = A.scene === 'chat' ? '[data-chatinput]' : null; return render(); }
    case 'stopp': kiStopp(); stromEnde(); return render();
    case 'kopie': { const m = D.msgs.find(x => x.id === d.id); if (m) navigator.clipboard?.writeText(m.text.replace(/\*\*/g, '')).then(() => { zeigeToast(t('toast_copied')); render(); }); return; }
    case 'kineu': { const last = [...D.msgs].reverse().find(x => x.who === 'me'); if (!last) return; const ab = D.msgs[D.msgs.length - 1].kiAb; D.msgs = D.msgs.slice(0, D.msgs.lastIndexOf(D.msgs.find(x => x.ki && x.id === D.msgs[D.msgs.length - 1].id))); if (ab !== undefined) A.kiHist.length = Math.min(A.kiHist.length, ab); kiFrage(last.text, () => antwort(last.text)); return render(); }
    case 'esnext': return esWeiter(1);
    case 'esback': return esWeiter(-1);
    case 'esfertig': return esFertig(d.dann);
    case 'toastundo': if (A.undo) { const u = A.undo; A.undo = null; A.toast = null; clearTimeout(TT); u(); } return render();
    default: return;
  }
}

// ---------- Eingaben ----------
function eingabe_(ev) {
  const el = ev.target;
  if (el.hasAttribute('data-chatinput')) { A.tmp.chat = el.value; const w = el.closest('.eing'); if (w) w.classList.toggle('ohne', !el.value); return; }
  if (el.hasAttribute('data-linkinput')) { A.tmp.link = el.value; return; }
  if (el.hasAttribute('data-emailinput')) { A.konto.email = el.value; return; }
  if (el.hasAttribute('data-codeinput')) { A.tmp.code = el.value; if (el.value.replace(/\D/g, '').length === 6) kontoCode(); return; }
  if (el.hasAttribute('data-inviteinput')) { A.tmp.invite = el.value; return; }
  if (el.hasAttribute('data-txninput')) { A.tmp.txn = el.value; return; }
  if (el.hasAttribute('data-imptext')) { A.imp.text = el.value; return; }
  if (el.dataset.ft) { D.profil.ft[el.dataset.ft] = el.value; speichern(); return; }
  if (el.dataset.f === 'lktext' && A.lk) { A.lk.text = el.value; const k = root.querySelector('[data-a="lkok"]'); if (k) k.disabled = !el.value.trim(); return; }
  if (el.dataset.f === 'name') { A.tmp.name = el.value; return; }
  if (el.dataset.f === 'esname') { D.name = el.value; return; }
  if (el.dataset.f === 'esalltag') { D.profil.alltag = el.value; return; }
  if (el.dataset.f) { formLesen(); }
}
function taste(ev) {
  const el = ev.target;
  if (ev.key === 'Enter' && el.hasAttribute('data-chatinput')) { ev.preventDefault(); aktion('send', el); }
  else if (ev.key === 'Enter' && el.hasAttribute('data-emailinput')) { ev.preventDefault(); kontoSenden(); }
  else if (ev.key === 'Enter' && el.hasAttribute('data-codeinput')) { ev.preventDefault(); kontoCode(); }
  else if (ev.key === 'Enter' && el.hasAttribute('data-inviteinput')) { ev.preventDefault(); kontoInvite(); }
  else if (ev.key === 'Enter' && el.hasAttribute('data-linkinput')) { ev.preventDefault(); linkOeffnen(el.value); }
  else if (ev.key === 'Enter' && el.dataset.f === 'esname') { ev.preventDefault(); esWeiter(1); }
  else if (ev.key === 'Escape' && (A.sheet || A.scene === 'chat')) { if (A.sheet) zu(); else aktion('chatzu', el); }
}
function wechsel(ev) {
  const el = ev.target;
  if (el.hasAttribute('data-plandatei')) { impDatei(el.files[0]); el.value = ''; }
  else if (el.hasAttribute('data-datei')) { datenImport(el.files[0]); el.value = ''; }
  else if (el.dataset.f && A.form && el.dataset.f !== 'lktext') { formLesen(); if (el.dataset.f === 'date' || el.dataset.f === 's' || el.dataset.f === 'e') render(); }
}
// Wischen über den Tag: links = nächster Tag, rechts = voriger
let TOUCH = null;
function touchStart(ev) { const t0 = ev.target.closest('.tagw, .wl'); TOUCH = t0 && A.scene === 'start' && !A.sheet ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }
function touchEnd(ev) { if (!TOUCH) return; const dx = ev.changedTouches[0].clientX - TOUCH.x, dy = ev.changedTouches[0].clientY - TOUCH.y; TOUCH = null; if (Math.abs(dx) > 60 && Math.abs(dy) < 50) { A.wisch = dx < 0 ? 'links' : 'rechts'; A.tag = plusTage(A.tag, dx < 0 ? 1 : -1); render(); } }

// ---------- Start ----------
function vvh() { const h = window.visualViewport ? window.visualViewport.height : window.innerHeight; document.documentElement.style.setProperty('--vvh', h + 'px'); }
function hashLesen() { const m = location.hash.match(/#z=([A-Za-z0-9_-]+)/); if (m) { const j = freiLesen(m[1]); if (j) { A.geteilt = gemeinsam(j); A.scene = 'zusammen'; } history.replaceState(null, '', location.pathname + location.search); } }
function boot() {
  document.body.classList.add('dir-marke', 'gr-drei', 'farben-zwei');
  vvh(); if (window.visualViewport) { window.visualViewport.addEventListener('resize', vvh); window.visualViewport.addEventListener('scroll', vvh); } window.addEventListener('resize', vvh);
  root.addEventListener('click', klick); root.addEventListener('input', eingabe_); root.addEventListener('change', wechsel); root.addEventListener('keydown', taste);
  root.addEventListener('touchstart', touchStart, { passive: true }); root.addEventListener('touchend', touchEnd, { passive: true });
  DB.init().then(() => {
    const s = DB.getAppState(); if (s) uebernimm(s);
    chatFrisch(); A.tag = heuteIso(); A.scene = D.onboarded ? 'start' : 'erststart';
    if (D.onboarded) hashLesen();
    render();
    if (authDa()) {
      window.MoebiusAuth.getUser().then(u => { A.user = u; render(); }).catch(() => { });
      window.MoebiusAuth.onChange(u => { A.user = u; render(); });
    }
    if (BILL && BILL.isConfigured && BILL.isConfigured()) { try { BILL.initializePaddle(); } catch (e) { /* ignore */ } }
    trackUmami('app_open', { lang: lang(), onboarded: D.onboarded ? 1 : 0 });
  }).catch(err => { console.error(err); root.innerHTML = `<div class="screen"><div class="es"><h1>möbius</h1><p>${esc(t('boot_failed'))}</p></div></div>`; });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { });
  setInterval(() => { const h = heuteIso(); if (D.msgsTag && D.msgsTag !== h && A.scene !== 'chat') { chatFrisch(); if (A.tag < h) A.tag = h; render(); } else if (A.scene === 'start' && !A.sheet && !A.hoert) render(); }, 60000);
}
boot();
