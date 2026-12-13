/* Trilingual (EN · DE · IT) localization for https://komplexitaet.online/
 * Syncs with `moebius-lang` in localStorage so /moebius/ opens in the chosen language. */
(function () {
  "use strict";

  var COPY = {
    en: {
      lead: "Projects & local-first web applications.",
      pill: "PWA · EN / DE / IT",
      desc: "100% local athlete weekly training schedule, PDF plan reader, recovery window finder, and rule-based assistant.",
      cta: "Open /moebius →"
    },
    de: {
      lead: "Projekte & lokal laufende Webanwendungen.",
      pill: "PWA · DE / EN / IT",
      desc: "100 % lokaler Wochen- und Trainingsplaner für Sportler: PDF-Planleser, freie Erholungsfenster und regelbasierter Assistent.",
      cta: "/moebius öffnen →"
    },
    it: {
      lead: "Progetti e applicazioni web 100% locali.",
      pill: "PWA · IT / EN / DE",
      desc: "Pianificatore settimanale d'allenamento 100% locale per atleti: lettore piani PDF, finestre di recupero e assistente a regole.",
      cta: "Apri /moebius →"
    }
  };

  function detectInitialLang() {
    try {
      var saved = localStorage.getItem("moebius-lang");
      if (saved && COPY[saved]) return saved;
    } catch (e) { /* ignore */ }
    var nav = ((navigator.language || navigator.userLanguage || "en") + "").toLowerCase();
    if (nav.indexOf("de") === 0) return "de";
    if (nav.indexOf("it") === 0) return "it";
    return "en";
  }

  function applyLang(lang) {
    var code = COPY[lang] ? lang : "en";
    var t = COPY[code];
    document.documentElement.setAttribute("lang", code);
    var leadEl = document.getElementById("home-lead");
    var pillEl = document.getElementById("home-pill");
    var descEl = document.getElementById("home-desc");
    var ctaEl = document.getElementById("home-cta");
    if (leadEl) leadEl.textContent = t.lead;
    if (pillEl) pillEl.textContent = t.pill;
    if (descEl) descEl.textContent = t.desc;
    if (ctaEl) ctaEl.textContent = t.cta;

    var btns = document.querySelectorAll(".lang-btn[data-lang]");
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute("data-lang") === code;
      btns[i].classList.toggle("active", active);
      btns[i].setAttribute("aria-pressed", active ? "true" : "false");
    }

    try {
      localStorage.setItem("moebius-lang", code);
    } catch (e) { /* ignore */ }
  }

  var buttons = document.querySelectorAll(".lang-btn[data-lang]");
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function (ev) {
      applyLang(ev.currentTarget.getAttribute("data-lang"));
    });
  }

  applyLang(detectInitialLang());

  // Proactively unregister any legacy root-scoped Service Worker (keeps /moebius/ untouched)
  if ("serviceWorker" in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (reg) {
        if (reg.scope && !/\/moebius\/?$/.test(reg.scope)) {
          reg.unregister();
        }
      });
    }).catch(function () {});
  }
})();
