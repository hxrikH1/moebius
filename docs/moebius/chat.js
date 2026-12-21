/* möbius PWA · Chat: feste deutsche Regeln auf dem Gerät + echte KI über die Supabase-Funktion "chat".
 * Regel seit Runde 9: klare Ansagen führt möbius sofort aus und bietet Rückgängig an. Eigene Vorschläge warten auf „Übernehmen“.
 * Die KI (Claude Haiku) bekommt Nachricht, Datum, eingelesene Pläne (Name, Umfang, Beginn) und die Termine dieser Woche und der nächsten 14 Tage.
 * Werkzeug-Aufrufe führt die App hier aus, mit Rückgängig. Einen ganzen Plan verschiebt sie erst nach einem Tipp auf die Vorschau. */
"use strict";

function chatFrisch() { const h = heuteIso(); if (D.msgsTag !== h) { D.msgs = []; D.ktx = {}; D.msgsTag = h; } D.ktx = D.ktx || {}; }
const STOPW = /^(und|mit|der|die|das|den|dem|ein|eine|einen|bei|für|von|auf|uhr|bitte|mein|meine|meinen|heute|morgen|übermorgen|kannst|könntest|können|kann|man|mal|doch|wann|wo|wie|viel|zeit|frei|wieder|lieber|besser|eher|nee|nein|oder|dann|stattdessen|jetzt|nochmal|ganz|einfach|diese[nrs]?|ihn|sie|ihm|dir|mir|was|als|nächste[snm]?|gerne?|schon|wäre|soll\w*|muss|habe[nt]?|hast|bin|bist|sind|und|aber|auch|nur|training|einheit|sport|workout|legen?|setzen?|noch|nach|vor|statt|lieber|termin|verschieb\w*|verleg\w*|schieb\w*|lösch\w*|streich\w*|entfern\w*|fällt|aus|ab|sag\w*|später|früher|stunden?|minuten|gemacht|erledigt|geschafft|abgehakt|ist|hab|habe|ich|montags?|dienstags?|mittwochs?|donnerstags?|freitags?|samstags?|sonntags?|woche|nächste[nr]?)$/;
function findeTermin(x, quellTag) {
  const h = heuteIso(), tg = quellTag ? [quellTag] : Array.from({ length: 14 }, (_, i) => plusTage(h, i));
  const worte = x.split(/[^a-zäöüß]+/).filter(w => w.length > 2 && !STOPW.test(w)), sportT = SPORTW.find(([re]) => re.test(x)), kand = [];
  tg.forEach(d => inst(d).forEach(e => {
    if (e.off || (!quellTag && d === h && min(e.e) <= jetztMin())) return;
    const tl = e.t.toLowerCase(), tw = tl.split(/[^a-zäöüß0-9]+/).filter(w => w.length > 2); let p = 0;
    worte.forEach(w => { if (tw.includes(w)) p += 4; else if (tw.some(y => y.startsWith(w.slice(0, 4)) || w.startsWith(y.slice(0, 4)))) p += 3; else if (tl.includes(w)) p += 2; });
    if (sportT && sportT[1] !== 'Training' && sportT[0].test(tl)) p += 3;
    if (/training|einheit|\bsport\b|workout/.test(x) && e.k === 'tr') p += 2;
    if (/klausur|prüfung|\btest\b/.test(x) && e.k === 'ex') p += 2;
    kand.push({ e, p, ctx: (e.iid === (D.ktx || {}).iid ? 2 : 0) + (d === A.tag ? 1 : 0) });
  }));
  if (!kand.length) return null;
  const max = Math.max(...kand.map(k => k.p));
  if (max === 0) return quellTag && kand.length === 1 ? { e: kand[0].e } : null;
  const top = kand.filter(k => k.p === max).sort((a, b) => b.ctx - a.ctx || (a.e.date + a.e.s).localeCompare(b.e.date + b.e.s));
  const erste = top.filter(k => k.e.date === top[0].e.date);
  return erste.length > 1 ? { mehrere: erste.map(k => k.e) } : { e: top[0].e };
}
function aendere(ak, e) {
  if (ak.art === 'move' && ak.s == null && ak.delta == null && !ak.date) {
    const v = vorschlag(e);
    if (v) return { who: 'mb', text: `${tagl(wd(e.date))} überschneidet sich ${e.t} mit ${v.mit}. So würde ich es legen:`, prop: { id: uid(), iid: e.iid, s: v.s, e: v.e, von: { s: e.s, e: e.e }, warum: v.warum, applied: false } };
    return { who: 'mb', text: `Auf wann soll ${e.t}? Sag zum Beispiel „${e.t.split(' ')[0]} auf 19 Uhr“ oder „eine Stunde später“.` };
  }
  return fuehreAus(ak, e);
}
const SPORT_TITEL = { laufen: 'Lauf', kraft: 'Krafttraining', fussball: 'Fußball', rad: 'Radfahren', schwimmen: 'Schwimmen', fitness: 'Fitness', sonst: 'Training' };
const ZW = { ein: 1, eine: 1, einen: 1, einmal: 1, zwei: 2, zweimal: 2, drei: 3, dreimal: 3, vier: 4, viermal: 4, fünf: 5, fünfmal: 5, sechs: 6, sechsmal: 6 };

// ---------- Die deutschen Regeln: Satz → Antwort (ohne KI) ----------
function antwort(text) {
  text = text.replace(/\s+/g, ' ').trim(); const x = text.toLowerCase(), h = heuteIso();
  const k = D.ktx = D.ktx || {}, kurz = x.replace(/[.!?,]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(danke|dank dir|vielen dank|super|top|perfekt|cool|klasse|sehr gut|alles klar|passt danke|ok danke|okay danke)( dir| schön| möbius| danke)?$/.test(kurz)) return { who: 'mb', text: 'Gern. Sag Bescheid, wenn sich etwas ändert.' };
  if (/^(mach (das|es) |bitte )?(wieder )?rückgängig( machen)?( bitte)?$|^(nimm|mach) (das|es) (wieder )?zurück$|^doch nicht$|^zurück$|^(das )?war falsch$/.test(kurz)) { const z = letztesZurueck(); return z ? { who: 'mb', text: `Zurückgenommen: **${z}**. Dein Plan ist wieder wie vorher.`, tipps: [t('q_today')] } : { who: 'mb', text: 'Es gibt gerade nichts, was ich zurücknehmen kann.' }; }
  if (k.offen && /^(ja|jo|jap|klar|ok|okay|passt|gern|gerne|mach|bitte|genau|übernehmen|eintragen)?( ?(ja|bitte|gern|gerne|mach das|mach es|mach|so machen|übernehmen|eintragen|alle eintragen|alle|passt so|passt))*$/.test(kurz) && kurz) return offenAnnehmen(k);
  if (k.offen && /^(nein|nee|nö|lass|lass es|lieber nicht|nicht|abbrechen|verwerfen|nein danke|lass mal)$/.test(kurz)) { const p = k.offen.art === 'plan' ? planFinde(k.offen.id) : k.offen.art === 'pv' ? pvFinde(k.offen.id) : null; if (p) p.weg = true; k.offen = null; return { who: 'mb', text: 'Alles klar, ich lasse es, wie es ist.' }; }
  if (/^(ja|nein|ok|okay|passt)$/.test(kurz)) return { who: 'mb', u: 1, text: 'Wozu genau? Sag mir, was ich eintragen oder ändern soll.' };
  if (/was kannst du|was geht alles|\bhilfe\b|wie funktionierst|was kann ich (dich )?fragen|zeig\w* (mir )?beispiele/.test(x)) return { who: 'mb', text: 'Das kann ich für dich tun:\n• **Eintragen:** „Lauf Donnerstag 18 Uhr“\n• **Ändern:** „Training auf 13 Uhr“, „eine Stunde später“, „fällt morgen aus“\n• **Planen:** „Plane meine Trainingswoche“\n• **Fragen:** „Was steht morgen an?“, „Habe ich Freitag um 17 Uhr Zeit?“\nDu kannst einfach weiterreden: „doch lieber 19 Uhr“, „jede Woche“ oder „rückgängig“.', tipps: [t('q_today'), t('q_plan_week'), t('q_free')] };
  if (/wer bist du|was bist du|bist du (eine |ne )?ki|bist du chatgpt|bist du echt/.test(x)) return { who: 'mb', u: 1, text: kiAn() ? 'Ich bin möbius, dein Planer für Pflicht und Training. Klare Ansagen verstehe ich mit festen Regeln, freie Fragen beantwortet ein Sprachmodell von Anthropic (Claude).' : 'Ich bin möbius, dein Planer für Pflicht und Training. Ohne Konto arbeite ich mit festen Regeln auf deinem Gerät. Eintragen, verschieben und deine Woche planen kann ich trotzdem.', tipps: [t('q_help')] };
  const dm = datumIn(x), tm = dm ? maske(x, [dm]) : x, zs = zeitenIn(tm).map(z => pmFix(z, x));
  const tnn = tagNennungen(tm, zs.length ? zs[zs.length - 1].s : null, dm);
  const frage = /^(was|wann|wie|wo|welche\w*|wer|zeig\w*|gibt|kann ich|bin ich|habe? ich)\b/.test(x) || (/\?$/.test(x) && !/^(kannst|könntest|kann man|bitte|mach|leg|trag|verschieb|schieb|setz)/.test(x));
  const wAus = /fällt\b.*\baus\b|ausfallen|absag|\bsag\b.*\bab\b|streich/.test(x), wWeg = /lösch|entfern/.test(x);
  const wMove = /verschieb|verleg|\bschieb|umleg|\bleg(?:e|en|st)?\b|später\b|früher\b|stattdessen|vorzieh/.test(x), wDone = /\b(gemacht|erledigt|geschafft|abgehakt)\b/.test(x) && !/^(was|wie|wann)\b/.test(x);
  const aufIdx = x.lastIndexOf(' auf '), delta = deltaIn(x), art = wAus ? 'aus' : wWeg ? 'weg' : wMove ? 'move' : wDone ? 'done' : null;
  const implizit = !art && !frage && aufIdx >= 0 && zs.some(z => z.i >= aufIdx);
  const namen = x.split(/[^a-zäöüß]+/).filter(w => w.length > 2 && !STOPW.test(w)), sportDa0 = SPORTW.some(([re]) => re.test(x)), kE = k.iid ? byIid(k.iid) : null;
  const folge = !!kE && !frage && !namen.length && !sportDa0 && !/^und\b|\btermin|\btrag|eintragen|\bneue[rn]?\b/.test(x) && !!(art || zs.length || delta != null || (tnn.length && /\b(lieber|doch|auf|besser|eher|stattdessen)\b/.test(x)));
  const ohnePlan = x.replace(/[a-zäöüß]*plan\b/g, ' ');
  if (/verschieb|verleg|\bschieb/.test(x) && ohnePlan !== x && !zs.length && !findeTermin(ohnePlan)) return { who: 'mb', u: 1, text: 'Einen ganzen Plan verschiebe ich nur mit der KI. Einzelne Termine gehen auch so, zum Beispiel „Lauf auf 19 Uhr“.', tipps: [t('q_today')] };
  if (/\bplan(e|en|st)?\b.*\b(woche|training|einheit\w*|läufe|lauf|sport)|trainingsplan|wann soll(te)? ich trainieren|schlag\w* .*(training|einheit|läufe)/.test(x)) return planVorschlag(x);
  if (k.offen && k.offen.art === 'plan' && !zs.length && /^(nur |lieber |doch |mach |bitte )*(\d|eine[n]?|ein|zwei|drei|vier|fünf|sechs)\b/.test(kurz)) { const p = planFinde(k.offen.id); if (p) { p.weg = true; return planVorschlag(kurz, p); } }
  if (/^(und |bitte |mach (das|es) )?(das )?(jede woche|wöchentlich|jede woche wiederholen|immer)( bitte)?$/.test(kurz) && kE) {
    const ev = D.events.find(y => y.id === kE.id); if (ev.wd !== undefined) return { who: 'mb', text: `**${kE.t}** läuft schon jede Woche.` };
    const u = tat(ev.id, () => { const mv = (ev.moves || {})[ev.date]; if (mv) { ev.s = mv.s; ev.e = mv.e; delete ev.moves[ev.date]; } ev.wd = wd(ev.date); ev.from = ev.date; delete ev.date; });
    return { who: 'mb', text: `Erledigt: **${kE.t}** steht jetzt jeden ${tagl(wd(kE.date))} um ${kE.s} im Plan.`, tat: { id: uid(), art: 'woche', label: t('week_label'), t: kE.t, k: kE.k, date: kE.date, tag: `${tage(wd(kE.date))} · ${t('every_week_lc')}`, zeit: `${kE.s}–${kE.e}`, iid: kE.iid, u, kurz: t('toast_weekly', { title: kE.t }) } };
  }
  if (k.offen && k.offen.art === 'neu' && zs.length && !namen.length && !sportDa0 && !frage && !art) { const m = D.msgs.find(y => y.neu && y.neu.id === k.offen.id); if (m && !m.neu.applied) { const it = m.neu.item, dauer = min(it.e) - min(it.s), z = zs[0]; m.neu.applied = true; return eintragen({ ...it, s: hm2(z.s), e: hm2(z.e != null ? z.e : Math.min(1440, z.s + dauer)), date: tnn[0] ? tnn[0].date : it.date, wd: wd(tnn[0] ? tnn[0].date : it.date) }, it.woechentlich); } }
  if (art || implizit || folge) {
    const a = art || 'move', vorAuf = aufIdx >= 0 ? tnn.filter(y => y.i < aufIdx) : tnn, nachAuf = aufIdx >= 0 ? tnn.filter(y => y.i > aufIdx) : [];
    let quellTag = a === 'move' ? (vorAuf[0] ? vorAuf[0].date : null) : (tnn[0] ? tnn[0].date : null), zielTag = a === 'move' && nachAuf[0] ? nachAuf[0].date : null;
    const such = a === 'move' && aufIdx >= 0 ? x.slice(0, aufIdx) : x;
    let f = folge && !art ? null : findeTermin(such, quellTag);
    if (!f && quellTag && a === 'move' && !zielTag) { f = findeTermin(such, null); if (f) { zielTag = quellTag; quellTag = null; } }
    if (!f && folge) { f = { e: kE }; if (a === 'move' && !zielTag && tnn.length) zielTag = tnn[0].date; }
    if (f) {
      const z = zs.length ? zs[zs.length - 1] : null;
      // „auf Sonntag“ am Sonntagabend meint den nächsten Sonntag, nicht die vergangene Stunde heute
      if (zielTag === h && f.e && (z ? z.s : min(f.e.s)) <= jetztMin()) zielTag = plusTage(h, 7);
      const ak = { art: a, s: a === 'move' && z ? z.s : null, date: zielTag, delta: a === 'move' ? delta : null };
      if (f.mehrere) return { who: 'mb', text: 'Welchen Termin meinst du?', wahl: { id: uid(), ak, liste: f.mehrere.map(e => e.iid) } };
      return aendere(ak, f.e);
    }
    if (!implizit) return { who: 'mb', u: 1, text: D.events.length ? `Ich finde dazu keinen Termin${quellTag ? ' ' + tagWort(quellTag) : ' in den nächsten 14 Tagen'}. Nenn mir den Namen, zum Beispiel „Lauf auf 19 Uhr“.` : 'Es ist noch nichts eingetragen. Sag mir zuerst einen Termin, zum Beispiel „Lauf Donnerstag 18 Uhr“.' };
  }
  if (!frage || /^trag|eintragen/.test(x)) {
    let z = zs[0] || null;
    if (!z && tnn.length) { const m = maske(tm, tnn).match(new RegExp('\\b(\\d{1,2})\\b' + EINH)); if (m && +m[1] <= 24) z = pmFix({ i: m.index, l: m[0].length, s: +m[1] * 60, e: null }, x); }
    const sportDa = SPORTW.some(([re]) => re.test(x));
    if (z) {
      let date = tnn[0] ? tnn[0].date : null;
      if (!date) { date = A.scene === 'start' && A.tag >= h ? A.tag : h; if (date === h && z.s <= jetztMin()) date = plusTage(h, 1); }
      const woech = /\bjede[nrs]?\b|\bimmer\b|wöchentlich|regelmäßig/.test(x) || tnn.some(y => y.pl);
      const { t: titel, inhalt } = titelUndInhalt(text, [z, ...tnn]), kk = artRaten(titel + ' ' + inhalt), dauer = dauerIn(x);
      if (titel === 'Termin' && !/termin/.test(x)) return { who: 'mb', u: 1, text: `Was soll ${tagWort(date)} um ${hm2(z.s)} sein? Sag mir einen Titel dazu, zum Beispiel „Lauf ${hm2(z.s)}“.` };
      const e = z.e != null ? z.e : Math.min(1440, z.s + (dauer || (kk === 'tr' ? (D.profil.dauer || 60) : 60)));
      const load = kk === 'tr' ? (/locker|ruhig|regenerat|easy|entspannt/.test(x) ? 1 : /hart|intervall|tempo|wettkampf|\bspiel\b|intensiv/.test(x) ? 3 : 2) : undefined;
      return eintragen({ t: titel, sub: artName(kk), k: kk, s: hm2(z.s), e: hm2(e), date, wd: wd(date), load, notiz: inhalt }, woech);
    }
    if (tnn.length && (sportDa || /\btrag|termin/.test(x))) {
      const date = tnn[0].date, { t: titel, inhalt } = titelUndInhalt(text, tnn), kk = artRaten(titel + ' ' + inhalt), dauer = dauerIn(x) || (kk === 'tr' ? (D.profil.dauer || 60) : 60);
      const zeit = D.profil.zeit, passt = ([a]) => zeit === 'morgens' ? a < 12 * 60 : zeit === 'mittags' ? a >= 11 * 60 && a < 16 * 60 : a >= 16 * 60;
      const fen = frei(date, dauer).filter(([a, b]) => date !== h || b - Math.max(a, jetztMin() + 15) >= dauer), kand = fen.filter(passt)[0] || fen[0];
      if (!kand) return { who: 'mb', text: `${tagl(wd(date))} ist kein Fenster von ${fmtMin(dauer)} frei. Sag mir eine Uhrzeit, dann trage ich es trotzdem ein.` };
      const s = Math.max(kand[0], date === h ? Math.ceil((jetztMin() + 15) / 15) * 15 : 0, zeit === 'abends' && kand[1] - dauer >= 17 * 60 ? Math.max(kand[0], 17 * 60) : 0);
      return { who: 'mb', text: `Du hast keine Uhrzeit gesagt. ${tagl(wd(date))} ist ${hm(kand[0])}–${hm(kand[1])} frei. Passt es so?`, neu: { id: uid(), item: { t: titel, sub: artName(kk), k: kk, s: hm2(s), e: hm2(s + dauer), date, wd: wd(date), woechentlich: tnn.some(y => y.pl), load: kk === 'tr' ? 2 : undefined, notiz: inhalt }, applied: false } };
    }
  }
  const d = tnn[0] ? tnn[0].date : null, sportT = SPORT_TITEL[D.profil.sport[0]] || 'Training';
  const tagAntwort = (y, rest) => {
    let evs = inst(y).filter(e => !e.off); if (rest && y === h) evs = evs.filter(e => min(e.e) > jetztMin());
    const tr = evs.filter(e => e.k === 'tr'), fr = frei(y, 60).filter(([a, b]) => y !== h || b - jetztMin() >= 60).map(([a, b]) => `${hm(y === h ? Math.max(a, Math.ceil(jetztMin() / 15) * 15) : a)}–${hm(b)}`);
    const txt = !evs.length ? `${tagN(y)}, ${datumKurz(y)}, ist ${rest && y === h ? 'nichts mehr' : 'nichts'} geplant. Der Tag ist frei.` : `${tagN(y)}, ${datumKurz(y)}: **${evs.length} ${evs.length === 1 ? 'Termin' : 'Termine'}**${tr.length === 1 ? `, Training ist ${tr[0].t} um ${tr[0].s}` : tr.length ? `, davon ${tr.length} Einheiten` : ', kein Training'}.${fr.length ? ` Frei bist du ${fr.slice(0, 2).join(' und ')}.` : ' Viel Luft bleibt nicht.'}`;
    return { who: 'mb', text: txt, list: evs, _frage: 'tag', tipps: [y === plusTage(h, 1) ? 'Und übermorgen?' : 'Und morgen?', t('q_free')] };
  };
  const freiAntwort = y => ({ who: 'mb', text: y ? `${tagN(y)} hast du diese freien Fenster ab 45 Minuten:` : 'In den nächsten Tagen hast du diese freien Fenster ab 45 Minuten:', frei: (y ? [y] : freiTage(6)).map(z => [`${tage(wd(z))} ${vonIso(z).getDate()}.`, frei(z).map(([a, b]) => `${hm(a)}–${hm(b)}`)]), _frage: 'frei', tipps: [t('q_plan_week'), t('q_tomorrow')] });
  if (d && !zs.length && (/^und\b/.test(x) || kurz.split(' ').length <= 2)) return k.frage === 'frei' ? freiAntwort(d) : tagAntwort(d);
  if (frage && zs.length && /zeit|frei|kann ich|passt|geht|klappt|möglich/.test(x)) {
    const y = d || h, z = zs[0], bis = z.e != null ? z.e : z.s + 60, kf = inst(y).filter(e => !e.off && min(e.s) < bis && min(e.e) > z.s), f = frei(y, 1).find(([a, b]) => a <= z.s && b > z.s);
    if (!kf.length) return { who: 'mb', text: `Ja. ${tagN(y)} um ${hm2(z.s)} bist du frei${f ? `, bis ${hm(f[1])}` : ''}.`, _frage: 'frei', tipps: [`${sportT} ${y === h ? 'heute' : y === plusTage(h, 1) ? 'morgen' : tagl(wd(y))} ${hm2(z.s)}`, `Was steht ${y === h ? 'heute' : y === plusTage(h, 1) ? 'morgen' : 'am ' + tagl(wd(y))} an?`] };
    return { ...freiAntwort(y), text: `Nein, da ist **${kf[0].t}** (${kf[0].s}–${kf[0].e}). Frei wäre ${y === h ? 'heute' : y === plusTage(h, 1) ? 'morgen' : 'am ' + tagl(wd(y))}:` };
  }
  const naechsterT = filt => { for (let i = 0; i < 14; i++) { const y = plusTage(h, i), e = inst(y).find(e => !e.off && filt(e) && (i > 0 || min(e.s) > jetztMin())); if (e) return e; } return null; };
  if (/nächste[srnm]?\b.*(training|einheit|lauf|termin|sport)|wann (ist|hab\w*|muss) .*(wieder )?(training|sport)|als nächstes/.test(x)) {
    const alle = /termin|als nächstes/.test(x) && !/training|einheit|sport|lauf/.test(x), e = naechsterT(e => alle || e.k === 'tr');
    return e ? { who: 'mb', text: `${alle ? 'Als Nächstes kommt' : 'Dein nächstes Training ist'} **${e.t}**, ${tagWort(e.date)} um ${e.s}.`, list: [e], _iid: e.iid, tipps: ['Eine Stunde später', 'Fällt aus'] } : { who: 'mb', text: alle ? 'In den nächsten 14 Tagen steht nichts an.' : 'In den nächsten 14 Tagen ist kein Training eingetragen.', tipps: [t('q_plan_week')] };
  }
  if (d && /was|steht|\ban\b|plan|termine|hab|\blos\b|sieht/.test(x) && !/zeit|frei|lücke/.test(x)) return tagAntwort(d, /\bnoch\b/.test(x));
  if (/was (steht|ist|kommt|habe ich)\b.*\ban\b|mein tag|wie sieht .*tag/.test(x)) return tagAntwort(h, /\bnoch\b/.test(x));
  if (/zeit|frei|lücke|platz/.test(x)) return freiAntwort(d);
  if (/^(wann|wo|um wie ?viel uhr)\b/.test(x)) {
    const f = namen.length || sportDa0 ? findeTermin(x, d) : null, e = f && (f.e || f.mehrere[0]);
    if (e) return { who: 'mb', text: `**${e.t}** ist ${tagWort(e.date)} ${e.s}–${e.e}${e.sub && e.sub !== artName(e.k) ? ', ' + e.sub : ''}.`, list: f.mehrere || [e], _iid: e.iid, tipps: ['Eine Stunde später', 'Fällt aus'] };
    if (namen.length) return { who: 'mb', u: 1, text: 'Dazu finde ich in den nächsten 14 Tagen keinen Termin.', tipps: [t('q_tomorrow')] };
    return freiAntwort(d);
  }
  if (/woche|läuft|bilanz|wie viel/.test(x)) { const b = bilanz(montag(h)), offen = hinweise().filter(y => y.iid).length; return { who: 'mb', u: 1, text: D.events.length ? `Diese Woche: **${fmtMin(b.pf)} Pflicht** und **${fmtMin(b.tr)} Training**. ${b.n ? `${b.done} von ${b.n} Einheiten sind geschafft.` : 'Es ist noch kein Training eingetragen.'}${offen ? ' Eine Überschneidung ist noch offen.' : ''}` : 'Noch ist nichts eingetragen. Sag mir einen Termin oder lies deinen Plan ein.', tipps: [b.n ? 'Wann ist mein nächstes Training?' : t('q_plan_week'), t('q_free')] }; }
  if (/\bhallo|\bhi\b|\bhey\b|\bmoin|guten (morgen|tag|abend)|servus/.test(x)) return { who: 'mb', u: 1, text: `Hallo${D.name ? ' ' + D.name : ''}. Was steht an? Sag mir einen Termin oder eine Änderung, oder frag nach deinem Tag.`, tipps: [t('q_today'), t('q_plan_week')] };
  return { who: 'mb', u: 1, text: 'Da bin ich mir nicht sicher, was du meinst. Ich kann Termine eintragen, verschieben und absagen, deine Trainingswoche planen und Fragen zu deinem Plan beantworten.', tipps: [t('q_help'), t('q_today'), t('q_plan_week')] };
}
function propUebernehmen(id, zurueck) {
  for (const m of D.msgs) { const p = m.prop; if (!p || p.id !== id) continue; const [eid, date] = p.iid.split('@'); const ev = D.events.find(e => e.id === eid); if (!ev) return; ev.moves = ev.moves || {}; if (zurueck) delete ev.moves[date]; else ev.moves[date] = { s: p.s, e: p.e }; p.applied = !zurueck; }
  offenZu(id); speichern();
}
function neuUebernehmen(id, toggle) {
  for (const m of D.msgs) { const p = m.neu; if (!p || p.id !== id) continue; if (toggle) { p.item.woechentlich = !p.item.woechentlich; } else { terminAnlegen({ ...p.item, quelle: 'chat' }, p.item.woechentlich); p.applied = true; offenZu(id); } }
  speichern();
}
// Die Antwort erscheint Wort für Wort, davor überlegt möbius kurz (drei Punkte). Der Kalender ist da schon geändert.
let STROM = null;
function stromStart(m) {
  stromEnde(true);
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tok = m.text.split(/(\s+)/); A.strom = { id: m.id, pos: -1, n: tok.length };
  STROM = setTimeout(function tick() {
    const s = A.strom; if (!s) return;
    s.pos = s.pos < 0 ? 1 : s.pos + 2;
    if (s.pos >= s.n) return stromEnde();
    const el = root.querySelector('[data-strom]');
    if (el) { el.innerHTML = fmt(tok.slice(0, s.pos).join('')); const v = root.querySelector('.verlauf'); if (v) v.scrollTop = v.scrollHeight; } else render();
    STROM = setTimeout(tick, 26);
  }, 480);
}
function stromEnde(still) { clearTimeout(STROM); STROM = null; if (A.strom) { A.strom = null; A.unten = true; if (!still) render(); } }
function antworte(a) {
  a.id = a.id || uid(); const k = D.ktx = D.ktx || {};
  if (a.tat) { k.iid = a.tat.iid || null; k.offen = null; }
  if (a.prop) { k.iid = a.prop.iid; k.offen = { art: 'prop', id: a.prop.id }; }
  if (a.neu && !a.neu.applied) { k.iid = null; k.offen = { art: 'neu', id: a.neu.id }; }
  if (a.plan) { k.iid = null; k.offen = { art: 'plan', id: a.plan.id }; }
  if (a._frage) { k.frage = a._frage; k.iid = null; } if (a._iid) k.iid = a._iid; delete a._frage; delete a._iid;
  if (!a.tipps) a.tipps = a.tat ? (a.tat.art === 'neu' ? [t('every_week'), 'Eine Stunde später', t('q_undo')] : a.tat.art === 'move' ? [t('q_undo'), 'Eine Stunde später'] : [t('q_undo')]) : a.prop ? ['Ja, übernehmen', 'Lieber 19 Uhr'] : a.neu ? ['Ja, eintragen', 'Lieber 19 Uhr'] : a.plan ? ['Ja, alle eintragen', 'Nur 2 Einheiten', 'Nächste Woche planen'] : null;
  if (lang() !== 'de' && a.tipps) a.tipps = a.tipps.filter(y => [t('every_week'), t('q_undo'), t('q_today'), t('q_tomorrow'), t('q_plan_week'), t('q_free'), t('q_help')].includes(y));
  D.msgs.push(a); if (D.msgs.length > 60) D.msgs = D.msgs.slice(-60); A.unten = true; speichern(); return a;
}
function offenZu(id) { if (D.ktx && D.ktx.offen && D.ktx.offen.id === id) D.ktx.offen = null; }
function letztesZurueck() {
  for (let i = D.msgs.length - 1; i >= 0; i--) { const m = D.msgs[i];
    if (m.pv && m.pv.applied && planZurueck(m.pv)) return m.pv.name;
    if (m.plan && m.plan.applied && !m.plan.zurueck) { planUndo(m.plan.id); return `${m.plan.n} ${m.plan.n === 1 ? 'Einheit' : 'Einheiten'}`; }
    const y = [m.tat, ...(m.taten || [])].filter(Boolean).reverse().find(z => !z.zurueck && !z.fest); if (y) { tatUndo(y.id); return y.t; }
    if (m.prop && m.prop.applied) { const e = byIid(m.prop.iid); propUebernehmen(m.prop.id, true); return e ? e.t : 'die Änderung'; } }
  return null;
}
function offenAnnehmen(k) {
  const o = k.offen; k.offen = null;
  if (o.art === 'prop') { propUebernehmen(o.id); const m = D.msgs.find(y => y.prop && y.prop.id === o.id), e = m && byIid(m.prop.iid); return { who: 'mb', text: e ? t('r_moved', { title: e.t, day: tagWort(e.date), s: e.s, e: e.e }) : 'Erledigt.', _iid: e ? e.iid : null, tipps: [t('q_undo')] }; }
  if (o.art === 'neu') { const m = D.msgs.find(y => y.neu && y.neu.id === o.id); if (!m || m.neu.applied) return { who: 'mb', text: 'Das ist schon eingetragen.' }; m.neu.applied = true; return eintragen(m.neu.item, m.neu.item.woechentlich); }
  if (o.art === 'pv') return pvAnnehmen(o.id);
  const n = planEintragen(o.id); return { who: 'mb', text: n ? `Eingetragen: **${n} ${n === 1 ? 'Einheit' : 'Einheiten'}**. Du findest sie in der Woche.` : 'Der Vorschlag ist nicht mehr offen.', tipps: [t('q_undo'), t('q_week')] };
}
// ---------- Planen: Einheiten in freie Fenster legen, nach „Mein Training“ ----------
function fensterFuer(date, dauer) {
  const zeit = D.profil.zeit, passt = ([a, b]) => zeit === 'morgens' ? a < 11 * 60 : zeit === 'mittags' ? a < 15 * 60 && b >= 12 * 60 + dauer : b >= 17 * 60 + dauer;
  const fen = frei(date, dauer), kand = fen.find(passt) || fen[0]; if (!kand) return null;
  const wunsch = zeit === 'morgens' ? 7 * 60 : zeit === 'mittags' ? 12 * 60 : 17 * 60, s = Math.min(Math.max(kand[0], wunsch), kand[1] - dauer);
  return { s, e: s + dauer, passt: fen.some(passt) };
}
function planVorschlag(x, vor) {
  const h = heuteIso(), nw = vor ? vor.nw : /nächste[nr]? woche|kommende[nr]? woche/.test(x), start = nw ? plusTage(montag(h), 7) : plusTage(h, 1), tg = wocheTage(start);
  const zm = x.match(/\b(\d|einmal|zweimal|dreimal|viermal|fünfmal|sechsmal|eine[n]?|ein|zwei|drei|vier|fünf|sechs)\b\s*(x\b|mal\b|läufe|lauf|einheit|training|kraft|workout|session|stück)?/), zahl = zm && (zm[2] || /mal$/.test(zm[1]) || vor) ? (ZW[zm[1]] || +zm[1]) : null;
  const sp = SPORTW.find(([re, n]) => n !== 'Training' && re.test(x)), titel = vor && !sp ? vor.titel : sp ? [sp[1]] : (D.profil.sport.length ? D.profil.sport.slice(0, 2).map(y => SPORT_TITEL[y] || 'Training') : ['Training']);
  const dauer = dauerIn(x) || (vor ? vor.dauer : D.profil.dauer) || 60, schon = tg.filter(d => inst(d).some(e => e.k === 'tr' && !e.off)).length;
  const n = Math.max(1, Math.min(6, zahl || Math.max(1, 3 - schon)));
  const kand = tg.filter(d => !D.profil.frei.includes(wd(d)) && !inst(d).some(e => e.k === 'tr' && !e.off)).map(d => ({ d, f: fensterFuer(d, dauer) })).filter(y => y.f);
  if (!kand.length) return { who: 'mb', text: `${nw ? 'Nächste Woche' : 'In den nächsten 7 Tagen'} finde ich kein freies Fenster von ${fmtMin(dauer)} an einem Tag ohne Training. Sag mir eine kürzere Dauer, zum Beispiel „Plane 30 Minuten“.`, tipps: [t('q_free')] };
  const gut = kand.filter(y => y.f.passt), pool = gut.length >= n ? gut : kand, k = Math.min(n, pool.length);
  const wahl = k === 1 ? [pool[0]] : Array.from({ length: k }, (_, i) => pool[Math.round(i * (pool.length - 1) / (k - 1))]).filter((y, i, a) => a.indexOf(y) === i);
  let hartDa = false;
  const items = wahl.map((y, i) => { const we = wd(y.d) >= 5, hart = !hartDa && k > 1 && (D.profil.hart === 'we' ? we : D.profil.hart === 'woche' ? !we && i > 0 : i === k - 1); if (hart) hartDa = true; const ti = titel[i % titel.length]; return { t: ti, sub: t('training'), k: 'tr', s: hm2(y.f.s), e: hm2(y.f.e), date: y.d, wd: wd(y.d), load: hart ? 3 : i % 2 ? 1 : 2, notiz: '' }; });
  const fr = D.profil.frei.map(w => tage(w)).join(', '), grund = [`Je ${fmtMin(dauer)}, am liebsten ${D.profil.zeit}`, fr ? `${fr} bleibt frei` : '', schon ? `mit deinen ${schon === 1 ? 'einer' : schon} eingetragenen ${schon === 1 ? 'Einheit' : 'Einheiten'} sind es dann ${schon + items.length}` : '', hartDa ? `die harte Einheit liegt ${D.profil.hart === 'we' ? 'am Wochenende' : D.profil.hart === 'woche' ? 'unter der Woche' : 'am Ende'}` : ''].filter(Boolean).join(', ');
  return { who: 'mb', text: `Für ${nw ? 'nächste Woche' : 'die nächsten 7 Tage'} schlage ich **${items.length} ${items.length === 1 ? 'Einheit' : 'Einheiten'}** vor${items.length < n ? ` (für ${n} reicht der Platz nicht)` : ''}. ${grund}. Nimm raus, was nicht passt.`, plan: { id: uid(), items, applied: false, nw, titel, dauer } };
}
function planFinde(id) { const m = D.msgs.find(y => y.plan && y.plan.id === id); return m ? m.plan : null; }
function planEintragen(id) {
  const p = planFinde(id); if (!p || p.applied || p.weg) return 0; const items = p.items.filter(y => !y.raus);
  p.u = tat(null, () => items.forEach(y => terminAnlegen({ ...y, quelle: 'chat' }, false))); p.applied = true; p.n = items.length; offenZu(id); speichern(); return items.length;
}
function pvAnnehmen(id) {
  const p = pvFinde(id); offenZu(id);
  return p && planSchieben(p) ? { who: 'mb', text: t('r_pv_done', { name: p.name, day: tagKw(p.neu) }), tipps: [t('q_undo'), t('q_week')] } : { who: 'mb', text: t('r_plan_gone'), tipps: [] };
}
function planUndo(id) { const p = planFinde(id); if (!p || !p.applied || p.zurueck) return; tatZurueck(p.u); p.zurueck = true; speichern(); }

// ---------- Senden: Regeln zuerst, KI für alles Freie ----------
// quelle 'start' = Leiste oder Mikro auf Heute: Änderungen erscheinen sofort im Kalender, ohne dass der Chat aufgeht.
function sende(text, quelle) {
  text = (text || '').trim(); if (!text) return; chatFrisch(); stromEnde(true);
  kiStopp(); D.msgs.push({ who: 'me', text, id: uid() }); A.sheet = null; A.sprach = false; A.tmp.chat = '';
  trackUmami('chat_message', { ki: kiAn() ? 1 : 0, lang: lang() });
  if (lang() !== 'de') { // Die festen Regeln sprechen nur Deutsch; andere Sprachen gehen an die KI.
    A.scene = 'chat';
    if (kiAn()) { kiFrage(text, () => ({ who: 'mb', text: t('r_ki_down') })); return; }
    antworte({ who: 'mb', text: kiMoeglich() ? t('r_need_login_short') : authDa() ? t('r_need_login') : t('r_ki_down'), tipps: [] }); stromStart(D.msgs[D.msgs.length - 1]); return;
  }
  const regeln = () => { try { return antwort(text); } catch (e) { console.error(e); return { who: 'mb', text: 'Das hat nicht geklappt. Sag es mir bitte noch einmal anders.' }; } };
  if (kiAn() && (text.split(/\s+/).length > 7 || /\b(und|außerdem|danach|sowie|aber|weil)\b/i.test(text))) { A.scene = 'chat'; kiFrage(text, regeln); return; }
  const a = regeln();
  if (a.u && kiAn()) { delete a.u; A.scene = 'chat'; kiFrage(text, () => a); return; }
  if (a.u && !kiAn() && authDa() && /[?]$|^(was|wie|warum|wieso|soll|kann|darf|welche)/i.test(text) && !a.list && !a.frei) a.text += '\n\n' + (kiMoeglich() ? t('r_need_login_short') : t('r_need_login'));
  delete a.u; antworte(a);
  if (a.tat && quelle !== 'chat') { A.scene = 'start'; if (a.tat.date) A.tag = a.tat.date; zeigeToast(a.tat.kurz, () => tatUndo(a.tat.id)); }
  else { A.scene = 'chat'; stromStart(a); }
}

// ---------- Echte KI über Supabase: Nachricht + Termine hin, Text + Werkzeug-Aufrufe zurück ----------
// Diese Woche ab Montag und die nächsten 14 Tage. Bei mehr als 150 Terminen fallen zuerst die vergangenen weg.
function kiEvents() {
  const h = heuteIso(), K = { pf: 'pflicht', tr: 'sport', ex: 'pruefung', pr: 'privat' };
  const am = d => inst(d).filter(e => !e.off).map(e => ({ id: e.iid, title: e.t, date: e.date, start: e.s, end: e.e, category: K[e.k] + (e.wd !== undefined ? ' woechentlich' : '') }));
  const vor = wocheTage(montag(h)).filter(d => d < h).flatMap(am), ab = Array.from({ length: 14 }, (_, i) => plusTage(h, i)).flatMap(am).slice(0, 150);
  return [...vor.slice(Math.max(0, vor.length - (150 - ab.length))), ...ab].slice(-150);
}
function kiPlaene() {
  return D.plans.map(p => { const evs = planTermine(p.id); return evs.length ? { id: p.id, name: p.name, count: evs.length, start: planBeginn(evs), weekly: evs.some(e => e.wd !== undefined) } : null; }).filter(Boolean).slice(0, 20);
}
// Claude versiegelt sein Nachdenken: Was einmal geschickt wurde, darf sich nicht mehr ändern. Gekürzt wird deshalb nur am Anfang
// einer neuen Frage, ab einer ganzen Frage und dann ohne altes Nachdenken und alten Kalenderstand. Der Server nimmt höchstens 24.
const KI_MAX = 12;
const istFrage = m => m.role === 'user' && !(Array.isArray(m.content) && m.content.some(b => b.type === 'tool_result'));
function kiKuerzen(hist) {
  if (hist.length <= KI_MAX) return hist;
  const ab = hist.findIndex((m, i) => istFrage(m) && hist.length - i <= 6); if (ab < 0) return [];
  return hist.slice(ab).map(m => {
    if (!Array.isArray(m.content)) return m;
    if (m.role === 'assistant') { const c = m.content.filter(b => b.type !== 'thinking' && b.type !== 'redacted_thinking'); return { role: m.role, content: c.length ? c : [{ type: 'text', text: '…' }] }; }
    return istFrage(m) && m.content.length > 1 ? { role: m.role, content: m.content.slice(1) } : m;
  });
}
function kiBody() {
  const n = new Date(), h = heuteIso();
  return { messages: A.kiHist, plans: kiPlaene(), today: h, now: hm2(n.getHours() * 60 + n.getMinutes()), weekday: I18N.L.de.days[wd(h)], tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin', lang: lang(), events: kiEvents() };
}
// Werkzeug-Aufrufe des Modells prüfen und ausführen (Runde 9: sofort, mit Rückgängig). Gibt Karten + Ergebnistexte zurück.
function kiWerkzeuge(calls) {
  const karten = [], results = [], DAT = /^\d{4}-\d{2}-\d{2}$/, UHR = /^([01]\d|2[0-3]):[0-5]\d$/, KAT = { pflicht: 'pf', sport: 'tr', privat: 'pr' };
  let frage = null, nachfrage = false, pv = null;
  calls.forEach(c => {
    const inp = c.input || {}; let res = 'ok';
    try {
      if (c.name === 'termin_anlegen') {
        if (typeof inp.titel !== 'string' || !inp.titel.trim() || !DAT.test(inp.datum) || !UHR.test(inp.von) || isNaN(vonIso(inp.datum))) res = 'fehler: ungültige Angaben';
        else {
          let k = KAT[inp.kategorie] || 'pf'; if (k === 'pf' && artRaten(inp.titel) === 'ex') k = 'ex';
          const s = min(inp.von), e = UHR.test(inp.bis) && min(inp.bis) > s ? min(inp.bis) : Math.min(1439, s + (k === 'tr' ? D.profil.dauer || 60 : 60));
          const r = eintragen({ t: inp.titel.trim().slice(0, 40), sub: artName(k), k, s: hm2(s), e: hm2(e), date: inp.datum, wd: wd(inp.datum), load: k === 'tr' ? 2 : undefined, notiz: typeof inp.inhalt === 'string' ? inp.inhalt.slice(0, 200) : '', until: DAT.test(inp.bis_datum || '') ? inp.bis_datum : undefined }, inp.wiederholung === 'woechentlich');
          karten.push(r.tat); res = r.text.replace(/\*\*/g, '');
        }
      } else if (c.name === 'termin_verschieben' || c.name === 'termin_loeschen') {
        const e = typeof inp.id === 'string' ? byIid(inp.id) : null;
        if (!e) res = 'fehler: id unbekannt';
        else {
          const ak = c.name === 'termin_loeschen' ? { art: e.wd !== undefined ? 'aus' : 'weg' } : { art: 'move', date: DAT.test(inp.datum || '') ? inp.datum : null, s: UHR.test(inp.von) ? min(inp.von) : null, delta: null };
          const r = fuehreAus(ak, e); if (r.tat) karten.push(r.tat); res = r.text.replace(/\*\*/g, '');
        }
      } else if (c.name === 'plan_verschieben') {
        const v = pv ? { fehler: 'nur ein Plan je Nachricht' } : planVorschau(inp.plan_id, inp.tage);
        if (v.fehler) { res = 'fehler: ' + v.fehler; nachfrage = !pv; }
        else { pv = v; res = `Vorschau gezeigt: ${v.name}, ${v.n} Termine, Beginn ${v.alt} wird ${v.neu}. Noch nichts geändert, die Person bestätigt in der App.`; }
      } else if (c.name === 'freie_zeit_finden') {
        nachfrage = true;
        const d = DAT.test(inp.datum) ? inp.datum : heuteIso(), dauer = Math.max(15, +inp.dauer_min || 60), ab = UHR.test(inp.ab || '') ? min(inp.ab) : (d === heuteIso() ? jetztMin() : 0);
        const fen = frei(d, dauer).map(([a, b]) => [Math.max(a, ab), b]).filter(([a, b]) => b - a >= dauer);
        res = fen.length ? `freie Fenster am ${d}: ${fen.map(([a, b]) => `${hm2(a)}–${hm2(b)}`).join(', ')}` : `am ${d} kein freies Fenster von ${dauer} Minuten`;
      } else if (c.name === 'rueckfrage') { frage = typeof inp.frage === 'string' ? inp.frage : null; res = 'gestellt'; }
      else res = 'unbekanntes Werkzeug';
    } catch (err) { console.error(err); res = 'fehler'; }
    results.push({ type: 'tool_result', tool_use_id: c.id, content: res });
  });
  return { karten, results, frage, nachfrage, pv };
}
// Eine Frage ohne Antwort fliegt wieder aus dem Verlauf, außer möbius hat dafür schon etwas geändert.
function kiFrageWeg(c) { if (!c.getan) A.kiHist.length = Math.min(A.kiHist.length, c.start); }
function kiStopp() { const c = A.kiAbbruch; if (c && !c.gestoppt) { c.gestoppt = true; kiFrageWeg(c); } }
function kiFrage(text, ersatz) {
  kiStopp();
  const m = antworte({ who: 'mb', text: '', ki: true, tipps: [] }); stromEnde(true); A.strom = { id: m.id, pos: -1, n: 0, live: true };
  A.kiHist = kiKuerzen(A.kiHist);
  const ctrl = { gestoppt: false, getan: false, start: A.kiHist.length }; A.kiAbbruch = ctrl; m.kiAb = ctrl.start;
  A.kiHist.push({ role: 'user', content: text });
  let karten = [], vorschau = null, regel = false, limitHit = false, fertigText = '';
  const meins = () => A.strom && A.strom.id === m.id && !ctrl.gestoppt && D.msgs.includes(m);
  const runde = (n) => window.MoebiusAuth.callFunction('chat', kiBody()).then(r => {
    if (!meins()) return;
    if (r.limit) A.kiLimit = r.limit;
    if (r.stop_reason === 'refusal') { fertigText = r.text || ''; kiFrageWeg(ctrl); return; }
    if (n === 1 && Array.isArray(r.user_content)) A.kiHist[ctrl.start] = { role: 'user', content: r.user_content }; // Frage samt Kalenderstand, ab jetzt unverändert
    if (Array.isArray(r.assistant_content) && r.assistant_content.length) A.kiHist.push({ role: 'assistant', content: r.assistant_content });
    if (r.text) fertigText += (fertigText ? '\n' : '') + r.text;
    const calls = Array.isArray(r.tool_calls) ? r.tool_calls : [];
    if (!calls.length) return;
    const w = kiWerkzeuge(calls); karten.push(...w.karten); if (w.karten.length) ctrl.getan = true;
    if (w.frage) fertigText += (fertigText ? '\n' : '') + w.frage;
    A.kiHist.push({ role: 'user', content: w.results });
    if (karten.length) { D.ktx.iid = karten[karten.length - 1].iid || null; D.ktx.offen = null; }
    if (w.pv) { vorschau = w.pv; D.ktx.iid = null; D.ktx.offen = { art: 'pv', id: w.pv.id }; return; }
    // Nach Werkzeugen darf das Modell einmal nachsetzen (Fenster nennen, Bestätigung in einem Satz).
    if (n < 2 && (w.nachfrage || !r.text)) return runde(n + 1);
  });
  runde(1)
    .catch(err => {
      if (!meins()) return;
      kiFrageWeg(ctrl);
      if (err && err.error === 'answer_too_long') { fertigText = err.message; return; }
      if (err && err.error === 'chat_limit') { limitHit = true; fertigText = err.message || t('r_limit', { max: 30 }); return; }
      if (err && (err.error === 'invite_required' || err.status === 401 || err.status === 403)) { fertigText = err.message || t('r_need_login_short'); return; }
      console.warn('KI nicht erreichbar', err);
      if (karten.length) { fertigText = t('r_ki_changed_only'); return; }
      const e = ersatz(); delete e.u; delete e._frage; delete e._iid; regel = true;
      if (e.plan && !/\bplane\b|trainingswoche|trainingsplan/i.test(text)) { Object.assign(m, { ki: false, text: t('r_ki_down'), tipps: [] }); return; } // lieber ehrlich als ein geratener Trainingsvorschlag
      Object.assign(m, e, { id: m.id, ki: false, text: `${e.text}\n\n${lang() === 'de' ? t('r_ki_down_rules') : t('r_ki_down')}`, tipps: e.tipps || null }); if (e.tat) D.ktx.iid = e.tat.iid || null;
    })
    .finally(() => {
      if (A.kiAbbruch === ctrl) A.kiAbbruch = null;
      if (ctrl.gestoppt && !fertigText && !karten.length) { m.text = t('r_stopped'); m.ki = false; m.tipps = null; }
      else if (m.ki) {
        m.text = (fertigText || (vorschau ? t('r_pv_ask') : karten.length ? '' : t('r_ki_down'))).trim().slice(0, 2400);
        if (karten.length) m.taten = karten; if (vorschau) m.pv = vorschau;
        m.tipps = limitHit || vorschau ? [] : karten.length ? [t('q_undo')] : [t('q_today'), t('q_free')];
      }
      speichern();
      if (A.strom && A.strom.id === m.id) { A.strom = null; if ((regel || m.text) && A.scene === 'chat' && m.text) stromStart(m); }
      A.unten = true; render();
    });
}

// ---------- Freie Lücke per Text oder Sprache füllen: ein Eintrag je Zeile ----------
const DAUER_RE = /(\d{1,3})\s*(?:min\b|minuten)|(\d+)(?:[.,]\d)?\s*(?:stunden?\b|std\b)|anderthalb|eineinhalb|halbe stunde|eine stunde/;
function lueckeEintragen() {
  const l = A.lk; if (!l) return; const zeilen = (l.text || '').split(/\n+/).map(y => y.trim()).filter(Boolean); if (!zeilen.length) return;
  micStop(); const h = heuteIso(); let cursor = l.von; const tats = [], namen = [], offen = [];
  zeilen.slice(0, 8).forEach(line => {
    const x = line.toLowerCase(), dm = datumIn(x), tm = dm ? maske(x, [dm]) : x, zs = zeitenIn(tm).map(z => pmFix(z, x)), tnn = tagNennungen(tm, zs.length ? zs[0].s : null, dm), tmz = maske(tm, zs), hM = tmz.match(/(\d{1,2}(?:[.,]\d)?)\s*h\b/), dmm = tmz.match(DAUER_RE) || hM, dauerZ = dauerIn(tmz) || (hM ? Math.round(parseFloat(hM[1].replace(',', '.')) * 60) : 0);
    const woech = /\bjede[nrs]?\b|wöchentlich|regelmäßig|\bimmer\b/.test(x) || tnn.some(y => y.pl);
    let { t: titel, inhalt } = titelUndInhalt(line, [...zs, ...tnn, ...(dm ? [dm] : []), ...(dmm ? [{ i: dmm.index, l: dmm[0].length }] : [])].filter(y => y && y.i != null));
    if (!titel || titel === 'Termin') { titel = line.replace(/\s+/g, ' ').slice(0, 40); inhalt = ''; }
    const kk = artRaten(titel + ' ' + inhalt), dauer = dauerZ || (kk === 'tr' ? (D.profil.dauer || 60) : 60);
    let date = tnn[0] ? tnn[0].date : l.date, s, e;
    if (zs.length) { s = zs[0].s; e = zs[0].e != null ? zs[0].e : Math.min(1439, s + dauer); if (!tnn[0] && date === h && s <= jetztMin() && l.von == null) date = plusTage(h, 1); }
    else if (l.von != null && date === l.date) { s = cursor; e = Math.min(1439, s + dauer); }
    else { const f = fensterFuer(date, dauer); if (f && (date !== h || f.s > jetztMin())) { s = f.s; e = f.e; } else { const fen = frei(date, dauer).filter(([a, b]) => date !== h || b - Math.max(a, jetztMin() + 15) >= dauer)[0]; if (fen) { s = Math.max(fen[0], date === h ? Math.ceil((jetztMin() + 15) / 15) * 15 : 0); e = s + dauer; } else { offen.push(titel); return; } } }
    const r = eintragen({ t: titel, sub: artName(kk), k: kk, s: hm2(s), e: hm2(e), date, wd: wd(date), load: kk === 'tr' ? 2 : undefined, notiz: inhalt || '' }, woech, 'hand');
    tats.push(r.tat); namen.push(titel); if (date === l.date && e > cursor) cursor = e;
  });
  A.sheet = null; A.lk = null; A.scene = 'start'; speichern();
  if (!tats.length) { zeigeToast(t('kurz_no_window', { names: offen.join(', ') })); render(); return; }
  if (tats.length === 1 && tats[0].date) A.tag = tats[0].date; else A.tag = l.date;
  const rest = offen.length ? t('kurz_without_window', { names: offen.join(', ') }) : '';
  zeigeToast((tats.length === 1 ? tats[0].kurz : t('kurz_entered_n', { n: tats.length, names: namen.join(', ') })) + rest, () => tats.forEach(y => { if (!y.zurueck) { tatZurueck(y.u); y.zurueck = true; } }));
}
