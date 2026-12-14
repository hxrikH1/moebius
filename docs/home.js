/* komplexitaet.online start page: trilingual texts (DE · EN · IT), demo video, tabs, pricing toggle. Loaded with defer. */
const I18N = {
de: {
 "nav.how":"So funktioniert's","nav.features":"Funktionen","nav.benefits":"Vorteile","nav.install":"Installieren","nav.pricing":"Preise","nav.open":"App öffnen",
 "hero.h1":"Pflicht und Training.<br><span>Ein Kalender.</span>",
 "hero.lead":"Stundenplan, Schicht oder Verein rein, Trainingsplan dazu. möbius findet die Zeit und passt dein Training an, wenn sich die Woche ändert.",
 "hero.cta1":"Kostenlos starten","hero.cta2":"App installieren","hero.m1":"Web-App, kein App Store","hero.m2":"iPhone, Android, PC",
 "demo.pause":"Pause","demo.play":"Abspielen","demo.restart":"Von vorn",
 "trio":[["Pläne einlesen","PDF, Foto, WebUntis"],["KI-Chat","Trägt ein und verschiebt"],["Live-Erinnerungen","Push, bevor es kracht"]],
 "how.eyebrow":"So funktioniert's","how.h2":"Drei Schritte. Den Rest macht möbius.",
 "steps":[["Pläne reinwerfen","Stundenplan, Schichtplan, Trainingsplan. Als PDF, Foto oder direkt verbunden."],["Änderungen bestätigen","Du siehst, was neu ist und wo es kracht. Ein Tipp, übernommen."],["Trainieren, wenn Zeit ist","Fällt etwas aus, rückt dein Training. möbius sagt dir wohin."]],
 "feat.eyebrow":"Funktionen","feat.h2":"Was dein Kalender nicht kann.",
 "features":[
  {tab:"Eine Zeitleiste",h:"Pflicht und Training zusammen",p:"Feste Termine blau, Training grün, freie Fenster sichtbar.",li:["Uni, Schule, Schicht und Verein in einer Ansicht","Fahrtzeit und Pausen eingerechnet","Tag, Woche, Monat"]},
  {tab:"Pläne & Schnittstellen",h:"Jeden Plan einlesen oder verbinden",p:"PDF, Foto, Screenshot oder direkt aus WebUntis und anderen Schul- und Vereinssystemen.",li:["Vertretungs- und Stundenpläne aktualisieren sich von selbst","Vorschau: neu, verschoben, entfällt, Konflikt","Nichts wird ohne dein Okay übernommen"]},
  {tab:"KI-Chat",h:"Sag es, möbius trägt es ein",p:"„Zahnarzt Mittwoch 15 Uhr.“ Der Termin steht, das Training rückt, du siehst die Änderung.",li:["Tippen oder sprechen","Fragen: „Wann habe ich diese Woche frei?“","Jede Änderung mit einem Tipp rückgängig"]},
  {tab:"Live-Erinnerungen",h:"möbius meldet sich, bevor du es merkst",p:"Vorlesung fällt aus, Schicht dreht sich: Du bekommst den Vorschlag als Push.",li:["Hinweis mit Konsequenz und Lösung","Erinnerung vor jeder Einheit, auch offline","Konflikte, bevor sie passieren"]},
  {tab:"Anpassung",h:"Training mit Verstand",p:"Kein harter Tag nach hart, der lange Lauf dort, wo Zeit ist, Ruhe nach Klausur oder Wettkampf.",li:["Regeln aus deinem Trainingsplan","Verschiebungen bleiben nachvollziehbar","Wochenziel im Blick"]},
  {tab:"Gemeinsam",h:"Gemeinsam trainieren, ohne Account-Zwang",p:"Link schicken. Die andere Person sieht nur freie Zeiten und ihr findet sofort den gemeinsamen Slot.",li:["Kein Account für die andere Person","Nur freie Zeiten, nie Inhalte","Ein Tipp, in beiden Kalendern"]}],
 "ben.eyebrow":"Vorteile","ben.h2":"Weniger planen. Mehr trainieren.",
 "benefits":[["Nichts abtippen","Pläne kommen als Datei, Foto oder Verbindung."],["Keine Änderung verpassen","Neue Planversion? Nur das Neue wird gezeigt."],["Training fällt nicht aus","Es rückt dorthin, wo es sportlich passt."],["Alles bleibt bei dir","Daten auf deinem Gerät. Geteilt wird nur, was du willst."]],
 "audience":["Schule","Studium","Schichtarbeit","Vereinssport","Laufen, Rad, Triathlon","Kraft und Fitness"],
 "inst.eyebrow":"Installieren","inst.h2":"In einer Minute auf dem Startbildschirm.","inst.lead":"möbius ist eine Web-App. Kein App Store, keine Wartezeit, läuft auch offline.","inst.btn":"möbius öffnen",
 "install":[
  {tab:"iPhone",steps:[["In Safari öffnen","komplexitaet.online/moebius eingeben."],["Teilen antippen","Das Viereck mit dem Pfeil, unten in der Mitte."],["„Zum Home-Bildschirm“","Dann oben rechts <kbd>Hinzufügen</kbd>."]]},
  {tab:"Android",steps:[["In Chrome öffnen","komplexitaet.online/moebius eingeben."],["„App installieren“","Chrome zeigt es unten an, sonst über die drei Punkte."],["Benachrichtigungen erlauben","Nur so kommen Erinnerungen an."]]},
  {tab:"Computer",steps:[["In Chrome oder Edge öffnen","komplexitaet.online/moebius eingeben."],["Installieren-Symbol klicken","Rechts in der Adresszeile."],["Fertig","möbius öffnet sich als eigenes Fenster."]]}],
 "price.eyebrow":"Preise","price.h2":"Kostenlos starten. Pro, wenn du mehr willst.",
 "price.month":"Monatlich","price.year":"Jährlich","price.save":"2 Monate gratis","price.forever":"für immer","price.perMonth":"pro Monat",
 "price.std.for":"Pflicht und Training auf einer Zeitleiste.","price.std.cta":"Kostenlos starten",
 "price.std":["Eine Zeitleiste mit freien Fenstern","1 Plan pro Woche einlesen","Änderungs-Vorschau","Erinnerungen und Hinweise","Wochenbilanz"],
 "price.pro.tag":"Beliebt","price.pro.for":"Für Wochen, die sich jede Woche ändern.","price.pro.noteYear":"39,99 € im Jahr","price.pro.noteMonth":"monatlich kündbar","price.pro.cta":"7 Tage kostenlos testen",
 "price.pro":["Alles aus Standard","Unbegrenzt Pläne und Schnittstellen","KI-Chat ohne Limit","Training passt sich automatisch an","Gemeinsame Zeiten mit Freunden","Export in Apple, Google, Outlook"],
 "price.fine":"Preise inkl. MwSt., Abrechnung über Paddle. Jederzeit in der App kündbar.",
 "faq.eyebrow":"Fragen","faq.h2":"Kurz beantwortet.",
 "faq":[["Welche Pläne kann möbius lesen?","Wochenpläne mit Tagen und Uhrzeiten: Stunden-, Vertretungs-, Schicht- und Trainingspläne. Als PDF, Foto, Screenshot oder über eine Verbindung wie WebUntis."],["Wo liegen meine Daten?","Auf deinem Gerät. Für Chat und Einlesen werden nur die nötigen Inhalte verarbeitet, nichts wird weitergegeben."],["Brauche ich ein Konto?","Zum Ausprobieren nicht. Erst für Pro und für mehrere Geräte."],["Kann ich Pro kündigen?","Jederzeit in der App. Danach läuft möbius als Standard weiter, deine Daten bleiben."]],
 "cta.h2":"Volle Woche? Trainier trotzdem.","cta.p":"Plan reinwerfen, Zeit finden, loslegen.","cta.btn":"Kostenlos starten",
 "foot.claim":"Training, das sich deinem Leben anpasst.","foot.terms":"AGB","foot.privacy":"Datenschutz","foot.refund":"Rückerstattung"
},
en: {
 "nav.how":"How it works","nav.features":"Features","nav.benefits":"Benefits","nav.install":"Install","nav.pricing":"Pricing","nav.open":"Open app",
 "hero.h1":"Duties and training.<br><span>One calendar.</span>",
 "hero.lead":"Drop in your timetable, shifts or club schedule, add your training plan. möbius finds the time and adapts your training when the week changes.",
 "hero.cta1":"Start for free","hero.cta2":"Install the app","hero.m1":"Web app, no app store","hero.m2":"iPhone, Android, desktop",
 "demo.pause":"Pause","demo.play":"Play","demo.restart":"Restart",
 "trio":[["Import plans","PDF, photo, WebUntis"],["AI chat","Adds and moves events"],["Live alerts","Push before it clashes"]],
 "how.eyebrow":"How it works","how.h2":"Three steps. möbius does the rest.",
 "steps":[["Drop in your plans","Timetable, shift plan, training plan. As PDF, photo or connected directly."],["Confirm the changes","You see what is new and where it clashes. One tap, added."],["Train when there is time","If something is cancelled, your training moves. möbius tells you where."]],
 "feat.eyebrow":"Features","feat.h2":"What your calendar can't do.",
 "features":[
  {tab:"One timeline",h:"Duties and training together",p:"Fixed events in blue, training in green, free windows visible.",li:["Uni, school, shifts and club in one view","Travel time and breaks included","Day, week, month"]},
  {tab:"Plans & integrations",h:"Import or connect any plan",p:"PDF, photo, screenshot or directly from WebUntis and other school and club systems.",li:["Substitution and timetables update by themselves","Preview: new, moved, cancelled, conflict","Nothing is added without your okay"]},
  {tab:"AI chat",h:"Say it, möbius adds it",p:"“Dentist Wednesday 3 pm.” The event is in, training moves, you see the change.",li:["Type or speak","Ask: “When am I free this week?”","Undo any change with one tap"]},
  {tab:"Live alerts",h:"möbius speaks up before you notice",p:"Lecture cancelled, shift flipped: you get the suggestion as a push notification.",li:["Alert with consequence and solution","Reminder before every session, offline too","Conflicts before they happen"]},
  {tab:"Adaptation",h:"Training with sense",p:"No hard day after hard, the long run where there is time, rest after an exam or a race.",li:["Rules from your training plan","Every move stays explained","Weekly target in view"]},
  {tab:"Together",h:"Train together, no account required",p:"Send a link. The other person sees only free time and you find the shared slot at once.",li:["No account for the other person","Only free time, never content","One tap, in both calendars"]}],
 "ben.eyebrow":"Benefits","ben.h2":"Plan less. Train more.",
 "benefits":[["Type nothing","Plans arrive as file, photo or connection."],["Miss no change","New plan version? Only what's new is shown."],["Training doesn't drop","It moves to where it fits athletically."],["Everything stays with you","Data on your device. Share only what you want."]],
 "audience":["School","University","Shift work","Club sports","Running, cycling, triathlon","Strength and fitness"],
 "inst.eyebrow":"Install","inst.h2":"On your home screen in a minute.","inst.lead":"möbius is a web app. No app store, no waiting, works offline.","inst.btn":"Open möbius",
 "install":[
  {tab:"iPhone",steps:[["Open in Safari","Type komplexitaet.online/moebius."],["Tap Share","The square with the arrow, bottom centre."],["“Add to Home Screen”","Then <kbd>Add</kbd> top right."]]},
  {tab:"Android",steps:[["Open in Chrome","Type komplexitaet.online/moebius."],["“Install app”","Chrome shows it at the bottom, or use the three dots."],["Allow notifications","Only then can reminders reach you."]]},
  {tab:"Desktop",steps:[["Open in Chrome or Edge","Type komplexitaet.online/moebius."],["Click the install icon","On the right of the address bar."],["Done","möbius opens in its own window."]]}],
 "price.eyebrow":"Pricing","price.h2":"Start for free. Go Pro when you want more.",
 "price.month":"Monthly","price.year":"Yearly","price.save":"2 months free","price.forever":"forever","price.perMonth":"per month",
 "price.std.for":"Duties and training on one timeline.","price.std.cta":"Start for free",
 "price.std":["One timeline with free windows","Import 1 plan per week","Change preview","Reminders and alerts","Weekly recap"],
 "price.pro.tag":"Popular","price.pro.for":"For weeks that change every week.","price.pro.noteYear":"€39.99 per year","price.pro.noteMonth":"cancel monthly","price.pro.cta":"Try 7 days free",
 "price.pro":["Everything in Standard","Unlimited plans and integrations","AI chat without limits","Training adapts automatically","Shared time with friends","Export to Apple, Google, Outlook"],
 "price.fine":"Prices include VAT, billed through Paddle. Cancel anytime in the app.",
 "faq.eyebrow":"Questions","faq.h2":"Short answers.",
 "faq":[["Which plans can möbius read?","Weekly plans with days and times: timetables, substitution, shift and training plans. As PDF, photo, screenshot or via a connection like WebUntis."],["Where is my data?","On your device. For chat and import only the necessary content is processed, nothing is passed on."],["Do I need an account?","Not to try it. Only for Pro and for several devices."],["Can I cancel Pro?","Anytime in the app. möbius then continues as Standard, your data stays."]],
 "cta.h2":"Packed week? Train anyway.","cta.p":"Drop in your plan, find the time, go.","cta.btn":"Start for free",
 "foot.claim":"Training that fits your life.","foot.terms":"Terms","foot.privacy":"Privacy","foot.refund":"Refunds"
},
it: {
 "nav.how":"Come funziona","nav.features":"Funzioni","nav.benefits":"Vantaggi","nav.install":"Installare","nav.pricing":"Prezzi","nav.open":"Apri l’app",
 "hero.h1":"Impegni e allenamento.<br><span>Un solo calendario.</span>",
 "hero.lead":"Orario, turni o squadra dentro, piano di allenamento aggiunto. möbius trova il tempo e adatta l’allenamento quando la settimana cambia.",
 "hero.cta1":"Inizia gratis","hero.cta2":"Installa l’app","hero.m1":"Web app, niente app store","hero.m2":"iPhone, Android, computer",
 "demo.pause":"Pausa","demo.play":"Riproduci","demo.restart":"Dall’inizio",
 "trio":[["Importa i piani","PDF, foto, WebUntis"],["Chat IA","Inserisce e sposta"],["Avvisi live","Push prima del conflitto"]],
 "how.eyebrow":"Come funziona","how.h2":"Tre passi. Al resto pensa möbius.",
 "steps":[["Inserisci i piani","Orario, turni, piano di allenamento. Come PDF, foto o collegati direttamente."],["Conferma le modifiche","Vedi cosa è nuovo e dove si scontra. Un tocco, fatto."],["Allenati quando c’è tempo","Se salta qualcosa, l’allenamento si sposta. möbius ti dice dove."]],
 "feat.eyebrow":"Funzioni","feat.h2":"Quello che il tuo calendario non sa fare.",
 "features":[
  {tab:"Una linea del tempo",h:"Impegni e allenamento insieme",p:"Impegni fissi in blu, allenamento in verde, spazi liberi visibili.",li:["Università, scuola, turni e squadra in una vista","Spostamenti e pause inclusi","Giorno, settimana, mese"]},
  {tab:"Piani e collegamenti",h:"Importa o collega qualsiasi piano",p:"PDF, foto, screenshot o direttamente da WebUntis e altri sistemi di scuole e società.",li:["Supplenze e orari si aggiornano da soli","Anteprima: nuovo, spostato, annullato, conflitto","Nulla viene aggiunto senza il tuo ok"]},
  {tab:"Chat IA",h:"Dillo, möbius lo inserisce",p:"«Dentista mercoledì alle 15.» L’impegno c’è, l’allenamento si sposta, tu vedi la modifica.",li:["Scrivi o parla","Chiedi: «Quando sono libero questa settimana?»","Annulla ogni modifica con un tocco"]},
  {tab:"Avvisi live",h:"möbius si fa sentire prima che te ne accorga",p:"Lezione annullata, turno cambiato: ricevi la proposta come notifica push.",li:["Avviso con conseguenza e soluzione","Promemoria prima di ogni seduta, anche offline","Conflitti prima che accadano"]},
  {tab:"Adattamento",h:"Allenamento con criterio",p:"Nessun giorno duro dopo uno duro, il lungo dove c’è tempo, riposo dopo esame o gara.",li:["Regole dal tuo piano di allenamento","Ogni spostamento resta spiegato","Obiettivo settimanale in vista"]},
  {tab:"Insieme",h:"Allenarsi insieme, senza account",p:"Manda un link. L’altra persona vede solo gli orari liberi e trovate subito lo spazio comune.",li:["Nessun account per l’altra persona","Solo orari liberi, mai contenuti","Un tocco, in entrambi i calendari"]}],
 "ben.eyebrow":"Vantaggi","ben.h2":"Meno pianificare. Più allenarsi.",
 "benefits":[["Non scrivi nulla","I piani arrivano come file, foto o collegamento."],["Nessuna modifica persa","Nuova versione del piano? Vedi solo le novità."],["L’allenamento non salta","Si sposta dove ha senso dal punto di vista sportivo."],["Tutto resta con te","Dati sul tuo dispositivo. Condividi solo ciò che vuoi."]],
 "audience":["Scuola","Università","Turni","Sport di squadra","Corsa, bici, triathlon","Forza e fitness"],
 "inst.eyebrow":"Installare","inst.h2":"In un minuto sulla schermata Home.","inst.lead":"möbius è una web app. Niente app store, nessuna attesa, funziona anche offline.","inst.btn":"Apri möbius",
 "install":[
  {tab:"iPhone",steps:[["Apri in Safari","Digita komplexitaet.online/moebius."],["Tocca Condividi","Il quadrato con la freccia, in basso al centro."],["«Aggiungi alla schermata Home»","Poi <kbd>Aggiungi</kbd> in alto a destra."]]},
  {tab:"Android",steps:[["Apri in Chrome","Digita komplexitaet.online/moebius."],["«Installa app»","Chrome lo mostra in basso, oppure dai tre puntini."],["Consenti le notifiche","Solo così arrivano i promemoria."]]},
  {tab:"Computer",steps:[["Apri in Chrome o Edge","Digita komplexitaet.online/moebius."],["Clicca l’icona di installazione","A destra nella barra degli indirizzi."],["Fatto","möbius si apre in una finestra propria."]]}],
 "price.eyebrow":"Prezzi","price.h2":"Inizia gratis. Pro quando vuoi di più.",
 "price.month":"Mensile","price.year":"Annuale","price.save":"2 mesi gratis","price.forever":"per sempre","price.perMonth":"al mese",
 "price.std.for":"Impegni e allenamento su una linea del tempo.","price.std.cta":"Inizia gratis",
 "price.std":["Una linea del tempo con spazi liberi","Importa 1 piano a settimana","Anteprima delle modifiche","Promemoria e avvisi","Bilancio settimanale"],
 "price.pro.tag":"Più scelto","price.pro.for":"Per settimane che cambiano ogni settimana.","price.pro.noteYear":"39,99 € all’anno","price.pro.noteMonth":"disdetta mensile","price.pro.cta":"Prova 7 giorni gratis",
 "price.pro":["Tutto di Standard","Piani e collegamenti illimitati","Chat IA senza limiti","L’allenamento si adatta da solo","Orari in comune con gli amici","Esporta in Apple, Google, Outlook"],
 "price.fine":"Prezzi IVA inclusa, pagamento tramite Paddle. Disdetta in qualsiasi momento nell’app.",
 "faq.eyebrow":"Domande","faq.h2":"Risposte brevi.",
 "faq":[["Quali piani può leggere möbius?","Piani settimanali con giorni e orari: orari, supplenze, turni e piani di allenamento. Come PDF, foto, screenshot o tramite un collegamento come WebUntis."],["Dove stanno i miei dati?","Sul tuo dispositivo. Per chat e importazione vengono elaborati solo i contenuti necessari, nulla viene ceduto."],["Serve un account?","Per provare no. Solo per Pro e per più dispositivi."],["Posso disdire Pro?","In qualsiasi momento nell’app. möbius continua come Standard, i tuoi dati restano."]],
 "cta.h2":"Settimana piena? Allenati lo stesso.","cta.p":"Inserisci il piano, trova il tempo, vai.","cta.btn":"Inizia gratis",
 "foot.claim":"L’allenamento che si adatta alla tua vita.","foot.terms":"Termini","foot.privacy":"Privacy","foot.refund":"Rimborsi"
}
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let lang = "de";
try { lang = localStorage.getItem("moebius-lang") || (navigator.language||"de").slice(0,2); } catch(e){ lang = (navigator.language||"de").slice(0,2); }
if (!I18N[lang]) lang = "de";
const t = k => { const v = I18N[lang][k]; if (v !== undefined) return v; const d = I18N.de[k]; return d !== undefined ? d : k; };

const ICONS = [
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/></svg>`,
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/></svg>`,
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>`
];
/* Standbilder aus der Demo für die Funktions-Reiter */
const SHOTS = ["timeline","plans","chat","alert","week","together"];
const phoneHTML = (inner, cls="") => `<div class="phone ${cls}"><div class="k k1"></div><div class="k k2"></div><div class="k k3"></div><div class="k k4"></div><div class="inner"></div><div class="scr">${inner}</div><div class="isl"></div><div class="glass"></div></div>`;

let featIdx = 0, instIdx = 0, cycle = "year";
const PRICE = { month:{amount:"4,99 €"}, year:{amount:"3,33 €"} };  /* Preise hier anpassen */

function render(){
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => { const v=t(el.dataset.i18n); if (typeof v==="string") el.textContent=v; });
  document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML=t(el.dataset.i18nHtml); });
  document.querySelectorAll(".lang button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang===lang)));

  $("#trio").innerHTML = t("trio").map((x,i)=>`<div><span class="ico">${ICONS[i]}</span><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span></div>`).join("");
  $("#steps").innerHTML = t("steps").map(s=>`<article class="step"><h3>${esc(s[0])}</h3><p>${esc(s[1])}</p></article>`).join("");

  const F = t("features");
  $("#featTabs").innerHTML = F.map((f,i)=>`<button type="button" class="tab" role="tab" id="ft${i}" aria-selected="${i===featIdx}" aria-controls="fp${i}">${esc(f.tab)}</button>`).join("");
  $("#featPanels").innerHTML = F.map((f,i)=>`<div class="panel${i===featIdx?" on":""}" role="tabpanel" id="fp${i}" aria-labelledby="ft${i}">${phoneHTML(`<img src="video/shot_${SHOTS[i]}_${lang}.jpg" alt="" loading="lazy">`,"sm")}<div><h3>${esc(f.h)}</h3><p>${esc(f.p)}</p><ul>${f.li.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></div>`).join("");
  $("#featTabs").querySelectorAll(".tab").forEach((b,i)=> b.addEventListener("click", ()=>{ featIdx=i; render(); }));

  $("#benefits").innerHTML = t("benefits").map(b=>`<article class="benefit"><h3>${esc(b[0])}</h3><p>${esc(b[1])}</p></article>`).join("");
  $("#audience").innerHTML = t("audience").map(a=>`<span>${esc(a)}</span>`).join("");

  const I = t("install");
  $("#instTabs").innerHTML = I.map((x,i)=>`<button type="button" class="tab" role="tab" id="it${i}" aria-selected="${i===instIdx}" aria-controls="ip${i}">${esc(x.tab)}</button>`).join("");
  $("#instPanels").innerHTML = I.map((x,i)=>`<div class="ipanel${i===instIdx?" on":""}" role="tabpanel" id="ip${i}" aria-labelledby="it${i}"><ol>${x.steps.map(s=>`<li><b>${esc(s[0])}</b><span>${s[1]}</span></li>`).join("")}</ol></div>`).join("");
  $("#instTabs").querySelectorAll(".tab").forEach((b,i)=> b.addEventListener("click", ()=>{ instIdx=i; render(); }));

  $("#stdList").innerHTML = t("price.std").map(x=>`<li>${esc(x)}</li>`).join("");
  $("#proList").innerHTML = t("price.pro").map(x=>`<li>${esc(x)}</li>`).join("");
  renderPrice();
  $("#faq").innerHTML = t("faq").map(q=>`<details><summary>${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join("");

  const v=$("#demo"), src=$("#demoSrc"); const want=`video/demo_${lang}.mp4`;
  if (!src.getAttribute("src").endsWith(want)) { const playing=!v.paused; src.setAttribute("src",want); v.poster=`video/poster_${lang}.jpg`; v.load(); if (playing) v.play().catch(()=>{}); }
}
function renderPrice(){
  document.querySelectorAll(".cycle button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cycle===cycle)));
  $("#proPrice").textContent = PRICE[cycle].amount;
  $("#proNote").textContent = cycle==="year" ? t("price.pro.noteYear") : t("price.pro.noteMonth");
}
document.querySelectorAll(".cycle button").forEach(b => b.addEventListener("click", ()=>{ cycle=b.dataset.cycle; renderPrice(); }));
document.querySelectorAll(".lang button").forEach(b => b.addEventListener("click", () => { lang=b.dataset.lang; try{localStorage.setItem("moebius-lang",lang);}catch(e){} render(); }));

const video = $("#demo");
function setPlayUI(playing){ const b=$("#playBtn"); b.setAttribute("aria-pressed",String(playing)); b.querySelector("span").textContent = playing? t("demo.pause") : t("demo.play"); b.querySelector("svg").innerHTML = playing ? '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>'; }
$("#playBtn").addEventListener("click", () => { if (video.paused) { video.play().catch(()=>{}); setPlayUI(true); } else { video.pause(); setPlayUI(false); } });
$("#restartBtn").addEventListener("click", () => { video.currentTime=0; video.play().catch(()=>{}); setPlayUI(true); });
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { video.autoplay = true; video.play().then(()=>setPlayUI(true)).catch(()=>setPlayUI(false)); } else { setPlayUI(false); }

$("#menuBtn").addEventListener("click", () => { const n=$("#navLinks"); const open=n.classList.toggle("open"); $("#menuBtn").setAttribute("aria-expanded", String(open)); });
$("#navLinks").querySelectorAll("a").forEach(a => a.addEventListener("click", () => { $("#navLinks").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded","false"); }));

render();
