/* möbius Paddle Billing v2 Client Wrapper (@paddle/paddle-js compatible).
 *
 * Security & configuration rules:
 * - Never hard-codes environment or client-side token, and never silently defaults environment.
 * - Reads `environment` ("sandbox" | "production") and `clientToken` ("test_..." | "live_...")
 *   strictly from `window.__MOEBIUS_PADDLE_ENV__` (injected from `.env` by FastAPI or `--sync-env`),
 *   failing loudly if unset or mismatched.
 * - Server-side API keys (`pdl_*`) are strictly rejected if ever misconfigured.
 */
(function (root) {
  "use strict";

  var PRO_FEATURES = ["multi_week_load_chart", "custom_pdf_profiles", "batch_ics_export"];
  var TXN_ID_RE = /^txn_[0-9a-z]{20,34}$/i;
  var ISO_COUNTRY_RE = /^[A-Z]{2}$/;
  var INVALID_COUNTRY_SENTINELS = { XX: 1, ZZ: 1, T1: 1, AA: 1, OTHERS: 1, UNKNOWN: 1 };

  var _sdkPromise = null;
  var _initializedKey = null;
  var _checkoutListeners = [];

  function getTiers() {
    if (root.MOEBIUS_TIERS && Array.isArray(root.MOEBIUS_TIERS)) {
      return root.MOEBIUS_TIERS;
    }
    return [];
  }

  function getEnvConfig() {
    var cfg = root.__MOEBIUS_PADDLE_ENV__;
    if (!cfg || typeof cfg !== "object") {
      throw new Error(
        "Paddle environment config is missing. Set PADDLE_ENV and PADDLE_CLIENT_TOKEN in .env."
      );
    }
    var env = String(cfg.environment || "").trim().toLowerCase();
    var token = String(cfg.clientToken || "").trim();

    if (!env) {
      throw new Error("PADDLE_ENV is unset. Explicitly set PADDLE_ENV to 'sandbox' or 'production'.");
    }
    if (env !== "sandbox" && env !== "production") {
      throw new Error("Invalid PADDLE_ENV='" + env + "'. Must be 'sandbox' or 'production'.");
    }
    if (!token) {
      throw new Error("PADDLE_CLIENT_TOKEN is unset. Set your public client-side token in .env.");
    }
    if (token.indexOf("pdl_") === 0) {
      throw new Error("Security error: server-side API key (pdl_*) must never be used in client code.");
    }
    if (env === "sandbox" && token.indexOf("test_") !== 0) {
      throw new Error("PADDLE_ENV is 'sandbox', so PADDLE_CLIENT_TOKEN must start with 'test_'.");
    }
    if (env === "production" && token.indexOf("live_") !== 0) {
      throw new Error("PADDLE_ENV is 'production', so PADDLE_CLIENT_TOKEN must start with 'live_'.");
    }

    var rawCountry = cfg.countryCode ? String(cfg.countryCode).trim().toUpperCase() : "";
    var validCountry = (
      rawCountry &&
      !INVALID_COUNTRY_SENTINELS[rawCountry] &&
      ISO_COUNTRY_RE.test(rawCountry)
    ) ? rawCountry : null;

    var rawCustomerId = cfg.paddleCustomerId ? String(cfg.paddleCustomerId).trim() : "";
    // Paddle Retain requires a `ctm_...` Paddle Customer ID — never an internal user ID or email
    var validPaddleCustomerId = /^ctm_[0-9a-z]+$/i.test(rawCustomerId) ? rawCustomerId : null;

    return {
      environment: env,
      clientToken: token,
      countryCode: validCountry,
      customerEmail: cfg.customerEmail ? String(cfg.customerEmail).trim() : null,
      paddleCustomerId: validPaddleCustomerId,
      userId: cfg.userId ? Number(cfg.userId) : null,
      serverMode: Boolean(cfg.serverMode)
    };
  }

  function isConfigured() {
    try {
      getEnvConfig();
      return true;
    } catch (e) {
      return false;
    }
  }

  function resolvePriceId(cycle, tierName) {
    var targetTier = String(tierName || "Pro").toLowerCase();
    var key = (cycle === "year" || cycle === "annual") ? "year" : "month";
    var tiers = getTiers();
    for (var i = 0; i < tiers.length; i++) {
      if (String(tiers[i].name || "").toLowerCase() === targetTier && tiers[i].priceId) {
        return tiers[i].priceId[key] || "";
      }
    }
    return "";
  }

  function hasFeature(tier, featureName) {
    if (PRO_FEATURES.indexOf(featureName) === -1) return true;
    return String(tier || "standard").toLowerCase() === "pro";
  }

  function validateTransactionId(code) {
    return TXN_ID_RE.test(String(code || "").trim());
  }

  function onCheckoutCompleted(fn) {
    if (typeof fn === "function") _checkoutListeners.push(fn);
  }

  function initializePaddle() {
    var cfg;
    try {
      cfg = getEnvConfig();
    } catch (err) {
      return Promise.reject(err);
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
      return Promise.reject(new Error("Paddle.js requires a browser environment."));
    }

    var initSignature = cfg.environment + ":" + cfg.clientToken;
    if (_sdkPromise && _initializedKey === initSignature) {
      return _sdkPromise;
    }

    _initializedKey = initSignature;
    _sdkPromise = new Promise(function (resolve, reject) {
      var finishInit = function () {
        if (!window.Paddle) {
          reject(new Error("Paddle.js loaded without global Paddle object."));
          return;
        }
        try {
          // Live production is Paddle.js default; only set environment explicitly when testing in sandbox
          if (cfg.environment === "sandbox") {
            window.Paddle.Environment.set("sandbox");
          }
          window.Paddle.Initialize({
            token: cfg.clientToken,
            pwCustomer: cfg.paddleCustomerId ? { id: cfg.paddleCustomerId } : {},
            eventCallback: function (ev) {
              if (ev && ev.name === "checkout.completed" && ev.data) {
                var items = (ev.data.items || []);
                var firstPriceId = items[0] && (items[0].price_id || (items[0].price && items[0].price.id));
                var proMonthly = resolvePriceId("month", "Pro");
                var proAnnual = resolvePriceId("year", "Pro");
                var isProPurchase = !firstPriceId || firstPriceId === proMonthly || firstPriceId === proAnnual;
                var receipt = {
                  tier: isProPurchase ? "pro" : "standard",
                  source: "paddle",
                  price_id: firstPriceId || null,
                  transaction_id: ev.data.transaction_id || ev.data.id || null,
                  customer_email: (ev.data.customer && ev.data.customer.email) || cfg.customerEmail || null,
                  activated_at: new Date().toISOString()
                };
                try {
                  localStorage.setItem("moebius_last_checkout", JSON.stringify(receipt));
                } catch (e) { /* ignore storage restrictions */ }
                _checkoutListeners.slice().forEach(function (cb) {
                  try { cb(receipt, ev); } catch (e) { /* ignore listener errors */ }
                });
              }
            }
          });
          resolve(window.Paddle);
        } catch (err) {
          _sdkPromise = null;
          reject(err);
        }
      };

      if (window.Paddle) {
        finishInit();
        return;
      }

      var s = document.createElement("script");
      s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      s.async = true;
      s.onload = finishInit;
      s.onerror = function () {
        _sdkPromise = null;
        reject(new Error("Could not reach Paddle.js CDN (check internet connection)."));
      };
      document.head.appendChild(s);
    });

    return _sdkPromise;
  }

  function previewPrices(priceIds, explicitCountryCode) {
    return initializePaddle().then(function (Paddle) {
      var cfg = getEnvConfig();
      var req = {
        items: priceIds.map(function (pid) {
          return { priceId: pid, quantity: 1 };
        })
      };
      var cc = explicitCountryCode !== undefined ? explicitCountryCode : cfg.countryCode;
      if (cc && typeof cc === "string") {
        var upper = cc.trim().toUpperCase();
        if (!INVALID_COUNTRY_SENTINELS[upper] && ISO_COUNTRY_RE.test(upper)) {
          req.address = { countryCode: upper };
        }
      }
      return Paddle.PricePreview(req);
    });
  }

  function defaultWelcomeUrl(tierName) {
    if (typeof window === "undefined") return "/welcome";
    var planParam = encodeURIComponent(String(tierName || "pro").toLowerCase());
    var inSubpage = window.location.pathname.indexOf("/moebius/") !== -1;
    var path = inSubpage ? "/moebius/welcome/" : "/welcome";
    return window.location.origin + path + "?plan=" + planParam;
  }

  function openCheckout(opts, onComplete) {
    var options = opts || {};
    var tierName = options.tierName || "Pro";
    var priceId = options.priceId || resolvePriceId(options.cycle || "year", tierName);
    if (!priceId) {
      return Promise.reject(new Error("No Paddle Price ID configured for " + tierName + "."));
    }

    if (typeof onComplete === "function") {
      var onceWrapper = function (receipt, ev) {
        var idx = _checkoutListeners.indexOf(onceWrapper);
        if (idx !== -1) _checkoutListeners.splice(idx, 1);
        onComplete(receipt, ev);
      };
      _checkoutListeners.push(onceWrapper);
    }

    return initializePaddle().then(function (Paddle) {
      var cfg = getEnvConfig();
      var email = options.email || cfg.customerEmail || null;
      var checkoutParams = {
        items: [{ priceId: priceId, quantity: 1 }],
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          theme: options.theme === "dark" ? "dark" : "light",
          locale: options.locale || "en",
          successUrl: options.successUrl || defaultWelcomeUrl(tierName)
        }
      };
      if (email) {
        checkoutParams.customer = { email: email };
      }
      if (cfg.userId) {
        checkoutParams.customData = { moebius_user_id: String(cfg.userId) };
      }
      Paddle.Checkout.open(checkoutParams);
    });
  }

  var api = {
    PRO_FEATURES: PRO_FEATURES,
    getTiers: getTiers,
    getEnvConfig: getEnvConfig,
    isConfigured: isConfigured,
    resolvePriceId: resolvePriceId,
    hasFeature: hasFeature,
    validateTransactionId: validateTransactionId,
    onCheckoutCompleted: onCheckoutCompleted,
    initializePaddle: initializePaddle,
    previewPrices: previewPrices,
    defaultWelcomeUrl: defaultWelcomeUrl,
    openCheckout: openCheckout
  };

  root.MoebiusBilling = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
