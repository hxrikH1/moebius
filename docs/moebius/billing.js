/* möbius Client-Side Entitlement & Paddle Billing v2 Checkout Integration.
 *
 * Step-by-step setup:
 * 1. Create a Paddle account (https://sandbox-vendors.paddle.com for testing, https://vendors.paddle.com for live).
 * 2. Developer Tools -> Authentication -> Client-side tokens -> Generate token (`test_...` or `live_...`).
 * 3. Catalog -> Products -> Create "möbius Pro" -> Add Price -> Copy Price ID (`pri_...`).
 * 4. Paste `clientToken` and `proPriceId` in `PADDLE_CONFIG` below (and switch `environment` to `"production"` when live).
 */
(function (root) {
  "use strict";

  var PADDLE_CONFIG = {
    environment: "sandbox",   // "sandbox" or "production"
    clientToken: "test_6f5fe2b208786ebca39536996f9", // Paddle Sandbox public client-side token
    proMonthlyPriceId: "pri_01m9qxwd57dsbptvasnt80kbbn",    // e.g. "pri_01..." (EUR 5.00/mo + 7-day free trial)
    proAnnualPriceId: "pri_01m9qxwdnmnxasr3r4n94rjqmq",     // e.g. "pri_01..." (EUR 50.00/yr + 7-day free trial, save EUR 10)
    proPriceId: "pri_01m9qxwd57dsbptvasnt80kbbn"            // fallback single Price ID
  };

  var PRO_FEATURES = ["multi_week_load_chart", "custom_pdf_profiles", "batch_ics_export"];
  var TXN_ID_RE = /^txn_[0-9a-z]{20,34}$/i;

  var _sdkPromise = null;
  var _onCheckoutSuccess = null;

  function resolvePriceId(cycle) {
    if (cycle === "annual" && /^pri_/.test(PADDLE_CONFIG.proAnnualPriceId || "")) {
      return PADDLE_CONFIG.proAnnualPriceId;
    }
    if (cycle === "monthly" && /^pri_/.test(PADDLE_CONFIG.proMonthlyPriceId || "")) {
      return PADDLE_CONFIG.proMonthlyPriceId;
    }
    if (/^pri_/.test(PADDLE_CONFIG.proMonthlyPriceId || "")) return PADDLE_CONFIG.proMonthlyPriceId;
    if (/^pri_/.test(PADDLE_CONFIG.proAnnualPriceId || "")) return PADDLE_CONFIG.proAnnualPriceId;
    if (/^pri_/.test(PADDLE_CONFIG.proPriceId || "")) return PADDLE_CONFIG.proPriceId;
    return "";
  }

  function isConfigured(cycle) {
    var pid = resolvePriceId(cycle);
    return Boolean(
      PADDLE_CONFIG.clientToken &&
      pid &&
      /^(test|live)_/.test(PADDLE_CONFIG.clientToken)
    );
  }

  function hasFeature(tier, featureName) {
    if (PRO_FEATURES.indexOf(featureName) === -1) return true;
    return String(tier || "standard").toLowerCase() === "pro";
  }

  function validateTransactionId(code) {
    return TXN_ID_RE.test(String(code || "").trim());
  }

  function loadPaddleSdk() {
    if (_sdkPromise) return _sdkPromise;
    if (typeof window === "undefined") {
      return Promise.reject(new Error("Paddle Checkout requires a browser environment."));
    }
    if (window.Paddle) return Promise.resolve(window.Paddle);

    _sdkPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      s.async = true;
      s.onload = function () {
        if (!window.Paddle) {
          reject(new Error("Paddle.js loaded without global Paddle object."));
          return;
        }
        try {
          if (PADDLE_CONFIG.environment === "sandbox") {
            window.Paddle.Environment.set("sandbox");
          }
          window.Paddle.Initialize({
            token: PADDLE_CONFIG.clientToken,
            eventCallback: function (ev) {
              if (ev && ev.name === "checkout.completed" && ev.data) {
                var receipt = {
                  tier: "pro",
                  source: "paddle",
                  transaction_id: ev.data.transaction_id || ev.data.id || null,
                  customer_email: (ev.data.customer && ev.data.customer.email) || null,
                  activated_at: new Date().toISOString()
                };
                if (_onCheckoutSuccess) _onCheckoutSuccess(receipt);
              }
            }
          });
          resolve(window.Paddle);
        } catch (err) {
          reject(err);
        }
      };
      s.onerror = function () {
        _sdkPromise = null;
        reject(new Error("Could not reach Paddle Checkout (check your internet connection)."));
      };
      document.head.appendChild(s);
    });
    return _sdkPromise;
  }

  function openCheckout(opts, onComplete) {
    var cycle = (opts && opts.cycle) || "annual";
    var priceId = resolvePriceId(cycle);
    if (!isConfigured(cycle) || !priceId) {
      return Promise.reject(
        new Error("Paddle Checkout is not configured yet. Add clientToken and Pro price IDs in docs/moebius/billing.js.")
      );
    }
    _onCheckoutSuccess = onComplete || null;
    return loadPaddleSdk().then(function (Paddle) {
      var settings = {
        displayMode: "overlay",
        theme: (opts && opts.theme === "dark") ? "dark" : "light",
        locale: (opts && opts.locale) || "en"
      };
      var checkoutParams = {
        items: [{ priceId: priceId, quantity: 1 }],
        settings: settings
      };
      if (opts && opts.email) {
        checkoutParams.customer = { email: opts.email };
      }
      Paddle.Checkout.open(checkoutParams);
    });
  }

  var api = {
    PADDLE_CONFIG: PADDLE_CONFIG,
    PRO_FEATURES: PRO_FEATURES,
    resolvePriceId: resolvePriceId,
    isConfigured: isConfigured,
    hasFeature: hasFeature,
    validateTransactionId: validateTransactionId,
    openCheckout: openCheckout
  };

  root.MoebiusBilling = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
