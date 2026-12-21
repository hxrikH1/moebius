/* möbius PWA · Ansichten: Bausteine, Seiten, Blätter, erster Start. Reine HTML-Strings, Klicks in app.js. */
"use strict";

// ---------- Symbole ----------
const ICONS = {
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', chev: 'M9 6l6 6-6 6', back: 'M15 6l-6 6 6 6', send: 'M12 19V5M5 12l7-7 7 7', check: 'M5 12l5 5L20 7',
  warn: 'M12 3l10 18H2zM12 10v4M12 17.5v.5', heute: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M8 2v4M16 2v4M12 15.5h.01',
  woche: 'M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 10h18M9 10v11M15 10v11', chat: 'M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5A8 8 0 1 1 21 12z',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', leute: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M17 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM15.5 14.5a5 5 0 0 1 5.5 5.5',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v3', dots: 'M5 12h.01M12 12h.01M19 12h.01', upload: 'M12 16V4M6 10l6-6 6 6M4 20h16', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  text: 'M4 7h16M4 12h16M4 17h10', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  bike: 'M5.5 17.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18.5 17.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5.5 14.5L9 8h5l4.5 6.5M9 8l3 6.5h6.5M12 14.5L8 7.5M14 5h2.5', swim: 'M3 17c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M7 12l4-5 4 3M16 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', more: 'M6 12h.01M12 12h.01M18 12h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', run: 'M3 12h4l3-7 4 14 3-7h4', kraft: 'M4 10v4M20 10v4M7 8v8M17 8v8M7 12h10', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  book: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 5v16M8 7h8', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', share: 'M4 12v8h16v-8M12 16V4M8 8l4-4 4 4',
  stop: 'M7 7h10v10H7z', tast: 'M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM7 10h.01M11 10h.01M15 10h.01M8 14h8',
  arrow: 'M5 12h14M13 6l6 6-6 6', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3a14 14 0 0 1 0 18M3 12h18', pen: 'M4 20l4-1 10-10-3-3L5 16zM13 7l3 3', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', down: 'M12 4v12M6 10l6 6 6-6M4 20h16',
  copy: 'M9 9h11v11H9zM5 15V4h11', neu: 'M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', mail: 'M3 6h18v12H3zM3 7l9 6 9-6', out: 'M14 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-3M10 12h11M18 9l3 3-3 3',
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;
const INF = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--logo1)"/><stop offset="1" stop-color="var(--logo2)"/></linearGradient></defs><path d="M24 24c-4.2-5.2-8-7.8-12-7.8a7.8 7.8 0 0 0 0 15.6c4 0 7.8-2.6 12-7.8s8-7.8 12-7.8a7.8 7.8 0 0 1 0 15.6c-4 0-7.8-2.6-12-7.8z" fill="none" stroke="url(#lg)" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const KI = 'möbius.ai';
const PF_ICON = { laufen: 'run', kraft: 'kraft', fussball: 'ball', rad: 'bike', schwimmen: 'swim', fitness: 'heart', sonst: 'more' };
const kindIcon = e => e.k === 'tr' ? (/kraft|mobil|strength|forza/i.test(e.t) ? 'kraft' : /spiel|fußball|fussball|football|soccer|calcio|match/i.test(e.t) ? 'ball' : 'run') : e.k === 'ex' ? 'pen' : e.k === 'pr' ? 'heart' : 'book';

// ---------- Zeilen und Bausteine ----------
function tagFor(e) {
  if (e.k === 'ex') return `<span class="tag">${ic('pen')}${t('exam')}</span>`;
  if (e.k === 'pr') return `<span class="tag">${ic('heart')}${t('private')}</span>`;
  if (e.k === 'tr' && e.load) return `<span class="last">${[1, 2, 3].map(i => `<i class="${i <= e.load ? 'on' : ''}"></i>`).join('')}</span>`;
  return '';
}
function evRow(e, o = {}) {
  const kf = !o.ohneKonflikt && konfliktVon(e), v = kf && vorschlag(e);
  const cls = ['ev', e.off ? 'off' : '', e.done || (vergangen(e) && !o.zukunft) ? 'done' : '', kf ? 'leise' : ''].join(' ');
  let extra = '';
  if (kf) extra = v ? `<span class="hin gut">${ic('arrow')}${esc(t('suggest_tag', { s: v.s, e: v.e, with: kf.t }))}</span>` : `<span class="hin">${ic('warn')}${esc(t('overlaps_tag', { with: kf.t }))}</span>`;
  else if (e.verschoben) extra = `<span class="vm">${ic('check')}${t('moved_tag')}</span>`;
  else if (e.done && e.k === 'tr') extra = `<span class="vm">${ic('check')}${t('done_tag')}</span>`;
  return `<button class="${cls}" data-k="${e.k}" data-ev="${e.iid}"><span class="zeit">${e.s}<small>${e.e}</small></span><span class="box"><b>${esc(e.t)}${tagFor(e)}${e.verschoben || e.done ? extra : ''}</b><small>${esc(e.sub)}${e.off ? t('cancelled_suffix') : ''}</small>${e.verschoben || e.done ? '' : extra}</span></button>`;
}
const luft = (a, b, d, bis) => {
  if (b - a < 45) return ''; const h = heuteIso(), text = bis ? t('free_until') : t('free_for', { t: fmtMin(b - a) }), von = d === h ? Math.max(a, Math.ceil((jetztMin() + 5) / 15) * 15) : a;
  if (!d || d < h || b - von < 30) return `<div class="luft"><span class="zeit"></span><span class="l"><span>${text}</span></span></div>`;
  return `<button class="luft" data-a="luecke" data-datum="${d}" data-von="${hm2(von)}" data-bis="${hm2(b)}" aria-label="${text}. ${t('fill_free')}"><span class="zeit"></span><span class="l"><span>${text}</span><i>${ic('plus')}</i></span></button>`;
};
const jetztLinie = () => `<div class="jetzt"><b>${hm(jetztMin())}</b><i></i></div>`;
function kopf(titelHtml, cls = '') { return `<div class="kopf ${cls}" data-area="kopf"><div class="titel">${titelHtml}</div><button class="ikn voll" data-a="plus" aria-label="${t('add')}">${ic('plus')}</button><button class="ikn" data-a="mehr" aria-label="${t('more')}">${ic('dots')}</button></div>`; }
function unten(sc) {
  const tb = (id, icn, n) => `<button class="tab ${sc === id ? 'on' : ''}" ${sc === id ? 'aria-current="page"' : ''} data-go="${id}">${ic(icn)}${n}</button>`;
  return `<nav class="tabs" data-area="tabs"><button class="tab ${sc === 'start' ? 'on' : ''}" data-go="start">${ic('heute')}${t('tab_today')}</button>${tb('woche', 'woche', t('tab_week'))}<button class="tab ki ${sc === 'chat' ? 'on' : ''}" data-a="sprich" aria-label="${t('ki_speak')}">${INF}${KI}</button>${tb('einlesen', 'doc', t('tab_plans'))}${tb('zusammen', 'leute', t('tab_together'))}</nav>`;
}
function eingabe(ph, cls = '', hinten = false) { // hinten = nur Kulisse hinter dem Chat, darf nicht als Eingabefeld gefunden werden
  const strom = !!A.strom && A.scene === 'chat';
  return `<div class="eing ${cls} l-rand r-hauch ${A.tmp.chat ? '' : 'ohne'}" data-area="eingabe"><input placeholder="${esc(ph || t('message_to'))}" value="${esc(A.tmp.chat || '')}" aria-label="${t('message_to')}" enterkeyhint="send" autocomplete="off" ${hinten ? '' : 'data-chatinput'}><button class="mic m-schlicht" data-a="mic" aria-label="${t('speak')}">${ic('mic')}</button>${strom ? `<button class="send stopp" data-a="stopp" aria-label="${t('stop_answer')}">${ic('stop')}</button>` : `<button class="send" data-a="send" aria-label="${t('send')}">${ic('send')}</button>`}</div>`;
}
function ersteSchritte() { return `<div class="karte los"><h3>${t('plan_empty_title')}</h3><p>${t('plan_empty_text')}</p><div class="menu"><button data-a="sprich">${ic('mic')}${t('just_say')}<small>${t('just_say_ex')}</small></button><button data-a="impneu">${ic('text')}${t('read_plan')}<small>${t('read_plan_sub')}</small></button><button data-a="schnell">${ic('plus')}${t('enter')}</button></div></div>`; }
function wochenleiste() {
  const mo = montag(A.tag);
  return `<div class="wl" data-area="wochenleiste"><button class="pfeil" data-woche="-1" aria-label="${t('prev_week')}">${ic('back')}</button>${wocheTage(mo).map(d => {
    const ks = [...new Set(inst(d).filter(e => !e.off).map(e => e.k === 'ex' ? 'pf' : e.k === 'pr' ? 'pf' : e.k))].slice(0, 2);
    return `<button class="${A.tag === d ? 'on' : ''} ${d === heuteIso() ? 'heute' : ''}" data-tag="${d}">${tage(wd(d))}<b>${vonIso(d).getDate()}</b><span class="pt">${ks.map(k => `<i class="${k}"></i>`).join('')}</span></button>`;
  }).join('')}<button class="pfeil" data-woche="1" aria-label="${t('next_week_btn')}">${ic('chev')}</button></div>`;
}
function tagesansicht(d) {
  const evs = inst(d), heute = d === heuteIso();
  if (!D.events.length) return ersteSchritte();
  if (!evs.length) return `<div class="leerzustand"><p class="mute">${heute ? t('nothing_for_today') : t('nothing_day')}</p><button class="kn klein zwei" data-a="schnell" data-datum="${d}">${ic('plus')}${t('enter')}</button></div>`;
  let out = '', tt = null, jetztGesetzt = !heute;
  evs.forEach(e => {
    if (tt !== null && !e.off) out += luft(tt, min(e.s), d);
    if (!jetztGesetzt && min(e.s) > jetztMin()) { out += jetztLinie(); jetztGesetzt = true; }
    out += evRow(e);
    if (!e.off) tt = Math.max(tt ?? 0, min(e.e));
  });
  if (!jetztGesetzt) out += jetztLinie();
  if (tt !== null) out += luft(tt, 22 * 60, d, true);
  return out;
}
function hinweisZeile() {
  const hs = hinweise(); if (!hs.length) return '';
  return `<button class="hz" data-a="hinweise" data-area="hinweis">${ic('warn')}<span>${esc(hs[0].titel)}</span>${hs.length > 1 ? `<em>+${hs.length - 1}</em>` : ''}${ic('chev')}</button>`;
}
function startTitel() {
  const d = A.tag, heute = d === heuteIso(), g = D.name ? t('hello_name', { name: esc(D.name) }) : t('hello');
  const datum = heute ? t('today_date', { date: datumLang(d).split(', ')[1] }) : datumLang(d);
  return `<div class="marke"><span class="wort gross">${INF}möbius</span></div><h1>${g}</h1><div class="satz">${datum} · ${tagSatz(d)}</div>`;
}
function seiteStart(ohneBlatt) {
  return `${kopf(startTitel())}<div class="inhalt" data-area="inhalt">${hinweisZeile()}${wochenleiste()}<div class="tagw ${A.wisch ? 'w-' + A.wisch : ''}">${tagesansicht(A.tag)}</div></div><div class="ki-unten" data-area="ki">${eingabe(t('ask_ki'), '', !!ohneBlatt)}</div>${unten('start')}${ohneBlatt ? '' : blatt()}`;
}
// ---------- Woche ----------
function seiteWoche() {
  const mo = montag(A.tag), tg = wocheTage(mo), b = bilanz(mo), ges = b.pf + b.tr || 1;
  const bil = `<div class="segl"><i style="width:${Math.round(b.pf / (ges + 600) * 100)}%;background:var(--grey)"></i><i style="width:${Math.round(b.tr / (ges + 600) * 100)}%;background:var(--acc)"></i></div><div class="kach" style="margin-bottom:12px"><div><b>${fmtMin(b.pf)}</b><small>${t('duty')}</small></div><div><b>${fmtMin(b.tr)}</b><small>${t('training')}</small></div><div><b>${b.done}/${b.n}</b><small>${t('achieved')}</small></div></div>`;
  const so = tg[6], mD = vonIso(mo), sD = vonIso(so);
  const titel = `<div class="ueber">${mD.getDate()}. ${mD.getMonth() !== sD.getMonth() ? monat(mD.getMonth()) + ' ' : ''}${t('until')} ${sD.getDate()}. ${monat(sD.getMonth())} · ${t('cw')} ${kw(mo)}</div><h1>${mo === montag(heuteIso()) ? t('week_this') : mo === montag(plusTage(heuteIso(), 7)) ? t('week_next') : t('week')}</h1>`;
  const nav = `<div class="reihe zw" style="margin:0 0 8px"><button class="kn klein zwei" data-woche="-1">${ic('back')}</button><button class="kn klein zwei" data-tag="${heuteIso()}" data-go="woche">${t('today')}</button><button class="kn klein zwei" data-woche="1">${ic('chev')}</button></div>`;
  const body = `<div class="ag">${tg.map(d => { const evs = inst(d), tr = evs.filter(e => e.k === 'tr' && !e.off); let rows = ''; evs.forEach(e => { rows += evRow(e, { zukunft: true }); }); return `<div class="tg ${d === heuteIso() ? 'on' : ''}" data-tag="${d}" data-go="start"><b>${tagl(wd(d))}</b><span>${datumKurz(d)}${d === heuteIso() ? t('today_mark') : ''}</span><span class="last">${tr.length ? tr.map(e => esc(e.t.split(' ')[0])).join(', ') : t('free_word')}</span></div>${rows || `<button class="leerzeile" data-a="schnell" data-datum="${d}">${t('nothing_planned_enter')}</button>`}`; }).join('')}</div>`;
  return `${kopf(titel)}<div class="inhalt" data-area="inhalt">${nav}${bil}${body}</div>${unten('woche')}${blatt()}`;
}
// ---------- Pläne ----------
function quellenZahl() { const q = new Set(D.events.map(e => D.plans.some(p => p.id === e.quelle) ? e.quelle : e.quelle === 'chat' ? 'chat' : 'hand')); D.plans.forEach(p => q.add(p.id)); return q.size; }
function seiteEinlesen() {
  const quellen = {}; D.events.forEach(e => { const q = D.plans.some(p => p.id === e.quelle) ? e.quelle : e.quelle === 'chat' ? 'chat' : 'hand'; quellen[q] = (quellen[q] || 0) + 1; });
  const plan = (icn, tt, s, a, extra) => `<button class="plan" ${a}><span class="ic">${ic(icn)}</span><span><b>${tt}</b><small>${s}</small></span>${extra || ic('chev')}</button>`;
  const liste = D.plans.map(p => plan(p.icon || 'text', esc(p.name), `${tn('events', quellen[p.id] || 0)} · ${esc(p.datum)}`, `data-plan="${p.id}"`)).join('');
  const hand = quellen.hand ? plan('pen', t('pl_hand'), tn('entries', quellen.hand), 'data-go="woche"') : '';
  const chat = quellen.chat ? plan('mic', t('pl_chat'), `${tn('entries', quellen.chat)} ${t('pl_via')}`, 'data-go="woche"') : '';
  const q = quellenZahl();
  return `${kopf(`<div class="ueber">${tn('sources', q)}</div><h1>${t('pl_title')}</h1>`)}<div class="inhalt" data-area="inhalt"><button class="kn breit" data-a="impneu" style="margin:4px 0 14px">${ic('plus')}${t('pl_new')}</button>${liste}${hand}${chat}${!q ? `<div class="leerzustand"><p class="mute">${t('pl_empty')}</p></div>` : ''}<h2 class="ab">${t('pl_sources')}</h2><p class="mute klein" style="margin:0">${t('pl_sources_text')}</p></div>${unten('einlesen')}${blatt()}`;
}
// ---------- Zusammen ----------
function freiTage(n = 6) { const h = heuteIso(); return Array.from({ length: n }, (_, i) => plusTage(h, i + 1)); }
function seiteZusammen() {
  const tg = freiTage(6), S0 = 7 * 60, SP = 15 * 60;
  const teil = `<div class="fr" data-area="frei"><span></span>${tg.map(d => `<span class="h">${tage(wd(d))} ${vonIso(d).getDate()}</span>`).join('')}<span class="t">${[8, 12, 16, 20].map(h => `<span style="top:${(h * 60 - S0) / SP * 100}%">${h}</span>`).join('')}</span>${tg.map(d => `<span class="c">${frei(d).map(([a, b]) => `<i style="top:${((a - S0) / SP * 100).toFixed(1)}%;height:${((b - a) / SP * 100).toFixed(1)}%"></i>`).join('')}</span>`).join('')}</div>`;
  const g = A.geteilt;
  const ergebnis = g ? `<div class="karte"><h3>${esc(t('tg_both', { name: g.name || t('tg_together') }))}</h3>${g.gemeinsam.length ? g.gemeinsam.map(([d, z]) => `<div class="fz"><span class="d">${tage(wd(d))} ${datumKurz(d)}</span><span class="ch">${z.map(([a, b]) => `<span>${hm(a)}–${hm(b)}</span>`).join('')}</span></div>`).join('') : `<p class="mute" style="margin:0">${t('tg_none')}</p>`}</div>` : '';
  return `${kopf(`<div class="ueber">${t('tg_over')}</div><h1>${t('tg_title')}</h1>`)}<div class="inhalt" data-area="inhalt">${ergebnis}<div class="karte"><h3>${t('tg_share_title')}</h3><p>${t('tg_share_text')}</p>${teil}<button class="kn breit" data-a="teilen" style="margin-top:12px">${ic('share')}${t('tg_copy')}</button></div><div class="karte"><h3>${t('tg_got_title')}</h3><p>${t('tg_got_text')}</p><div class="reihe"><input class="feld" style="flex:1;margin:0" placeholder="${t('tg_paste')}" aria-label="${t('tg_paste')}" value="${esc(A.tmp.link || '')}" data-linkinput><button class="kn" data-a="linkoeffnen">${t('open')}</button></div></div></div>${unten('zusammen')}${blatt()}`;
}
function freiCode() { const h = heuteIso(), f = []; for (let i = 0; i < 14; i++) { const d = plusTage(h, i); frei(d).forEach(([a, b]) => f.push([d, a, b])); } return btoa(unescape(encodeURIComponent(JSON.stringify({ n: D.name || '', f })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function freiLesen(code) { try { const j = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/'))))); if (!j || !Array.isArray(j.f)) return null; return j; } catch (e) { return null; } }
function gemeinsam(j) {
  const perTag = {}; j.f.forEach(([d, a, b]) => { (perTag[d] = perTag[d] || []).push([a, b]); });
  const out = [];
  Object.keys(perTag).sort().forEach(d => { if (d < heuteIso()) return; const mine = frei(d); const z = []; perTag[d].forEach(([a, b]) => mine.forEach(([c, e]) => { const s = Math.max(a, c), tt = Math.min(b, e); if (tt - s >= 45) z.push([s, tt]); })); if (z.length) out.push([d, z]); });
  return { name: j.n, gemeinsam: out };
}

// ---------- Chat-Bausteine ----------
const fmt = s => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '').replace(/\n/g, '<br>');
function vorschlagBlock(p) {
  const e = byIid(p.iid); if (!e) return '';
  const on = p.applied;
  return `<div class="vs"><div class="vn">${ic(kindIcon(e))}${esc(e.t)} <span class="pf">${tage(wd(e.date))}</span> <s>${p.von.s}–${p.von.e}</s> → <b>${p.s}–${p.e}</b></div><p class="warum">${esc(p.warum)}</p>${on ? `<div class="reihe"><span class="status"><i></i>${t('accepted')}</span><button class="kn drei klein" data-undoprop="${p.id}">${ic('undo')}${t('undo')}</button></div>` : `<div class="reihe"><button class="kn klein" data-prop="${p.id}">${t('accept')}</button><button class="kn klein zwei" data-anders="${p.id}">${t('other')}</button></div>`}</div>`;
}
function neuBlock(p) {
  const on = p.applied, x = p.item;
  return `<div class="vs"><div class="vn">${ic(x.k === 'tr' ? 'run' : 'book')}${esc(x.t)} <span class="pf">${x.woechentlich ? tage(x.wd) : tagKurz(x.date)}</span> <b>${x.s}–${x.e}</b> <span class="pf">${artName(x.k)}${x.woechentlich ? ' · ' + t('every_week_lc') : ''}</span></div>${on ? `<div class="reihe"><span class="status"><i></i>${t('entered_status')}</span></div>` : `<div class="reihe"><button class="kn klein" data-neu="${p.id}">${t('enter')}</button><button class="kn klein zwei" data-neuw="${p.id}">${x.woechentlich ? t('once_only') : t('every_week')}</button></div>`}</div>`;
}
function tatBlock(a) {
  const da = a.iid && !a.zurueck && byIid(a.iid);
  return `<div class="vs"><div class="vn">${ic(a.k === 'tr' ? 'run' : a.k === 'ex' ? 'pen' : a.k === 'pr' ? 'heart' : 'book')}${esc(a.t)} <span class="pf">${esc(a.tag)}</span> ${a.von ? `<s>${esc(a.von)}</s> → ` : ''}<b>${esc(a.zeit)}</b></div><div class="reihe"><span class="status ${a.zurueck ? 'aus' : ''}"><i></i>${a.zurueck ? t('undone') : esc(a.label)}</span>${!a.zurueck && !a.fest ? `<button class="kn drei klein" data-tatundo="${a.id}">${ic('undo')}${t('undo')}</button>` : ''}${da ? `<button class="kn klein zwei" data-ev="${a.iid}">${t('view')}</button>` : ''}</div></div>`;
}
function wahlBlock(w) {
  return `<div class="vs"><div class="reihe">${w.erledigt ? `<span class="status"><i></i>${t('chosen')}</span>` : w.liste.map(iid => { const e = byIid(iid); return e ? `<button class="kn klein zwei" data-wahl="${w.id}|${iid}">${esc(e.t)} · ${e.s}</button>` : ''; }).join('')}</div></div>`;
}
function planBlock(p) {
  const aktiv = p.items.filter(x => !x.raus).length;
  const zeilen = p.items.map((x, i) => `<div class="pz ${x.raus ? 'raus' : ''}"><span class="d">${tage(wd(x.date))} ${datumKurz(x.date)}</span><span class="mi"><b>${esc(x.t)}</b><small>${x.s}–${x.e} · ${LAST()[x.load] || t('load_2')}</small></span>${p.applied ? '' : `<button class="pzx" data-pz="${p.id}|${i}" aria-label="${esc(x.t)} ${x.raus ? t('take_in') : t('take_out')}">${ic(x.raus ? 'plus' : 'x')}</button>`}</div>`).join('');
  const fuss = p.zurueck ? `<span class="status aus"><i></i>${t('undone')}</span>` : p.applied ? `<span class="status"><i></i>${t('entered_n', { n: p.n })}</span><button class="kn drei klein" data-pzundo="${p.id}">${ic('undo')}${t('undo')}</button><button class="kn klein zwei" data-go="woche">${t('week_view')}</button>` : p.weg ? `<span class="status aus"><i></i>${t('discarded')}</span>` : `<button class="kn klein" data-pzok="${p.id}" ${aktiv ? '' : 'disabled'}>${aktiv === p.items.length ? t('enter_all') : t('enter_n', { n: aktiv })}</button><button class="kn klein zwei" data-pzweg="${p.id}">${t('discard')}</button>`;
  return `<div class="vs">${zeilen}<div class="reihe" style="margin-top:10px">${fuss}</div></div>`;
}
// Vorschau für „ganzen Plan verschieben“: alter und neuer Beginn, erst der Tipp ändert etwas
const tagKw = d => `${tage(wd(d))} ${datumKurz(d)} (${t('cw')} ${kw(d)})`;
function pvBlock(p) {
  const da = D.plans.some(x => x.id === p.planId);
  const fuss = p.zurueck ? `<span class="status aus"><i></i>${t('undone')}</span>` : p.applied ? `<span class="status"><i></i>${t('moved_label')}</span>${da ? `<button class="kn drei klein" data-pvundo="${p.id}">${ic('undo')}${t('undo')}</button>` : ''}<button class="kn klein zwei" data-go="woche">${t('week_view')}</button>` : p.weg || !da ? `<span class="status aus"><i></i>${t('discarded')}</span>` : `<button class="kn klein" data-pvok="${p.id}">${t('ev_move')}</button><button class="kn klein zwei" data-pvweg="${p.id}">${t('cancel')}</button>`;
  return `<div class="vs"><div class="vn">${ic('doc')}${esc(p.name)} <span class="pf">${tn('events', p.n)}</span></div><p class="warum">${t('pv_start')} <s>${tagKw(p.alt)}</s> → <b>${tagKw(p.neu)}</b></p><div class="reihe">${fuss}</div></div>`;
}
function msgHtml(m, i) {
  const neu = A.neu && A.neu.msgAb != null && i >= A.neu.msgAb ? 'ein' : '';
  if (m.who === 'me') return `<div class="m me ${neu}"><div class="ak">${esc(m.text)}</div></div>`;
  const st = A.strom && A.strom.id === m.id ? A.strom : null;
  if (st || (m.ki && !m.text && !m.taten)) return `<div class="m mb ${neu}"><span class="av">${INF}</span><div class="ak">${!st || st.pos < 0 ? `<span class="denkt" role="status" aria-label="${t('thinking')}"><i></i><i></i><i></i></span>` : `<div class="tx" data-strom>${st.live ? fmt(m.text) : fmt(m.text.split(/(\s+)/).slice(0, st.pos).join(''))}</div>`}</div></div>`;
  let inner = m.text ? `<div class="tx ${m.tat && m.tat.zurueck ? 'zurueck' : ''}">${fmt(m.text)}</div>` : '';
  if (m.taten) inner += m.taten.map(tatBlock).join('');
  if (m.list) inner += `<div class="vs">${m.list.length ? m.list.map(e => evRow(e, { zukunft: true, ohneKonflikt: true })).join('') : `<p class="mute" style="margin:0">${t('nothing_planned')}</p>`}</div>`;
  if (m.frei) inner += `<div class="vs">${m.frei.map(([d, z]) => `<div class="fz"><span class="d">${d}</span><span class="ch">${z.length ? z.map(x => `<span>${x}</span>`).join('') : `<span class="leer">${t('nothing_free')}</span>`}</span></div>`).join('')}</div>`;
  if (m.prop) inner += vorschlagBlock(m.prop);
  if (m.neu) inner += neuBlock(m.neu);
  if (m.tat) inner += tatBlock(m.tat);
  if (m.wahl) inner += wahlBlock(m.wahl);
  if (m.plan) inner += planBlock(m.plan);
  if (m.pv) inner += pvBlock(m.pv);
  if (m.ki) inner += `<div class="kifuss"><span class="kitag">${ic('spark')}${t('answer_from_ki')}</span>${i === D.msgs.length - 1 ? `<span class="kiakt"><button data-a="kopie" data-id="${m.id}" aria-label="${t('copy_answer')}">${ic('copy')}</button>${m.taten || m.pv ? '' : `<button data-a="kineu" aria-label="${t('answer_again')}">${ic('neu')}</button>`}</span>` : ''}</div>`;
  return `<div class="m mb ${neu}"><span class="av">${INF}</span><div class="ak" aria-live="polite">${inner}</div></div>`;
}
function chips() {
  const l = D.msgs[D.msgs.length - 1], hs = hinweise(); let list = l && l.who === 'mb' && l.tipps ? l.tipps.slice() : null;
  if (list && l.plan && (l.plan.applied || l.plan.weg)) list = l.plan.applied && !l.plan.zurueck ? [t('q_undo'), t('q_week')] : null;
  if (list && ((l.prop && l.prop.applied) || (l.tat && l.tat.zurueck))) list = l.prop && l.prop.applied ? [t('q_undo'), t('q_today')] : null;
  if (list && l.neu && l.neu.applied) list = null;
  if (!list) { list = []; const kf = hs.find(h => h.iid); if (kf) list.push(t('q_move', { title: byIid(kf.iid)?.t || t('training') })); list.push(t('q_tomorrow'), t('q_plan_week'), t('q_free')); }
  return `<div class="chips ${A.strom ? 'warte' : ''}">${list.slice(0, 3).map(c => `<button class="chip" data-chip="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
}
function kiKarte() {
  if (!authDa() || A.sprach) return '';
  if (!A.user) return `<div class="karte kifrage"><h3>${t('acc_title')}</h3><p>${t('acc_text')}</p><div class="reihe"><button class="kn klein" data-a="konto">${t('acc_verify')}</button></div></div>`;
  if (kiMoeglich() && !D.kiConsent) return `<div class="karte kifrage"><h3>${t('acc_ki_switch')}</h3><p>${t('acc_consent')}</p><div class="reihe"><button class="kn klein" data-a="kian">${t('accept')}</button><button class="kn klein zwei" data-a="kiaus">${t('later')}</button></div></div>`;
  return '';
}
function chatLeer() {
  const idee = (icn, tt, s, q) => `<button class="idee" data-chip="${esc(q)}">${ic(icn)}<b>${tt}</b><small>${s}</small></button>`;
  const k = kiKarte();
  return `<div class="cl">${k ? '' : `<span class="cl-logo">${INF}</span>`}<h3>${D.name ? t('chat_empty_q_name', { name: esc(D.name) }) : t('chat_empty_q')}</h3>${k}${A.sprach ? '' : `<div class="ideen">${idee('heute', t('idea_day'), t('idea_day_sub'), t('q_today'))}${idee('spark', t('idea_week'), t('idea_week_sub'), t('q_plan_week'))}${idee('clock', t('idea_free'), t('idea_free_sub'), t('q_free_week'))}${idee('text', t('idea_help'), t('idea_help_sub'), t('q_help'))}</div>`}<p class="cl-hin">${t('chat_clears')}${kiAn() ? t('chat_ki_on') : ''}</p></div>`;
}
function sprachBereich() {
  const an = A.hoert;
  return `<div class="sprach ${an ? 'an' : ''}" data-area="sprach"><p class="sp-status" aria-live="polite">${an ? `<span class="welle"><i></i><i></i><i></i><i></i><i></i></span>${t('listening')}` : esc(A.micFehler || t('tap_mic'))}</p><p class="sp-text ${an && A.hoerText ? '' : 'blass'}" data-hoertext>${an && A.hoerText ? esc(A.hoerText) : t('speech_examples')}</p><button class="sp-mic" data-a="${an ? 'micfertig' : 'sprich'}" aria-label="${an ? t('finish_send') : t('speak')}"><i></i><i></i>${ic('mic')}</button><button class="kn drei klein" data-a="tippen">${ic('tast')}${t('rather_type')}</button></div>`;
}
function chatTeil() { return `<div class="chat"><div class="verlauf" data-area="verlauf">${D.msgs.length ? D.msgs.map(msgHtml).join('') : chatLeer()}</div>${A.sprach ? sprachBereich() : `${D.msgs.length ? chips() : ''}${eingabe()}`}</div>`; }
function seiteChat() { return `<div class="hinten" inert aria-hidden="true">${seiteStart(true)}</div><div class="dim ${ein('chat')}" data-a="chatzu"></div><div class="blatt hoch ${ein('chat')}" data-area="chatblatt" role="dialog" aria-modal="true" aria-label="${KI}"><div class="griff"></div><div class="bk"><h2>${KI}</h2>${D.msgs.length ? `<button class="kn drei klein" data-a="chatleeren">${t('clear')}</button>` : ''}<button class="ikn" data-a="chatzu" aria-label="${t('close')}">${ic('x')}</button></div>${chatTeil()}</div>${blatt()}`; }

// ---------- Blätter ----------
const ein = k => A.neu && A.neu[k] ? 'ein' : '';
function wrap(titel, body, fuss, hoch) { return `<div class="dim ${ein('blatt')}" data-a="blattzu"></div><div class="blatt ${hoch ? 'hoch' : ''} ${ein('blatt')}" data-area="blatt" role="dialog" aria-modal="true" aria-label="${esc(titel)}"><div class="griff"></div><div class="bk"><h2>${titel}</h2><button class="ikn" data-a="blattzu" aria-label="${t('close')}">${ic('x')}</button></div><div class="bi">${body}</div>${fuss ? `<div class="bf">${fuss}</div>` : ''}</div>`; }
function pfChips(k, list) { return `<div class="chips pf" style="padding:0 0 14px">${list.map(([v, l]) => `<button class="chip ${String(D.profil[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(D.profil[k]) === String(v)}" data-pf="${k}:${v}">${l}</button>`).join('')}</div>`; }
function pfFrei() { return `<div class="chips pf" style="padding:0 0 14px">${[0, 1, 2, 3, 4, 5, 6].map(w => `<button class="chip ${D.profil.frei.includes(w) ? 'on' : ''}" aria-pressed="${D.profil.frei.includes(w)}" data-pff="${w}">${tage(w)}</button>`).join('')}</div>`; }
function pfSport(klein) { const PS = PF_SPORT(); return `<div class="wahl sport ${klein ? 'klein' : ''}">${Object.keys(PS).map(id => `<button class="${D.profil.sport.includes(id) ? 'on' : ''}" aria-pressed="${D.profil.sport.includes(id)}" data-pfs="${id}">${ic(PF_ICON[id])}<span>${PS[id]}</span></button>`).join('')}</div>`; }
function pfSportText() { const PS = PF_SPORT(), l = D.profil.sport.map(k => PS[k]); return l.length ? l.join(', ') : t('sport_word'); }
const zeitWort = z => t(z === 'morgens' ? 'p_morning' : z === 'mittags' ? 'p_noon' : 'p_evening');
function pfSatz() { const h = Object.values(D.profil.ft || {}).filter(x => x && x.trim()).length + (D.profil.erz ? 1 : 0), fr = D.profil.frei; return t('p_sentence', { dur: D.profil.dauer, time: zeitWort(D.profil.zeit), hard: t(D.profil.hart === 'we' ? 'p_hard_we' : D.profil.hart === 'woche' ? 'p_hard_week' : 'p_hard_any') }) + (fr.length ? tn('p_free', fr.length, { days: fr.map(w => tage(w)).join(', ') }) : '') + (h ? tn('p_hints', h) : ''); }
function pfKurz() { return `${pfSportText()} · ${D.profil.dauer} min · ${zeitWort(D.profil.zeit)}`; }
function freitext(k) { return `<div class="freitext"><input placeholder="${k === 'k1' ? t('p_more_sport') : t('p_hint_ph')}" value="${esc(D.profil.ft[k] || '')}" data-ft="${k}" aria-label="${t('p_hint_aria')}"><button class="mic m-schlicht" data-a="mic" data-ziel="${k}" aria-label="${t('speak')}">${ic('mic')}</button></div>`; }
const zeitChips = () => pfChips('zeit', [['morgens', t('p_morning')], ['mittags', t('p_noon')], ['abends', t('p_evening')]]);
const hartChips = (we, wo) => pfChips('hart', [['we', we], ['woche', wo], ['egal', t('p_any')]]);
function profilBlock() { return `${pfSport(true)}<h3 class="pfh">${t('p_unit')}</h3>${pfChips('dauer', [[30, '30'], [45, '45'], [60, '60'], [90, '90 min']])}<h3 class="pfh">${t('p_prefer')}</h3>${zeitChips()}<h3 class="pfh">${t('p_hard')}</h3>${hartChips(t('p_weekend'), t('p_weekdays'))}<h3 class="pfh">${t('p_free_days')}</h3>${pfFrei()}<p class="pfsatz">${ic('spark')}${pfSatz()}</p>`; }
function terminForm() {
  const f = A.form || {}; const opt = (v, l, cur) => `<button class="chip ${cur === v ? 'on' : ''}" aria-pressed="${cur === v}" data-fk="${v}">${l}</button>`;
  return `<div class="form"><input class="feld" placeholder="${t('f_title_ph')}" aria-label="${t('f_title_aria')}" value="${esc(f.t || '')}" data-f="t"><div class="chips pf" style="padding:0 0 12px">${opt('pf', t('duty'), f.k)}${opt('tr', t('training'), f.k)}${opt('ex', t('exam'), f.k)}${opt('pr', t('private'), f.k)}</div><div class="reihe" style="margin-bottom:10px"><label class="lbl">${t('ev_day')}<input class="feld" type="date" value="${esc(f.date || A.tag)}" data-f="date"></label></div><div class="reihe" style="margin-bottom:10px"><label class="lbl">${t('ev_from')}<input class="feld" type="time" value="${esc(f.s || '17:00')}" data-f="s"></label><label class="lbl">${t('ev_to')}<input class="feld" type="time" value="${esc(f.e || '18:00')}" data-f="e"></label></div><input class="feld" placeholder="${t('f_place_ph')}" aria-label="${t('ev_place')}" value="${esc(f.sub || '')}" data-f="sub"><input class="feld" placeholder="${t('f_content_ph')}" aria-label="${t('ev_content')}" value="${esc(f.notiz || '')}" data-f="notiz">${f.k === 'tr' ? `<h3 class="pfh">${t('f_load')}</h3><div class="chips pf" style="padding:0 0 12px">${[1, 2, 3].map(v => `<button class="chip ${(f.load || 2) === v ? 'on' : ''}" aria-pressed="${(f.load || 2) === v}" data-fload="${v}">${t('load_' + v)}</button>`).join('')}</div>` : ''}<button class="wk ${f.woechentlich ? 'on' : ''}" aria-pressed="${!!f.woechentlich}" data-fw="1">${ic(f.woechentlich ? 'check' : 'plus')}${t('f_weekly')}</button></div>`;
}
function formLesen() { const f = A.form || {}; document.querySelectorAll('[data-f]').forEach(i => { f[i.dataset.f] = i.value; }); A.form = f; return f; }
function importBlatt() {
  const st = A.imp.step, items = A.imp.items, n = items.filter(x => !A.imp.ab[x.id]).length;
  const schritte = A.imp.nurVorschau ? '' : `<div class="schritte">${[0, 1].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
  if (A.imp.liest) return wrap(t('imp_title'), `<div class="liest"><span class="denkt" role="status"><i></i><i></i><i></i></span><b>${t('imp_reading')}</b><span>${t('imp_reading_sub')}</span></div>`, `<button class="kn zwei breit" data-a="impabbruch">${t('cancel')}</button>`);
  if (st === 0) return wrap(t('imp_title'), `${schritte}<p class="mute" style="margin:0 0 10px">${t('imp_text_hint')}</p><pre class="bsp">${esc(t('imp_example'))}</pre><textarea class="feld" rows="6" placeholder="${t('imp_ph')}" aria-label="${t('imp_aria')}" data-imptext>${esc(A.imp.text)}</textarea><div class="quellen schwachliste"><button class="quelle ${kiAn() ? '' : 'schwach'}" data-a="impdatei">${ic('upload')}<span>${t('imp_file')}<small>${kiAn() ? t('imp_file_sub') : t('imp_file_sub_login')}</small></span></button><button class="quelle schwach" data-a="hint" data-t="${esc(t('coming_soon'))}">${ic('link')}<span>${t('imp_link')}<small>${t('imp_link_sub')}</small></span></button></div><input type="file" accept="application/pdf,image/*" data-plandatei hidden>`, `<button class="kn zwei" data-a="blattzu">${t('cancel')}</button><button class="kn" data-a="implesen">${t('imp_preview')}</button>`, true);
  const tg = {}; items.forEach(x => { const k = x.wd !== undefined && x.wd !== null ? 'w' + x.wd : x.date; (tg[k] = tg[k] || []).push(x); });
  const keys = Object.keys(tg).sort((a, b) => (a[0] === 'w' ? '0' + a : '1' + a).localeCompare(b[0] === 'w' ? '0' + b : '1' + b));
  const pv = keys.map(k => `<h2 class="ab">${k[0] === 'w' ? tagl(+k.slice(1)) + (A.imp.woechentlich ? ' · ' + t('every_week_lc') : '') : datumLang(k)}</h2>${tg[k].map(e => `<div class="ev ${e.uns ? 'uns' : ''}" data-k="${e.k}"><span class="zeit">${e.s}<small>${e.e}</small></span><span class="box"><b>${esc(e.t)}${e.uns ? `<span class="tag">${t('check')}</span>` : ''}</b><small>${esc(e.sub)}</small></span><button class="ck ${A.imp.ab[e.id] ? '' : 'on'}" role="checkbox" aria-checked="${!A.imp.ab[e.id]}" data-ck="${e.id}" aria-label="${esc(t('take_over', { title: e.t }))}">${ic('check')}</button></div>`).join('')}`).join('');
  const hatW = items.some(x => x.wd !== undefined && x.wd !== null), uns = items.filter(x => x.uns).length;
  const warn = A.imp.warnungen && A.imp.warnungen.length ? `<div class="warnliste"><b>${t('imp_warnings')}</b>${A.imp.warnungen.slice(0, 5).map(w => `<p>${esc(w)}</p>`).join('')}</div>` : '';
  return wrap(t('imp_check_title'), `${schritte}<p class="mute" style="margin:0 0 6px">${A.imp.nurVorschau ? tn('imp_from_story', items.length) : tn('imp_read', items.length)}${uns ? tn('imp_unsure', uns) : ''}.${t('imp_uncheck')}</p>${hatW ? `<div class="chips pf" style="padding:0 0 10px"><button class="chip ${A.imp.woechentlich ? 'on' : ''}" aria-pressed="${!!A.imp.woechentlich}" data-impw="1">${t('imp_weekly')}</button><button class="chip ${A.imp.woechentlich ? '' : 'on'}" aria-pressed="${!A.imp.woechentlich}" data-impw="0">${t('imp_once')}</button></div>` : ''}<div class="pv">${pv || `<p class="mute">${t('imp_none')}</p>`}</div>${warn}`, `<button class="kn zwei" data-a="${A.imp.nurVorschau ? 'blattzu' : 'impback'}">${A.imp.nurVorschau ? t('later') : t('back')}</button><button class="kn" data-a="eintragen" ${n ? '' : 'disabled'}>${t('enter')} (${n})</button>`, true);
}
function kontoBlatt() {
  const k = A.konto, u = A.user, err = k.fehler ? `<p class="fehler">${esc(k.fehler)}</p>` : '';
  if (!authDa()) return wrap(t('acc_title'), `<p class="mute">${t('acc_not_configured')}</p>`);
  if (!u) {
    if (k.step === 'code') return wrap(t('acc_title'), `<p class="mute" style="margin:0 0 12px">${esc(t('acc_code_sent', { email: k.email }))}</p><input class="feld code-feld" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" placeholder="••••••" aria-label="${t('acc_code')}" value="${esc(A.tmp.code || '')}" data-codeinput>${err}<button class="kn drei klein" data-a="kontosenden" ${k.busy ? 'disabled' : ''} style="margin-top:10px">${t('acc_resend')}</button>`, `<button class="kn zwei" data-a="kontoemail">${t('acc_other_email')}</button><button class="kn" data-a="kontocode" ${k.busy ? 'disabled' : ''}>${t('acc_verify')}</button>`);
    return wrap(t('acc_title'), `<p class="mute" style="margin:0 0 12px">${t('acc_text')}</p><input class="feld" type="email" inputmode="email" autocomplete="email" placeholder="${t('acc_email')}" aria-label="${t('acc_email')}" value="${esc(k.email || '')}" data-emailinput>${err}`, `<button class="kn breit" data-a="kontosenden" ${k.busy ? 'disabled' : ''}>${t('acc_send_code')}</button>`);
  }
  const inv = window.MoebiusAuth.hasInvite(u), pro = isPro();
  const kopfZ = `<div class="konto-zeile ${inv ? 'an' : ''}"><i></i><span>${esc(t('acc_logged_in', { email: u.email || '' }))}</span>${pro ? `<b>Pro</b>` : ''}</div>`;
  const invite = inv ? (kiAn() ? `<p class="mute" style="margin:0 0 10px">${t('acc_ki_ready')}</p>` : '') : `<h3 class="pfh">${t('acc_invite')}</h3><p class="mute klein" style="margin:0 0 8px">${t('acc_invite_text')}</p><input class="feld" placeholder="${t('acc_invite_ph')}" aria-label="${t('acc_invite')}" autocapitalize="characters" value="${esc(A.tmp.invite || '')}" data-inviteinput>${err}<button class="kn klein" data-a="kontoinvite" ${k.busy ? 'disabled' : ''} style="margin-bottom:14px">${t('acc_redeem')}</button>`;
  const schalter = inv ? `<div class="menu"><button data-a="kiwechsel" role="switch" aria-checked="${kiAn()}">${ic('spark')}${t('acc_ki_switch')}<small>${kiAn() ? t('acc_ki_switch_sub_on') : t('acc_ki_switch_sub_off')}</small></button></div>${D.kiConsent ? '' : `<label class="einwill"><button class="ck ${D.kiConsent ? 'on' : ''}" role="checkbox" aria-checked="${!!D.kiConsent}" data-a="kian">${ic('check')}</button><span>${t('acc_consent')}</span></label>`}${A.kiLimit ? `<p class="mute klein" style="margin:8px 0 0">${t('acc_usage', A.kiLimit)}</p>` : ''}` : '';
  return wrap(t('acc_title'), `${kopfZ}${invite}${schalter}`, `<button class="kn zwei" data-a="kontoaus">${ic('out')}${t('acc_logout')}</button><button class="kn" data-a="blattzu">${t('finish')}</button>`);
}
function proBlatt() {
  const tiers = (window.MOEBIUS_TIERS || []), pro = isPro(), stufe = (tt, an) => `<div class="pro-stufe ${an ? 'an' : ''}"><h3>${esc(tt.name)}${an ? `<span>${t('s_pro_on')}</span>` : ''}</h3><p class="mute klein" style="margin:0">${esc(tt.description)}</p><ul>${tt.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>`;
  const kauf = pro ? `<p class="mute" style="margin:0 0 10px">${t('pro_active')}${A.user && window.MoebiusAuth.hasPro(A.user) ? ' ' + t('pro_invite') : ''}</p>` : `<div class="seg" style="margin:0 0 10px"><button class="${A.tmp.cycle !== 'year' ? 'on' : ''}" data-cycle="month">${t('pro_month')}</button><button class="${A.tmp.cycle === 'year' ? 'on' : ''}" data-cycle="year">${t('pro_year')}</button></div><button class="kn breit" data-a="prokauf">${ic('star')}${t('pro_checkout')}</button><label class="lbl" style="margin-top:14px">${t('pro_restore_lbl')}<input class="feld" placeholder="txn_…" value="${esc(A.tmp.txn || '')}" data-txninput></label><button class="kn klein zwei" data-a="prorestore">${t('pro_restore')}</button>`;
  return wrap(t('pro_title'), `${tiers.map(tt => stufe(tt, tt.name === 'Pro' && pro)).join('')}${kauf}`, `<button class="kn breit" data-a="blattzu">${t('finish')}</button>`, true);
}
function blatt() {
  const s = A.sheet; if (!s) return '';
  if (s === 'import') return importBlatt();
  if (s === 'konto') return kontoBlatt();
  if (s === 'pro') return proBlatt();
  if (s === 'plus') return wrap(t('s_add'), `<div class="menu"><button data-a="schnell">${ic('plus')}${t('s_quick')}<small>${t('s_quick_sub')}</small></button><button data-a="impneu">${ic('text')}${t('s_import')}<small>${t('s_import_sub')}</small></button><button data-a="sprich">${ic('mic')}${t('s_say')}<small>${t('s_say_sub')}</small></button></div>`);
  if (s === 'mehr') { const q = quellenZahl(); return wrap(t('s_more'), `<div class="menu"><button data-go="einlesen">${ic('doc')}${t('s_plans')}<small>${tn('sources', q)}</small></button><button data-go="zusammen">${ic('leute')}${t('s_together')}</button><button data-a="profil">${ic('run')}${t('s_training')}<small>${esc(pfKurz())}</small></button>${authDa() ? `<button data-a="konto">${ic('user')}${t('s_account')}<small>${A.user ? esc(t('s_account_in', { email: A.user.email || '' })) : t('s_account_out')}</small></button>` : ''}<button data-a="pro">${ic('star')}${t('s_pro')}<small>${isPro() ? t('s_pro_on') : t('s_pro_off')}</small></button><button data-a="einstellungen">${ic('gear')}${t('s_settings')}<small>${t('s_settings_sub')}</small></button></div><p class="lok">${ic(kiAn() ? 'spark' : 'lock')}${kiAn() ? t('lok_ki') : t('lok_local')}</p><div class="legal"><a href="/privacy/">${t('legal_privacy')}</a><a href="/terms/">${t('legal_terms')}</a><a href="./pricing/">${t('legal_pricing')}</a><a href="mailto:contact@rehform.pro">${t('legal_contact')}</a></div>`); }
  if (s === 'profil') return wrap(t('p_title'), `<p class="mute" style="margin:0 0 12px">${t('p_text')}</p>${profilBlock()}${freitext('k1')}`, `<button class="kn breit" data-a="profilok">${t('finish')}</button>`, true);
  if (s === 'einstellungen') return wrap(t('s_settings'), `<label class="lbl">${t('st_name')}<input class="feld" value="${esc(A.tmp.name ?? D.name)}" placeholder="${t('st_name_ph')}" autocomplete="given-name" data-f="name"></label><h3 class="pfh">${t('st_lang')}</h3><div class="seg lang">${['de', 'en', 'it'].map(l => `<button class="${lang() === l ? 'on' : ''}" data-lang="${l}">${t('lang_' + l)}</button>`).join('')}</div><div class="menu" style="margin-top:6px"><button data-a="ics">${ic('heute')}${t('st_ics')}<small>${isPro() ? t('st_ics_sub_pro') : t('st_ics_sub_std')}</small></button><button data-a="export">${ic('down')}${t('st_export')}<small>${tn('st_export_sub', D.events.length)}</small></button><button data-a="import">${ic('upload')}${t('st_import')}<small>${t('st_import_sub')}</small></button><button data-a="loeschen">${ic('trash')}${t('st_delete')}<small>${t('st_delete_sub')}</small></button></div><input type="file" accept="application/json" data-datei hidden><p class="lok">${ic('lock')}${t('st_local')} · v${APP_VERSION}</p>`, `<button class="kn breit" data-a="nameok">${t('finish')}</button>`);
  if (s === 'loeschen') return wrap(t('del_title'), `<p class="mute" style="margin:0">${t('del_text')}</p>`, `<button class="kn zwei" data-a="einstellungen">${t('cancel')}</button><button class="kn warnkn" data-a="loeschenja">${t('del_btn')}</button>`);
  if (s === 'hinweise') { const hs = hinweise(); return wrap(tn('hints', hs.length), hs.length ? hs.map(h => `<div class="hkl ${h.gut ? 'gut' : ''}">${ic(h.gut ? 'check' : 'warn')}<span><b>${esc(h.titel)}</b><small>${esc(h.text)}</small></span><button class="mini" ${h.iid ? `data-ev="${h.iid}"` : `data-weg="${h.weg}"`}>${esc(h.aktion)}</button></div>`).join('') : `<p class="mute">${t('nothing_open')}</p>`); }
  if (s === 'luecke') {
    const l = A.lk, an = A.hoert && A.mic && A.mic.lk;
    const gap = l.von != null, kopfZ = gap ? `${tagl(wd(l.date))}, ${datumKurz(l.date)} · ${hm2(l.von)}–${hm2(l.bis)} · ${t('lk_free', { t: fmtMin(l.bis - l.von) })}` : `${gross(tagKurz(l.date))}, ${datumKurz(l.date)} · ${t('lk_hint_day')}`;
    return wrap(gap ? t('lk_title_gap') : t('lk_title'), `<p class="mute" style="margin:0 0 10px">${kopfZ}</p><textarea class="feld text" rows="4" placeholder="${esc(gap ? t('lk_ph_gap') : t('lk_ph'))}" data-f="lktext" aria-label="${t('lk_aria')}">${esc(l.text || '')}</textarea><div class="reihe" style="margin-top:10px;align-items:center"><button class="kn drei klein" data-a="lkmic">${ic('mic')}${an ? t('lk_listening') : t('speak')}</button><span class="mute klein">${gap ? t('lk_gap_note') : t('lk_note')}</span></div>`,
      `<button class="kn zwei" data-a="termin" data-datum="${l.date}" data-von="${hm2(gap ? l.von : 17 * 60)}" data-bis="${hm2(gap ? Math.min(l.bis, l.von + 60) : 18 * 60)}">${t('lk_fields')}</button><button class="kn" data-a="lkok" ${(l.text || '').trim() ? '' : 'disabled'}>${t('enter')}</button>`);
  }
  if (s === 'termin') { const f = A.form || {}; return wrap(f.id ? t('f_title_edit') : t('f_title_new'), terminForm(), `${f.id ? `<button class="kn zwei" data-a="loeschtermin">${ic('trash')}${t('ev_delete')}</button>` : `<button class="kn zwei" data-a="blattzu">${t('cancel')}</button>`}<button class="kn" data-a="terminok">${f.id ? t('save') : t('enter')}</button>`, true); }
  if (s === 'move') {
    const f = A.form || {}, e = f.iid && byIid(f.iid); if (!e) return '';
    return wrap(esc(t('ev_move_title', { title: e.t })), `<p class="mute" style="margin:0 0 12px">${e.wd !== undefined ? t('ev_move_once') : t('ev_move_single')}${t('ev_duration_stays', { d: fmtMin(min(e.e) - min(e.s)) })}</p><div class="form"><div class="reihe" style="margin-bottom:10px"><label class="lbl">${t('ev_day')}<input class="feld" type="date" value="${esc(f.date)}" data-f="date"></label><label class="lbl">${t('ev_start')}<input class="feld" type="time" value="${esc(f.s)}" data-f="s"></label></div></div>`, `<button class="kn zwei" data-ev="${e.iid}">${t('back')}</button><button class="kn" data-a="moveok">${t('ev_move')}</button>`);
  }
  if (s.startsWith('plan:')) {
    const p = D.plans.find(x => x.id === s.slice(5)); if (!p) return ''; const n = D.events.filter(e => e.quelle === p.id).length;
    return wrap(esc(p.name), `<div class="zeile"><span class="mute">${t('pl_read_at')}</span><b>${esc(p.datum)}</b></div><div class="zeile"><span class="mute">${t('pl_in_cal')}</span><b>${tn('events', n)}</b></div><p class="mute klein" style="margin:10px 0 0">${t('pl_single_note')}</p>`, `<button class="kn zwei" data-a="planweg" data-id="${p.id}">${ic('trash')}${t('pl_remove')}</button><button class="kn" data-a="blattzu">${t('finish')}</button>`);
  }
  if (s.startsWith('ev:')) {
    const e = byIid(s.slice(3)); if (!e) return '';
    const kf = konfliktVon(e), v = kf && vorschlag(e), ev = D.events.find(x => x.id === e.id);
    const prop = v ? { id: 'ev', iid: e.iid, s: v.s, e: v.e, von: { s: e.s, e: e.e }, warum: v.warum, applied: false } : null;
    const z = (l, w) => `<div class="zeile"><span class="mute">${l}</span><b>${w}</b></div>`;
    return wrap(esc(e.t), `${z(t('ev_when'), `${datumLang(e.date)}, ${e.s}–${e.e}`)}${z(t('ev_kind'), `${artName(e.k)}${e.k === 'tr' && e.load ? ' · ' + LAST()[e.load] : ''}${e.wd !== undefined ? ' · ' + t('every_week_lc') : ''}`)}${e.sub && e.sub !== artName(e.k) ? z(t('ev_place'), esc(e.sub)) : ''}${e.notiz ? z(t('ev_content'), esc(e.notiz)) : ''}${e.off ? z(t('ev_state'), t('ev_cancels')) : ''}${e.verschoben ? z(t('ev_changed'), t('ev_moved_from', { s: ev.s, e: ev.e })) : ''}${kf ? `<p class="mute" style="margin:10px 0 0">${esc(t('ev_overlaps', { with: kf.t }))}</p>${prop ? vorschlagBlock(prop).replace('data-prop="ev"', `data-evprop="${e.iid}"`).replace('data-anders="ev"', `data-move="${e.iid}"`) : `<p class="mute">${t('ev_no_window')}</p>`}` : ''}<div class="reihe" style="margin-top:12px"><button class="kn klein zwei" data-move="${e.iid}">${ic('clock')}${t('ev_move')}</button>${e.k === 'tr' ? `<button class="kn klein zwei" data-done="${e.iid}">${ic(e.done ? 'undo' : 'check')}${e.done ? t('ev_undone') : t('ev_done')}</button>` : ''}<button class="kn klein zwei" data-off="${e.iid}">${e.off ? t('ev_takes_place') : e.wd !== undefined ? t('ev_cancel_once') : t('ev_cancel')}</button>${e.verschoben ? `<button class="kn klein zwei" data-evundo="${e.iid}">${t('ev_back_to', { s: ev.s })}</button>` : ''}</div>`, `<button class="kn zwei" data-bearbeiten="${e.iid}">${t('ev_edit')}</button><button class="kn ${prop ? 'zwei' : ''}" data-a="blattzu">${t('finish')}</button>`);
  }
  return '';
}
function toast() { return A.toast ? `<div class="toast ${ein('toast')}" role="status" aria-live="polite"><span>${esc(A.toast.t)}</span>${A.toast.undo ? `<button data-a="toastundo">${t('undo')}</button>` : ''}</div>` : ''; }
function zeigeToast(tt, undo) { A.toast = { t: tt, undo: !!undo }; A.undo = undo || null; clearTimeout(TT); TT = setTimeout(() => { A.toast = null; A.undo = null; VOR.toast = null; const el = root.querySelector('.toast'); if (el) el.remove(); }, undo ? 6000 : 3400); }
function hoerBlock() { return A.hoert && !(A.mic && A.mic.gross) ? `<div class="hoer" data-area="hoer"><span class="welle"><i></i><i></i><i></i><i></i><i></i></span><div><b>${t('listening')}</b><small data-hoertext aria-live="polite">${esc(A.hoerText || t('just_speak'))}</small></div><button class="kn klein zwei" data-a="micfertig">${t('finish')}</button></div>` : ''; }

// ---------- Erster Start: Erzählen · Name · Alltag · Training · Vorlieben · Plan ----------
function seiteErststart() {
  const st = A.es.step, n = 6, pt = `<div class="pt" role="progressbar" aria-label="${t('ob_step', { a: st + 1, b: n })}" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${st + 1}">${Array.from({ length: n }, (_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>`;
  const nav = (next = t('next')) => `<div class="unten"><button class="kn zwei" data-a="esback">${t('back')}</button><button class="kn" data-a="esnext">${next}</button></div>`;
  if (st === 0) {
    const hat = !!D.profil.erz, an = A.hoert && A.mic && A.mic.gross, v = D.profil.erzV || [];
    const status = an ? `<span class="welle"><i></i><i></i><i></i><i></i><i></i></span>${t('listening')}` : esc(A.micFehler || (hat ? t('ob_tell_more') : t('ob_tell_start')));
    const text = an ? `<p class="erz ${A.hoerText ? '' : 'blass'}" data-hoertext>${esc(A.hoerText || t('just_speak'))}</p>` : hat ? `<p class="erz">${esc(D.profil.erz)}</p>` : `<p class="erz blass">${t('ob_tell_example')}</p>`;
    const verst = hat && !an ? `<h3 class="pfh">${t('ob_understood')}</h3>${v.length ? `<div class="chips pf" style="padding:0 0 8px">${v.map(x => `<span class="chip on">${esc(x)}</span>`).join('')}</div><p class="mute klein" style="margin:0 0 12px">${t('ob_change_later')}</p>` : `<p class="mute klein" style="margin:0 0 12px">${t('ob_nothing')}</p>`}` : '';
    return `<div class="es" data-area="es">${pt}<div class="marke" style="margin-bottom:18px"><span class="wort gross">${INF}möbius</span></div><h1>${t('ob_tell_title')}</h1><p>${t('ob_tell_text')}</p><div class="sprach ${an ? 'an' : ''}"><button class="sp-mic" data-a="${an ? 'micfertig' : 'eszuhoeren'}" aria-label="${an ? t('finish') : t('speak')}"><i></i><i></i>${ic('mic')}</button><p class="sp-status" aria-live="polite">${status}</p></div>${text}${verst}<div class="unten">${an ? `<button class="kn" data-a="micfertig">${t('finish')}</button>` : hat ? `<button class="kn zwei" data-a="esneu">${t('ob_retell')}</button><button class="kn" data-a="esnext">${t('next')}</button>` : `<button class="kn zwei" data-a="esnext">${t('ob_rather_tap')}</button>`}</div></div>`;
  }
  if (st === 1) return `<div class="es" data-area="es">${pt}<h1>${t('ob_name_title')}</h1><p>${t('ob_name_text')}</p><input class="feld" placeholder="${t('st_name_ph')}" aria-label="${t('st_name_ph')}" value="${esc(D.name)}" data-f="esname" autocomplete="given-name">${nav()}</div>`;
  if (st === 2) return `<div class="es" data-area="es">${pt}<h1>${t('ob_day_title')}</h1><p>${t('ob_day_text')}</p><textarea class="feld text" rows="3" placeholder="${esc(t('ob_day_ph'))}" data-f="esalltag" aria-label="${t('ob_day_aria')}">${esc(D.profil.alltag || '')}</textarea><div class="chips pf" style="padding:8px 0 14px">${t('ob_words').map(w => `<button class="chip" data-alltagwort="${esc(w)}">${esc(w)}</button>`).join('')}</div>${nav()}</div>`;
  if (st === 3) return `<div class="es" data-area="es">${pt}<h1>${t('ob_sport_title')}</h1><p>${t('ob_sport_text')}</p>${pfSport()}<h3 class="pfh">${t('ob_unit')}</h3>${pfChips('dauer', [[30, '30 min'], [45, '45 min'], [60, '60 min'], [90, '90 min']])}${freitext('k1')}${nav()}</div>`;
  if (st === 4) return `<div class="es" data-area="es">${pt}<h1>${t('ob_pref_title')}</h1><p>${t('ob_pref_text')}</p><h3 class="pfh">${t('ob_pref_time')}</h3>${zeitChips()}<h3 class="pfh">${t('p_hard')}</h3>${hartChips(t('ob_hard_we'), t('ob_hard_week'))}<h3 class="pfh">${t('p_free_days')}</h3>${pfFrei()}${freitext('k2')}<p class="pfsatz">${ic('spark')}${pfSatz()}</p>${nav()}</div>`;
  const nE = erzT().length;
  return `<div class="es" data-area="es">${pt}<h1>${t('ob_plan_title')}</h1><p>${t('ob_plan_text')}</p><div class="quellen">${nE ? `<button class="quelle breit" data-a="esfertig" data-dann="erz">${ic('mic')}<span>${t('ob_from_story')}<small>${tn('ob_from_story_sub', nE)}</small></span></button>` : ''}<button class="quelle" data-a="esfertig" data-dann="impneu">${ic('text')}<span>${t('ob_paste')}<small>${t('ob_paste_sub')}</small></span></button><button class="quelle" data-a="esfertig" data-dann="schnell">${ic('plus')}<span>${t('ob_self')}<small>${t('ob_self_sub')}</small></span></button><button class="quelle ${kiAn() ? '' : 'schwach'}" data-a="esfertig" data-dann="datei">${ic('upload')}<span>${t('ob_file')}<small>${t('ob_file_sub')}</small></span></button></div><div class="unten"><button class="kn zwei" data-a="esback">${t('back')}</button><button class="kn" data-a="esfertig">${t('ob_look')}</button></div></div>`;
}
