/* möbius Authenticated Account & Self-Service Paddle Customer Portal Screen.
 *
 * Security rule: Never sends a client-supplied `customer_id` when minting a portal session.
 * The server resolves `paddle_customer_id` strictly from the authenticated user session.
 */
(function () {
  "use strict";

  var rootEl = document.getElementById("account-root");
  var alertEl = document.getElementById("account-alert");
  var authMode = "login"; // "login" | "register"

  try {
    var th = localStorage.getItem("moebius-theme") || "light";
    document.documentElement.setAttribute("data-theme", th);
  } catch (e) {}

  if (window.location.pathname.indexOf("/moebius/") !== -1) {
    document.getElementById("home-link").setAttribute("href", "../");
    document.getElementById("pricing-link").setAttribute("href", "../pricing/");
    document.getElementById("app-link").setAttribute("href", "../");
  }

  function showAlert(msg) {
    alertEl.textContent = msg || "";
    alertEl.hidden = !msg;
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) {
      var val = attrs[k];
      if (val === null || val === undefined || val === false) continue;
      if (k === "onclick") node.addEventListener("click", val);
      else if (k === "onsubmit") node.addEventListener("submit", val);
      else if (k === "cls") node.className = val;
      else if (k === "disabled" || k === "hidden" || k === "required") node[k] = Boolean(val);
      else node.setAttribute(k, val === true ? "" : String(val));
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) {
        c.forEach(function (item) {
          if (item) node.appendChild(typeof item === "object" && item.nodeType ? item : document.createTextNode(String(item)));
        });
      } else if (typeof c === "object" && c.nodeType) {
        node.appendChild(c);
      } else {
        node.appendChild(document.createTextNode(String(c)));
      }
    }
    return node;
  }

  function apiPost(url, bodyObj) {
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-moebius": "1"
      },
      body: JSON.stringify(bodyObj || {})
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error((data && data.error) || ("HTTP " + r.status));
        return data;
      });
    });
  }

  function renderAuthCard() {
    rootEl.textContent = "";
    var emailIn = el("input", { type: "email", required: true, placeholder: "athlete@example.com" });
    var pwIn = el("input", { type: "password", required: true, minlength: "8", placeholder: "Minimum 8 characters" });
    var submitBtn = el("button", { type: "submit", cls: "btn-primary" }, authMode === "login" ? "Sign In" : "Create Account");

    var card = el(
      "section",
      { cls: "account-card" },
      el("h1", null, authMode === "login" ? "Sign in to manage billing" : "Create your möbius account"),
      el("p", { cls: "account-sub" }, "Use the same email address as your Paddle subscription to access your Customer Portal, payment methods, and invoices."),
      el(
        "div",
        { cls: "auth-tabs" },
        el(
          "button",
          {
            type: "button",
            cls: "action-pill" + (authMode === "login" ? "" : " secondary"),
            onclick: function () { authMode = "login"; showAlert(""); renderAuthCard(); }
          },
          "Sign In"
        ),
        el(
          "button",
          {
            type: "button",
            cls: "action-pill" + (authMode === "register" ? "" : " secondary"),
            onclick: function () { authMode = "register"; showAlert(""); renderAuthCard(); }
          },
          "Create Account"
        )
      ),
      el(
        "form",
        {
          onsubmit: function (ev) {
            ev.preventDefault();
            showAlert("");
            submitBtn.disabled = true;
            var endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
            apiPost(endpoint, { username: emailIn.value.trim(), password: pwIn.value })
              .then(function () { loadAccount(); })
              .catch(function (err) {
                submitBtn.disabled = false;
                showAlert(err.message);
              });
          }
        },
        el("div", { cls: "field" }, el("label", null, "Email"), emailIn),
        el("div", { cls: "field" }, el("label", null, "Password"), pwIn),
        submitBtn
      )
    );
    rootEl.appendChild(card);
  }

  function openCustomerPortal(btn) {
    showAlert("");
    btn.disabled = true;
    var origText = btn.textContent;
    btn.textContent = "Opening Paddle Customer Portal…";
    // Server resolves customer_id strictly from authenticated session — no client ID sent
    apiPost("/api/billing/portal", {})
      .then(function (data) {
        if (!data || !data.url) throw new Error("No portal URL returned.");
        window.location.assign(data.url);
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = origText;
        showAlert(err.message);
      });
  }

  function renderBillingOverview(info) {
    rootEl.textContent = "";
    var isPro = info.tier === "pro";
    var subs = info.subscriptions || [];

    var subNodes = subs.length
      ? subs.map(function (s) {
          var schedNotice = s.scheduled_change_action
            ? el(
                "div",
                { cls: "msg-banner info" },
                "Scheduled change: " + s.scheduled_change_action +
                (s.scheduled_change_at ? (" on " + s.scheduled_change_at.slice(0, 10)) : "") +
                " — your Pro access remains active until the effective date."
              )
            : null;
          return el(
            "div",
            null,
            schedNotice,
            el(
              "div",
              { cls: "kv-list" },
              el("div", { cls: "kv-row" }, el("span", null, "Status"), el("span", { cls: "status-pill " + s.status }, s.status)),
              el("div", { cls: "kv-row" }, el("span", null, "Subscription ID"), el("code", null, s.subscription_id)),
              el("div", { cls: "kv-row" }, el("span", null, "Price ID"), el("code", null, s.price_id || "—")),
              el("div", { cls: "kv-row" }, el("span", null, "Grants Paid Access"), el("strong", null, s.grants_pro_access ? "Yes" : "No"))
            )
          );
        })
      : [el("p", { cls: "account-sub" }, "No mirrored Paddle subscriptions on this account yet.")];

    var portalBtn = el(
      "button",
      {
        type: "button",
        cls: "btn-primary",
        disabled: !info.has_paddle_customer,
        onclick: function () { openCustomerPortal(portalBtn); }
      },
      "Manage Subscription & Invoices (Paddle Portal) →"
    );

    var card = el(
      "section",
      { cls: "account-card" },
      el(
        "div",
        { style: "display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;" },
        el("h1", null, "Account & Billing"),
        el("span", { cls: "tier-badge" + (isPro ? " is-pro" : "") }, isPro ? "Pro" : "Standard")
      ),
      el("p", { cls: "account-sub" }, "Signed in as " + info.username),
      el(
        "div",
        { cls: "kv-list" },
        el("div", { cls: "kv-row" }, el("span", null, "Current Plan"), el("strong", null, isPro ? "möbius Pro" : "möbius Standard")),
        el("div", { cls: "kv-row" }, el("span", null, "Customer Linked"), el("span", null, info.has_paddle_customer ? "Yes" : "Not yet"))
      ),
      subNodes,
      portalBtn,
      !isPro
        ? el(
            "a",
            {
              href: "/pricing",
              cls: "btn-secondary",
              style: "margin-top:8px; display:inline-flex; justify-content:center; align-items:center; text-decoration:none; width:100%;"
            },
            "View Pro Plans & 7-Day Free Trial →"
          )
        : null,
      el(
        "button",
        {
          type: "button",
          cls: "btn-secondary",
          style: "margin-top:8px;",
          onclick: function () {
            apiPost("/api/auth/logout", {}).then(function () { loadAccount(); });
          }
        },
        "Sign Out"
      )
    );

    rootEl.appendChild(card);
  }

  function loadAccount() {
    showAlert("");
    fetch("/api/account/billing")
      .then(function (r) {
        if (r.status === 401) {
          renderAuthCard();
          return null;
        }
        return r.json().then(function (data) {
          if (!r.ok) throw new Error((data && data.error) || "Could not load billing profile.");
          return data;
        });
      })
      .then(function (data) {
        if (data) renderBillingOverview(data);
      })
      .catch(function (err) {
        showAlert(err.message || "Account server endpoint unavailable on static hosting — deploy Python/FastAPI backend.");
      });
  }

  loadAccount();
})();
