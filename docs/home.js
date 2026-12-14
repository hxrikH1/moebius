/* komplexitaet.online start page (waitlist): trilingual texts (DE · EN · IT), demo video, feature story, waitlist form. Loaded with defer. */
const I18N = {
de: {
 "nav.features":"Funktionen","nav.benefits":"Vorteile","nav.plan":"Launch","nav.faq":"Fragen","nav.wait":"Auf die Warteliste",
 "hero.badge":"Launch Ende Dezember 2026",
 "hero.h1":"Alltag und Training.<br><span>möbius koordiniert beides.</span>",
 "hero.lead":"möbius legt Stundenplan, Schicht und Training auf eine Zeitleiste und passt dein Training an, wenn sich die Woche ändert.",
 "hero.cta1":"Auf die Warteliste",
 "hero.note":"<b>Pro kostenlos, für immer</b> für alle auf der Warteliste. Kein Spam, nur die Einladung zum Start.",
 "hero.m1":"Web-App, kein App Store","hero.m2":"iPhone, Android, PC",
 "demo.pause":"Pause","demo.play":"Abspielen","demo.restart":"Von vorn",
 "trio":[["Pro kostenlos, für immer","Für alle, die sich vor dem Start eintragen"],["KI-Funktionen zuerst","Chat, Plan-Import und Live-Erinnerungen"],["Du bestimmst mit","Dein Feedback fließt direkt in die App"]],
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
 "plan.eyebrow":"So geht's weiter","plan.h2":"Launch Ende Dezember. Du bist zuerst dran.",
 "road":[["Jetzt","Warteliste offen","Eintragen dauert zehn Sekunden. Wer dabei ist, bekommt Pro kostenlos und behält es."],["Ende Dezember","Launch für die Warteliste","Du bekommst deine Einladung per Mail und legst mit Kalender, Plan-Import und Erinnerungen los."],["Danach","Schritt für Schritt mehr","KI-Chat, Schnittstellen wie WebUntis und gemeinsames Training kommen nacheinander dazu. Du testest sie zuerst."]],
 "pro.big":"Pro kostenlos.<br><span>Für immer.</span>",
 "pro.p":"Wer sich jetzt einträgt, bekommt zum Start den vollen Pro-Zugang und behält ihn. Später kostet Pro im Abo.",
 "pro.list":["Unbegrenzt Pläne und Schnittstellen","KI-Chat ohne Limit","Training passt sich automatisch an","Live-Erinnerungen per Push","Gemeinsame Zeiten mit Freunden","Export in Apple, Google, Outlook"],
 "wait.eyebrow":"Warteliste","wait.h2":"Trag dich ein.","wait.lead":"Du bekommst eine Mail, sobald möbius startet. Mehr nicht.",
 "wait.contact":"Fragen oder Ideen? Schreib uns direkt: <a href=\"mailto:contact@rehform.pro\">contact@rehform.pro</a>",
 "form.name":"Name (optional)","form.email":"E-Mail","form.emailPh":"deine@mail.de","form.sit":"Dein Alltag","form.sport":"Dein Sport (optional)","form.sportPh":"Laufen, Fußball, Kraft …","form.msg":"Was soll möbius unbedingt können? (optional)",
 "form.sits":["Bitte wählen","Schule oder Ausbildung","Studium","Schichtarbeit","Job","Etwas anderes"],
 "form.consent":"Ich möchte per E-Mail zum Start von möbius informiert werden. Abmelden jederzeit. <a href=\"https://komplexitaet.online/privacy/\">Datenschutz</a>",
 "form.submit":"Auf die Warteliste","form.note":"<b>Pro kostenlos, für immer.</b>",
 "form.ok":"Danke! Du stehst auf der Liste. Wir melden uns zum Start.","form.mail":"Dein Mail-Programm öffnet sich mit der Anmeldung. Einfach abschicken. Falls nichts passiert: Mail an contact@rehform.pro mit Betreff „Warteliste“.","form.err":"Bitte gib eine gültige E-Mail-Adresse an und setz das Häkchen.",
 "faq.eyebrow":"Fragen","faq.h2":"Kurz beantwortet.",
 "faq":[["Wann geht es los?","Ende Dezember 2026. Wer auf der Warteliste steht, bekommt die Einladung per Mail, bevor die App öffentlich ist."],["Was kostet möbius?","Der Kalender mit Pflicht und Training bleibt kostenlos. Pro kommt später als Abo. Wer sich jetzt einträgt, bekommt Pro kostenlos und behält es."],["Welche Pläne kann möbius lesen?","Wochenpläne mit Tagen und Uhrzeiten: Stunden-, Vertretungs-, Schicht- und Trainingspläne. Als PDF, Foto, Screenshot oder über eine Verbindung wie WebUntis."],["Wo liegen meine Daten?","Auf deinem Gerät. Für Chat und Einlesen werden nur die nötigen Inhalte verarbeitet, nichts wird weitergegeben. Für die Warteliste speichern wir nur deine E-Mail-Adresse und deine Angaben aus dem Formular."],["Brauche ich eine App aus dem Store?","Nein. möbius ist eine Web-App für iPhone, Android und PC und lässt sich wie eine App auf den Startbildschirm legen."]],
 "cta.h2":"Volle Woche? Trainier trotzdem.","cta.p":"Jetzt eintragen, Ende Dezember loslegen. Mit Pro, kostenlos.","cta.btn":"Auf die Warteliste",
 "foot.claim":"Training, das sich deinem Leben anpasst.","foot.terms":"AGB","foot.privacy":"Datenschutz","foot.refund":"Rückerstattung",
 "mail.subject":"Warteliste möbius","mail.body":"Hallo,\n\nbitte setzt mich auf die Warteliste für möbius.\n"
},
en: {
 "nav.features":"Features","nav.benefits":"Benefits","nav.plan":"Launch","nav.faq":"Questions","nav.wait":"Join the waitlist",
 "hero.badge":"Launching end of December 2026",
 "hero.h1":"Everyday life and training.<br><span>möbius coordinates both.</span>",
 "hero.lead":"möbius puts timetable, shifts and training on one timeline and adapts your training when the week changes.",
 "hero.cta1":"Join the waitlist",
 "hero.note":"<b>Pro free, forever</b> for everyone on the waitlist. No spam, just your invitation at launch.",
 "hero.m1":"Web app, no app store","hero.m2":"iPhone, Android, desktop",
 "demo.pause":"Pause","demo.play":"Play","demo.restart":"Restart",
 "trio":[["Pro free, forever","For everyone who signs up before launch"],["AI features first","Chat, plan import and live alerts"],["You have a say","Your feedback goes straight into the app"]],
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
 "plan.eyebrow":"What's next","plan.h2":"Launching end of December. You go first.",
 "road":[["Now","Waitlist open","Signing up takes ten seconds. Everyone on it gets Pro for free and keeps it."],["End of December","Launch for the waitlist","You get your invitation by email and start with calendar, plan import and reminders."],["After that","More, step by step","AI chat, integrations like WebUntis and training together follow one after another. You test them first."]],
 "pro.big":"Pro for free.<br><span>Forever.</span>",
 "pro.p":"Sign up now and you get full Pro access at launch and keep it. Later, Pro will be a subscription.",
 "pro.list":["Unlimited plans and integrations","AI chat without limits","Training adapts automatically","Live alerts via push","Shared time with friends","Export to Apple, Google, Outlook"],
 "wait.eyebrow":"Waitlist","wait.h2":"Sign up.","wait.lead":"You get one email when möbius launches. That's it.",
 "wait.contact":"Questions or ideas? Write to us directly: <a href=\"mailto:contact@rehform.pro\">contact@rehform.pro</a>",
 "form.name":"Name (optional)","form.email":"Email","form.emailPh":"you@mail.com","form.sit":"Your everyday life","form.sport":"Your sport (optional)","form.sportPh":"Running, football, strength …","form.msg":"What must möbius be able to do? (optional)",
 "form.sits":["Please choose","School or apprenticeship","University","Shift work","Job","Something else"],
 "form.consent":"I want to be informed by email when möbius launches. Unsubscribe anytime. <a href=\"https://komplexitaet.online/privacy/\">Privacy</a>",
 "form.submit":"Join the waitlist","form.note":"<b>Pro free, forever.</b>",
 "form.ok":"Thanks! You're on the list. We'll be in touch at launch.","form.mail":"Your mail app opens with the sign-up. Just send it. If nothing happens: email contact@rehform.pro with the subject “Waitlist”.","form.err":"Please enter a valid email address and tick the box.",
 "faq.eyebrow":"Questions","faq.h2":"Short answers.",
 "faq":[["When does it start?","End of December 2026. Everyone on the waitlist gets the invitation by email before the app is public."],["What does möbius cost?","The calendar with duties and training stays free. Pro will come later as a subscription. Sign up now and you get Pro for free and keep it."],["Which plans can möbius read?","Weekly plans with days and times: timetables, substitution, shift and training plans. As PDF, photo, screenshot or via a connection like WebUntis."],["Where is my data?","On your device. For chat and import only the necessary content is processed, nothing is passed on. For the waitlist we store only your email address and what you enter in the form."],["Do I need an app from the store?","No. möbius is a web app for iPhone, Android and desktop and can be added to your home screen like an app."]],
 "cta.h2":"Packed week? Train anyway.","cta.p":"Sign up now, start end of December. With Pro, for free.","cta.btn":"Join the waitlist",
 "foot.claim":"Training that fits your life.","foot.terms":"Terms","foot.privacy":"Privacy","foot.refund":"Refunds",
 "mail.subject":"möbius waitlist","mail.body":"Hello,\n\nplease add me to the möbius waitlist.\n"
},
it: {
 "nav.features":"Funzioni","nav.benefits":"Vantaggi","nav.plan":"Lancio","nav.faq":"Domande","nav.wait":"In lista d’attesa",
 "hero.badge":"Lancio a fine dicembre 2026",
 "hero.h1":"Vita quotidiana e allenamento.<br><span>möbius coordina entrambi.</span>",
 "hero.lead":"möbius mette orario, turni e allenamento su una sola linea del tempo e adatta l’allenamento quando la settimana cambia.",
 "hero.cta1":"In lista d’attesa",
 "hero.note":"<b>Pro gratis, per sempre</b> per chi è in lista d’attesa. Niente spam, solo l’invito al lancio.",
 "hero.m1":"Web app, niente app store","hero.m2":"iPhone, Android, computer",
 "demo.pause":"Pausa","demo.play":"Riproduci","demo.restart":"Dall’inizio",
 "trio":[["Pro gratis, per sempre","Per chi si iscrive prima del lancio"],["Funzioni IA per primi","Chat, importazione piani e avvisi live"],["Decidi anche tu","Il tuo feedback entra direttamente nell’app"]],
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
 "plan.eyebrow":"Cosa succede ora","plan.h2":"Lancio a fine dicembre. Tu sei il primo.",
 "road":[["Adesso","Lista d’attesa aperta","Iscriversi richiede dieci secondi. Chi c’è riceve Pro gratis e lo tiene."],["Fine dicembre","Lancio per la lista d’attesa","Ricevi l’invito via mail e parti con calendario, importazione piani e promemoria."],["Poi","Di più, passo dopo passo","Chat IA, collegamenti come WebUntis e allenamento insieme arrivano uno dopo l’altro. Tu li provi per primo."]],
 "pro.big":"Pro gratis.<br><span>Per sempre.</span>",
 "pro.p":"Chi si iscrive ora riceve al lancio l’accesso Pro completo e lo tiene. In seguito Pro sarà in abbonamento.",
 "pro.list":["Piani e collegamenti illimitati","Chat IA senza limiti","L’allenamento si adatta da solo","Avvisi live via push","Orari in comune con gli amici","Esporta in Apple, Google, Outlook"],
 "wait.eyebrow":"Lista d’attesa","wait.h2":"Iscriviti.","wait.lead":"Ricevi una mail quando möbius parte. Nient’altro.",
 "wait.contact":"Domande o idee? Scrivici direttamente: <a href=\"mailto:contact@rehform.pro\">contact@rehform.pro</a>",
 "form.name":"Nome (facoltativo)","form.email":"E-mail","form.emailPh":"tu@mail.it","form.sit":"La tua giornata","form.sport":"Il tuo sport (facoltativo)","form.sportPh":"Corsa, calcio, forza …","form.msg":"Cosa deve saper fare möbius? (facoltativo)",
 "form.sits":["Scegli","Scuola o apprendistato","Università","Turni","Lavoro","Altro"],
 "form.consent":"Voglio essere informato via e-mail al lancio di möbius. Disiscrizione in qualsiasi momento. <a href=\"https://komplexitaet.online/privacy/\">Privacy</a>",
 "form.submit":"In lista d’attesa","form.note":"<b>Pro gratis, per sempre.</b>",
 "form.ok":"Grazie! Sei in lista. Ci sentiamo al lancio.","form.mail":"Si apre il tuo programma di posta con l’iscrizione. Basta inviare. Se non succede nulla: mail a contact@rehform.pro con oggetto «Lista d’attesa».","form.err":"Inserisci un indirizzo e-mail valido e spunta la casella.",
 "faq.eyebrow":"Domande","faq.h2":"Risposte brevi.",
 "faq":[["Quando si parte?","A fine dicembre 2026. Chi è in lista d’attesa riceve l’invito via mail prima che l’app sia pubblica."],["Quanto costa möbius?","Il calendario con impegni e allenamento resta gratuito. Pro arriverà più avanti in abbonamento. Chi si iscrive ora riceve Pro gratis e lo tiene."],["Quali piani può leggere möbius?","Piani settimanali con giorni e orari: orari, supplenze, turni e piani di allenamento. Come PDF, foto, screenshot o tramite un collegamento come WebUntis."],["Dove stanno i miei dati?","Sul tuo dispositivo. Per chat e importazione vengono elaborati solo i contenuti necessari, nulla viene ceduto. Per la lista d’attesa salviamo solo la tua e-mail e i dati del modulo."],["Serve un’app dallo store?","No. möbius è una web app per iPhone, Android e computer e si aggiunge alla schermata Home come un’app."]],
 "cta.h2":"Settimana piena? Allenati lo stesso.","cta.p":"Iscriviti ora, parti a fine dicembre. Con Pro, gratis.","cta.btn":"In lista d’attesa",
 "foot.claim":"L’allenamento che si adatta alla tua vita.","foot.terms":"Termini","foot.privacy":"Privacy","foot.refund":"Rimborsi",
 "mail.subject":"Lista d’attesa möbius","mail.body":"Ciao,\n\nper favore aggiungetemi alla lista d’attesa di möbius.\n"
}
};

/* Warteliste: Ziel für die Anmeldungen. Leer = Anmeldung geht als E-Mail an contact@rehform.pro.
   Später hier die Adresse eines Formular-Dienstes oder eigenen Endpunkts eintragen (POST, JSON). */
/* Google-Apps-Script-Web-App (Tabelle „möbius Kennzahlen“). Leer = mailto-Fallback, keine Besuchszählung. */
const WAITLIST_ENDPOINT = "https://script.google.com/macros/s/AKfycbxS9irTr4C8tS73CnDguFhnmcJtSAenC3We5UMdVuQgD1YZWYaJU23PPDV6U5Sy4lcJ/exec";
const WAITLIST_MAIL = "contact@rehform.pro";

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let lang = "de";
try { lang = localStorage.getItem("moebius-lang") || (navigator.language||"de").slice(0,2); } catch(e){ lang = (navigator.language||"de").slice(0,2); }
if (!I18N[lang]) lang = "de";
const t = k => { const v = I18N[lang][k]; if (v !== undefined) return v; const d = I18N.de[k]; return d !== undefined ? d : k; };

const ICONS = [
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/></svg>`,
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/></svg>`,
 `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>`
];
const SHOTS = ["timeline","plans","chat","alert","week","together"];
const phoneHTML = (inner, cls="") => `<div class="phone ${cls}"><div class="k k1"></div><div class="k k2"></div><div class="k k3"></div><div class="k k4"></div><div class="inner"></div><div class="scr">${inner}</div><div class="isl"></div><div class="glass"></div></div>`;
let featIdx = 0;

function render(){
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach(el => { const v=t(el.dataset.i18n); if (typeof v==="string") el.textContent=v; });
  document.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML=t(el.dataset.i18nHtml); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder=t(el.dataset.i18nPh); });
  document.querySelectorAll(".lang button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang===lang)));

  $("#trio").innerHTML = t("trio").map((x,i)=>`<div><span class="ico">${ICONS[i]}</span><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span></div>`).join("");

  const F = t("features");
  $("#featTabs").innerHTML = F.map((f,i)=>`<button type="button" class="tab" id="ft${i}" aria-selected="${i===featIdx}" aria-controls="fs${i}">${esc(f.tab)}</button>`).join("");
  $("#featStory").innerHTML = `<div class="story-stick"><div class="story-stage">${phoneHTML(F.map((f,i)=>`<img src="./video/shot_${SHOTS[i]}_${lang}.jpg" alt="" class="${i===featIdx?"on":""}" loading="${i<2?"eager":"lazy"}">`).join(""),"sm")}<div class="story-dots">${F.map((f,i)=>`<i class="${i===featIdx?"on":""}"></i>`).join("")}</div></div></div><div class="story-steps">${F.map((f,i)=>`<article class="story-step${i===featIdx?" on":""}" id="fs${i}" data-i="${i}"><span class="num">0${i+1}</span><div class="step-shot">${phoneHTML(`<img src="./video/shot_${SHOTS[i]}_${lang}.jpg" alt="" loading="lazy">`,"sm")}</div><div><h3>${esc(f.h)}</h3><p>${esc(f.p)}</p><ul>${f.li.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div></article>`).join("")}</div><div class="story-dots m">${F.map((f,i)=>`<i class="${i===featIdx?"on":""}"></i>`).join("")}</div>`;
  const track=$("#featStory .story-steps"); let trackTick=false;
  track.addEventListener("scroll", ()=>{ if (trackTick || !NARROW()) return; trackTick=true; requestAnimationFrame(()=>{ trackTick=false; const mid=track.scrollLeft+track.clientWidth/2; let best=0,bd=Infinity; [...track.children].forEach((el,i)=>{ const d=Math.abs(el.offsetLeft+el.offsetWidth/2-mid); if(d<bd){bd=d;best=i;} }); if (best!==featIdx) setFeat(best,false); }); }, { passive:true });
  $("#featTabs").querySelectorAll(".tab").forEach((b,i)=> b.addEventListener("click", ()=> setFeat(i,true)));
  $("#featStory").querySelectorAll(".story-step").forEach((el,i)=> el.addEventListener("click", ()=>{ if (i!==featIdx && !NARROW()) setFeat(i,true); }));

  $("#benefits").innerHTML = t("benefits").map(b=>`<article class="benefit"><h3>${esc(b[0])}</h3><p>${esc(b[1])}</p></article>`).join("");
  $("#audience").innerHTML = t("audience").map(a=>`<span>${esc(a)}</span>`).join("");
  $("#road").innerHTML = t("road").map((r,i)=>`<div class="${i===0?"now":""}"><span class="when">${esc(r[0])}</span><h3>${esc(r[1])}</h3><p>${esc(r[2])}</p></div>`).join("");
  $("#proList").innerHTML = t("pro.list").map(x=>`<li>${esc(x)}</li>`).join("");
  const sel=$("#wlSit"); const cur=sel.value; sel.innerHTML = t("form.sits").map((x,i)=>`<option value="${i===0?"":esc(x)}">${esc(x)}</option>`).join(""); sel.value=cur;
  $("#faq").innerHTML = t("faq").map(q=>`<details><summary>${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join("");

  const v=$("#demo"), src=$("#demoSrc"); const want=`./video/demo_${lang}.mp4`;
  if (!src.getAttribute("src").endsWith(want)) { const playing=!v.paused; src.setAttribute("src",want); v.poster=`./video/poster_${lang}.jpg`; v.load(); if (playing) v.play().catch(()=>{}); }
  setupReveal(); if (typeof onScroll==="function") onScroll();
}
document.querySelectorAll(".lang button").forEach(b => b.addEventListener("click", () => { lang=b.dataset.lang; try{localStorage.setItem("moebius-lang",lang);}catch(e){} render(); }));

/* Funktionen: aktiver Block folgt dem Scrollen */
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const NARROW = () => matchMedia("(max-width:860px)").matches;
const PARALLAX = matchMedia("(min-width:901px) and (hover:hover)").matches && !REDUCED;
let featLock = 0;
function setFeat(i, scroll){
  featIdx = i;
  $("#featTabs").querySelectorAll(".tab").forEach((b,k)=> b.setAttribute("aria-selected", String(k===i)));
  $("#featStory").querySelectorAll(".story-stage img").forEach((im,k)=> im.classList.toggle("on", k===i));
  document.querySelectorAll(".story-dots i").forEach((d,k)=> d.classList.toggle("on", k % F_LEN===i));
  $("#featStory").querySelectorAll(".story-step").forEach((el,k)=> el.classList.toggle("on", k===i));
  const tabs=$("#featTabs"), tb=tabs.children[i];
  if (tb && tabs.scrollWidth>tabs.clientWidth) tabs.scrollTo({left: tb.offsetLeft - tabs.clientWidth/2 + tb.offsetWidth/2, behavior: REDUCED?"auto":"smooth"});
  if (scroll) {
    featLock = Date.now()+900;
    const el=$("#fs"+i); if (!el) return;
    if (NARROW()) { const tr=el.parentElement; tr.scrollTo({ left: el.offsetLeft - (tr.clientWidth - el.offsetWidth)/2, behavior: REDUCED?"auto":"smooth" }); return; }
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight*0.32, behavior: REDUCED?"auto":"smooth" });
  }
}
const F_LEN = 6;
function featOnScroll(){
  if (NARROW() || Date.now() < featLock) return;
  const steps=[...$("#featStory").querySelectorAll(".story-step")]; if (!steps.length) return;
  const line = window.innerHeight*0.45;
  let best=0, bd=Infinity;
  steps.forEach((el,i)=>{ const r=el.getBoundingClientRect(); const d = r.top<=line && r.bottom>=line ? 0 : Math.min(Math.abs(r.top-line),Math.abs(r.bottom-line)); if (d<bd){bd=d;best=i;} });
  if (best!==featIdx) setFeat(best,false);
}

/* Einblenden beim Scrollen */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin:"0px 0px -8% 0px", threshold:0.08 });
function setupReveal(){
  const groups = [".sec-head", "#trio > div", ".benefit", "#audience", "#road > div", ".pro-box", "#warteliste .form", "#warteliste .contact", "#faq details", ".cta-band", ".story-step", ".story-stage"];
  groups.forEach(sel => document.querySelectorAll(sel).forEach((el,i) => {
    if (el.classList.contains("rv")) return;
    el.classList.add("rv"); el.style.setProperty("--d", (Math.min(i,5)*0.08)+"s");
    io.observe(el);
  }));
  document.querySelectorAll(".pro-box li").forEach((li,i)=> li.style.setProperty("--d", (0.15+i*0.07)+"s"));
  document.querySelectorAll("#trio > div, .benefit, #road > div, .faq details").forEach(el => el.classList.add("lift"));
}

/* Navigation markiert den Abschnitt, Fortschritt oben, Handy im Hero */
const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { document.querySelectorAll(".nav-links a").forEach(a => a.classList.toggle("active", a.getAttribute("href")==="#"+e.target.id)); } }), { rootMargin:"-35% 0px -55% 0px", threshold:0 });
["funktionen","vorteile","plan","warteliste","fragen"].forEach(id => { const el=document.getElementById(id); if (el) spy.observe(el); });
const heroEl=$(".hero"), heroCopy=$(".hero-copy"), demoEl=$(".demo"), stickyCta=$("#stickyCta"), wlSec=$("#warteliste");
let ticking=false;
function onScroll(){
  if (ticking) return; ticking=true;
  requestAnimationFrame(()=>{
    ticking=false;
    const y=window.scrollY, max=document.documentElement.scrollHeight-window.innerHeight;
    $("#progress").style.width = (max>0 ? Math.min(100, y/max*100) : 0) + "%";
    if (PARALLAX) {
      const h=heroEl.offsetHeight;
      if (y < h) { const k=y/h; demoEl.style.transform=`translateY(${y*0.14}px)`; heroCopy.style.transform=`translateY(${y*0.06}px)`; heroCopy.style.opacity=String(Math.max(0, 1-k*1.1)); }
    }
    if (stickyCta) { const past = y > heroEl.offsetHeight - 120; const r=wlSec.getBoundingClientRect(); const inWl = r.top < window.innerHeight*0.8 && r.bottom > 0; stickyCta.classList.toggle("show", past && !inWl); }
    featOnScroll();
    document.querySelectorAll(".rv:not(.in)").forEach(el => { const r=el.getBoundingClientRect(); if (r.top < window.innerHeight*0.95 && r.bottom > 0) el.classList.add("in"); });
  });
}
addEventListener("scroll", onScroll, { passive:true });
addEventListener("resize", onScroll);

/* Herkunft eines Besuchs: ?ref= / ?utm_source= oder die verweisende Seite. Ohne Cookies, ohne IP, ohne Speicherung im Browser. */
const VISIT_SOURCE = (() => {
  const q = new URLSearchParams(location.search);
  const tag = (q.get("ref") || q.get("utm_source") || q.get("src") || "").toLowerCase().replace(/[^a-z0-9_-]/g,"").slice(0,30);
  if (tag) return tag;
  let h = ""; try { h = document.referrer ? new URL(document.referrer).hostname : ""; } catch(e) {}
  if (!h || h === location.hostname) return "direkt";
  for (const [k,v] of [["tiktok","tiktok"],["instagram","instagram"],["facebook","facebook"],["google","google"],["bing","bing"],["duckduckgo","duckduckgo"],["youtube","youtube"],["linkedin","linkedin"],["whatsapp","whatsapp"],["t.co","x"],["twitter","x"]]) if (h.includes(k)) return v;
  return h.replace(/^www\./,"").slice(0,40);
})();
function countVisit(){
  if (!WAITLIST_ENDPOINT || navigator.webdriver || !/komplexitaet\.online$|github\.io$/.test(location.hostname)) return;
  const body = JSON.stringify({ type:"visit", src: VISIT_SOURCE, lang });
  try { if (navigator.sendBeacon && navigator.sendBeacon(WAITLIST_ENDPOINT, new Blob([body], { type:"text/plain;charset=utf-8" }))) return; } catch(e) {}
  fetch(WAITLIST_ENDPOINT, { method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain;charset=utf-8"}, body, keepalive:true }).catch(()=>{});
}

/* Warteliste */
function showStatus(msg, err){ const s=$("#wlStatus"); s.textContent=msg; s.className="status on"+(err?" err":""); s.scrollIntoView({block:"nearest",behavior:"smooth"}); }
async function submitWaitlist(data, forceMail){
  const payload = Object.assign({ type:"signup", lang, src: VISIT_SOURCE, host: location.hostname || "local", at: new Date().toISOString() }, data);
  if (WAITLIST_ENDPOINT && !forceMail) {
    /* text/plain hält die Anfrage „einfach“ (kein CORS-Preflight, den Apps Script nicht beantwortet). */
    const r = await fetch(WAITLIST_ENDPOINT, { method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body: JSON.stringify(payload) });
    if (r.type !== "opaque" && !r.ok) throw new Error("HTTP "+r.status);
    return "ok";
  }
  const lines = [t("mail.body")];
  for (const [k,v] of Object.entries(data)) if (v) lines.push(`${k}: ${v}`);
  location.href = `mailto:${WAITLIST_MAIL}?subject=${encodeURIComponent(t("mail.subject"))}&body=${encodeURIComponent(lines.join("\n"))}`;
  return "mail";
}
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
$("#wlHero").addEventListener("submit", e => { e.preventDefault(); const email=$("#wlHeroEmail").value.trim(); const f=$("#wlForm"); f.email.value=email; location.hash="#warteliste"; f.email.focus(); if (emailOk(email)) f.consent.focus(); });
$("#wlForm").addEventListener("submit", async e => {
  e.preventDefault(); const f=e.currentTarget;
  const data = { name:f.name.value.trim(), email:f.email.value.trim(), situation:f.situation.value, sport:f.sport.value.trim(), message:f.message.value.trim() };
  if (!emailOk(data.email) || !f.consent.checked) { showStatus(t("form.err"), true); return; }
  const btn=f.querySelector("button[type=submit]"); btn.disabled=true;
  try { const how = await submitWaitlist(data); showStatus(how==="ok" ? t("form.ok") : t("form.mail"), false); if (how==="ok") f.reset(); }
  catch(err){ /* Endpunkt nicht erreichbar: Anmeldung per Mail */ showStatus(t("form.mail"), false); try { await submitWaitlist(data, true); } catch(e2){} }
  finally { btn.disabled=false; }
});

const video = $("#demo");
function setPlayUI(playing){ const b=$("#playBtn"); b.setAttribute("aria-pressed",String(playing)); b.querySelector("span").textContent = playing? t("demo.pause") : t("demo.play"); b.querySelector("svg").innerHTML = playing ? '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>'; }
$("#playBtn").addEventListener("click", () => { if (video.paused) { video.play().catch(()=>{}); setPlayUI(true); } else { video.pause(); setPlayUI(false); } });
$("#restartBtn").addEventListener("click", () => { video.currentTime=0; video.play().catch(()=>{}); setPlayUI(true); });
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { video.autoplay = true; video.play().then(()=>setPlayUI(true)).catch(()=>setPlayUI(false)); } else { setPlayUI(false); }

$("#menuBtn").addEventListener("click", () => { const n=$("#navLinks"); const open=n.classList.toggle("open"); $("#menuBtn").setAttribute("aria-expanded", String(open)); });
$("#navLinks").querySelectorAll("a").forEach(a => a.addEventListener("click", () => { $("#navLinks").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded","false"); }));

render();
countVisit();
