/* Easy-to-edit 2-tier catalog for möbius (shared across Pricing page, PWA, and FastAPI). */
(function (root) {
  "use strict";

  /**
   * @typedef {Object} Tier
   * @property {'Standard' | 'Pro'} name
   * @property {string} description
   * @property {string[]} features
   * @property {{ month: string, year: string }} priceId
   */

  /** @type {Tier[]} */
  var TIERS = [
    {
      name: "Standard",
      description: "Your schedule on your device: read plans from text or the möbius PDF template, day and week view, rule-based chat, free-time sharing.",
      features: [
        "Read plans from text or the möbius PDF template (EN · DE · IT)",
        "Day and week view with free windows and overlap hints",
        "Rule-based chat: enter, move, cancel, plan your training week",
        "Share free time by link · single-week .ics export"
      ],
      priceId: {
        month: "pri_01m9r4ntj9d1a9jg0zz7t147wr",
        year: "pri_01m9r4ntbdj6t86bzshzvw743e"
      }
    },
    {
      name: "Pro",
      description: "7-day free trial · möbius.ai: chat and plan import by AI (PDF, photo), 8-week .ics export. Free forever with a waitlist invite.",
      features: [
        "7-day free trial included",
        "möbius.ai chat: free questions, longer requests, answers in your language",
        "Plan import by AI: any PDF or photo of a timetable, shift or training plan",
        "8-week .ics export for your calendar app"
      ],
      priceId: {
        month: "pri_01m9r4nsha8zy8y2yqaer2ynnp",
        year: "pri_01m9r4nsb8m6v56bhvpadajsv6"
      }
    }
  ];

  root.MOEBIUS_TIERS = TIERS;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { TIERS: TIERS };
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
