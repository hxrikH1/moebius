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
      description: "100% local weekly PDF schedule parser, daily merged blocks, recovery windows & chat.",
      features: [
        "Weekly PDF schedule parser (EN · DE · IT)",
        "Daily training blocks & free recovery windows",
        "Rule-based trilingual schedule chat & to-dos",
        "Single-week load bar & single-week .ics export"
      ],
      priceId: {
        month: "pri_01m9r4ntj9d1a9jg0zz7t147wr",
        year: "pri_01m9r4ntbdj6t86bzshzvw743e"
      }
    },
    {
      name: "Pro",
      description: "7-day free trial · Multi-week load trends, custom club PDF profiles & batch .ics alerts.",
      features: [
        "7-day free trial included",
        "6-Week Training-Load Trend Chart (Club + Personal hours)",
        "Custom Club PDF Template Profiles (keyword rules & auto-mute)",
        "Batch Multi-Week .ics Export with category filters & VALARM alerts"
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
