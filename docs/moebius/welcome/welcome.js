/* möbius Post-Checkout Welcome & Entitlement Activation Page (`/welcome`). */
(function () {
  "use strict";

  var DB = window.MoebiusDB;
  var envCfg = window.__MOEBIUS_PADDLE_ENV__ || {};

  var params = new URLSearchParams(window.location.search || "");
  var planQuery = (params.get("plan") || "").trim().toLowerCase();
  var ptxn = (params.get("_ptxn") || params.get("txn") || "").trim();

  var saved = null;
  try {
    var raw = localStorage.getItem("moebius_last_checkout");
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}

  var tier = planQuery === "standard"
    ? "standard"
    : (planQuery === "pro" ? "pro" : ((saved && saved.tier) || "pro"));
  var txnId = ptxn || (saved && saved.transaction_id) || null;
  var email = (saved && saved.customer_email) || null;

  try {
    var th = localStorage.getItem("moebius-theme") || "light";
    document.documentElement.setAttribute("data-theme", th);
  } catch (e) {}

  var onRootRoute = window.location.pathname.indexOf("/moebius/") === -1;
  var openBtn = document.getElementById("open-app-btn");
  var billBtn = document.getElementById("manage-billing-btn");
  if (onRootRoute) {
    if (openBtn) openBtn.setAttribute("href", "/");
    if (billBtn) billBtn.setAttribute("href", "/account");
  }

  var badgeEl = document.getElementById("welcome-badge");
  var titleEl = document.getElementById("welcome-title");
  var planEl = document.getElementById("receipt-plan");
  var txnRow = document.getElementById("receipt-txn-row");
  var txnEl = document.getElementById("receipt-txn");
  var emailRow = document.getElementById("receipt-email-row");
  var emailEl = document.getElementById("receipt-email");

  if (tier === "standard") {
    badgeEl.textContent = "Standard";
    badgeEl.className = "tier-badge";
    titleEl.textContent = "Welcome to möbius Standard!";
    planEl.textContent = "möbius Standard";
  } else {
    badgeEl.textContent = "Pro";
    badgeEl.className = "tier-badge is-pro";
    titleEl.textContent = "Welcome to möbius Pro!";
    planEl.textContent = "möbius Pro (7-Day Free Trial)";
  }

  if (txnId) {
    txnEl.textContent = txnId;
    txnRow.hidden = false;
  }
  if (email) {
    emailEl.textContent = email;
    emailRow.hidden = false;
  }

  var receipt = {
    tier: tier,
    source: "paddle",
    transaction_id: txnId,
    customer_email: email,
    activated_at: new Date().toISOString()
  };

  if (DB && typeof DB.init === "function") {
    DB.init().then(function () {
      return tier === "pro" ? DB.activatePro(receipt) : DB.downgradeToStandard();
    });
  }

  if (envCfg && envCfg.serverMode) {
    fetch("/api/billing/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-moebius": "1" },
      body: JSON.stringify(receipt)
    }).catch(function () {});
  }
})();
