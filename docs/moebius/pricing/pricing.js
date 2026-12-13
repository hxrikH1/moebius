/* möbius 2-Tier Localized Pricing Page Controller.
 *
 * - Uses `Paddle.PricePreview()` to fetch localized prices and renders ONLY `formattedTotals`
 *   strings directly as returned by Paddle (zero frontend price math, rounding, or Intl formatting).
 * - Uses `Paddle.Checkout.open()` with `settings.displayMode: 'overlay'` and
 *   `settings.variant: 'one-page'`, redirecting to `/welcome` on completion.
 */
(function () {
  "use strict";

  var BILL = window.MoebiusBilling;
  var DB = window.MoebiusDB;
  var TIERS = window.MOEBIUS_TIERS || [];

  var state = {
    cycle: "year",       // "month" | "year"
    previews: {},        // priceId -> { total, subtotal, tax } (exact formattedTotals strings)
    detectedCountry: null,
    currencyCode: null,
    loading: true,
    configError: null
  };

  var errEl = document.getElementById("pricing-error");
  var localeEl = document.getElementById("locale-indicator");
  var gridEl = document.getElementById("tiers-container");
  var btnMonth = document.getElementById("btn-cycle-month");
  var btnYear = document.getElementById("btn-cycle-year");
  var backLink = document.getElementById("back-to-app-link");

  function applyTheme() {
    var th = "light";
    try { th = localStorage.getItem("moebius-theme") || "light"; } catch (e) {}
    document.documentElement.setAttribute("data-theme", th);
  }

  function adjustNavLinks() {
    var onRootRoute = window.location.pathname.indexOf("/moebius/") === -1;
    if (onRootRoute) {
      if (backLink) backLink.setAttribute("href", "/");
      var acctLink = document.getElementById("account-link");
      if (acctLink) acctLink.setAttribute("href", "/account");
    }
  }

  function showError(msg) {
    if (!errEl) return;
    errEl.textContent = msg;
    errEl.hidden = !msg;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) {
      var val = attrs[k];
      if (val === null || val === undefined || val === false) continue;
      if (k === "onclick") node.addEventListener("click", val);
      else if (k === "cls") node.className = val;
      else if (k === "disabled" || k === "hidden") node[k] = Boolean(val);
      else node.setAttribute(k, val === true ? "" : String(val));
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) {
        child.forEach(function (c) {
          if (c) node.appendChild(typeof c === "object" && c.nodeType ? c : document.createTextNode(String(c)));
        });
      } else if (typeof child === "object" && child.nodeType) {
        node.appendChild(child);
      } else {
        node.appendChild(document.createTextNode(String(child)));
      }
    }
    return node;
  }

  function persistCompletedReceipt(receipt) {
    var dbPromise = DB && typeof DB.init === "function"
      ? DB.init().then(function () {
          return receipt.tier === "pro" ? DB.activatePro(receipt) : DB.downgradeToStandard();
        })
      : Promise.resolve();

    var envCfg = null;
    try { envCfg = BILL.getEnvConfig(); } catch (e) {}
    var apiPromise = (envCfg && envCfg.serverMode)
      ? fetch("/api/billing/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-moebius": "1" },
          body: JSON.stringify(receipt),
          keepalive: true
        }).catch(function () {})
      : Promise.resolve();

    return Promise.all([dbPromise, apiPromise]);
  }

  function handleSubscribe(tier) {
    if (state.configError) return;
    var activePriceId = tier.priceId[state.cycle];
    var curTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    var welcomeUrl = BILL.defaultWelcomeUrl(tier.name);

    showError("");
    BILL.openCheckout(
      {
        tierName: tier.name,
        cycle: state.cycle,
        priceId: activePriceId,
        theme: curTheme,
        locale: "en",
        successUrl: welcomeUrl
      },
      function (receipt) {
        persistCompletedReceipt(receipt);
      }
    ).catch(function (err) {
      showError(err && err.message ? err.message : "Could not open Paddle Checkout.");
    });
  }

  function renderCards() {
    if (!gridEl) return;
    gridEl.textContent = "";

    btnMonth.className = "cycle-btn" + (state.cycle === "month" ? " active" : "");
    btnYear.className = "cycle-btn" + (state.cycle === "year" ? " active" : "");

    TIERS.forEach(function (tier) {
      var isPro = tier.name === "Pro";
      var priceId = tier.priceId[state.cycle];
      var preview = state.previews[priceId] || null;

      // Display ONLY Paddle's formattedTotals strings — zero frontend price math or formatting
      var displayTotal = preview ? preview.total : (state.loading ? "…" : "—");
      var taxLine = preview
        ? ("Subtotal " + preview.subtotal + " · Tax " + preview.tax)
        : "";

      var card = el(
        "section",
        {
          cls: "plan-card" + (isPro ? " is-pro" : ""),
          "data-tier": tier.name.toLowerCase(),
          "data-price-id": priceId
        },
        el(
          "div",
          null,
          el(
            "div",
            { cls: "plan-head" },
            el("h2", { cls: "plan-name" }, "möbius " + tier.name),
            el("span", { cls: "tier-badge" + (isPro ? " is-pro" : "") }, tier.name)
          ),
          el("p", { cls: "plan-desc" }, tier.description),
          el(
            "div",
            { cls: "plan-price-box" },
            el("span", { cls: "plan-price", "data-role": "formatted-total" }, displayTotal),
            el("span", { cls: "plan-period" }, state.cycle === "year" ? "/ year" : "/ month"),
            el("div", { cls: "plan-tax-note" }, taxLine)
          ),
          el(
            "ul",
            { cls: "plan-features" },
            tier.features.map(function (feat) {
              return el("li", null, el("span", { cls: "plan-check" }, "✓"), el("span", null, feat));
            })
          )
        ),
        el(
          "button",
          {
            type: "button",
            cls: isPro ? "btn-primary" : "btn-secondary",
            disabled: Boolean(state.configError) || state.loading,
            "data-subscribe-tier": tier.name.toLowerCase(),
            onclick: function () { handleSubscribe(tier); }
          },
          "Subscribe to " + tier.name
        )
      );

      gridEl.appendChild(card);
    });
  }

  function loadLocalizedPrices() {
    var envCfg;
    try {
      // Fail loudly if PADDLE_ENV or PADDLE_CLIENT_TOKEN is missing or invalid
      envCfg = BILL.getEnvConfig();
    } catch (err) {
      state.configError = err.message;
      state.loading = false;
      showError(err.message);
      if (localeEl) localeEl.textContent = "Configuration error";
      renderCards();
      return;
    }

    var allIds = [];
    TIERS.forEach(function (t) {
      if (t.priceId && t.priceId.month) allIds.push(t.priceId.month);
      if (t.priceId && t.priceId.year) allIds.push(t.priceId.year);
    });

    renderCards();

    BILL.previewPrices(allIds, envCfg.countryCode)
      .then(function (res) {
        var data = (res && res.data) || {};
        var lineItems = (data.details && data.details.lineItems) || [];
        var map = {};
        lineItems.forEach(function (item) {
          if (item && item.price && item.price.id && item.formattedTotals) {
            map[item.price.id] = {
              total: item.formattedTotals.total,
              subtotal: item.formattedTotals.subtotal,
              tax: item.formattedTotals.tax
            };
          }
        });
        state.previews = map;
        state.detectedCountry = (data.address && data.address.countryCode) || envCfg.countryCode || null;
        state.currencyCode = data.currencyCode || null;
        state.loading = false;

        if (localeEl) {
          var parts = ["Localized prices"];
          if (state.detectedCountry) parts.push("for " + state.detectedCountry);
          if (state.currencyCode) parts.push("(" + state.currencyCode + ")");
          if (envCfg.environment === "sandbox") parts.push("· Sandbox Mode");
          localeEl.textContent = parts.join(" ");
        }
        renderCards();
      })
      .catch(function (err) {
        state.loading = false;
        showError(err && err.message ? err.message : "Failed to load localized prices from Paddle.");
        if (localeEl) localeEl.textContent = "Could not load price preview";
        renderCards();
      });
  }

  btnMonth.addEventListener("click", function () {
    state.cycle = "month";
    renderCards();
  });
  btnYear.addEventListener("click", function () {
    state.cycle = "year";
    renderCards();
  });

  applyTheme();
  adjustNavLinks();
  loadLocalizedPrices();
})();
