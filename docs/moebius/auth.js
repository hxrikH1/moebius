/* möbius login + server calls. UI-agnostic: the views call these and render the results.
 * Login is e-mail + 6-digit code (signInWithOtp → verifyOtp). No magic link, because a link
 * opens Safari instead of the installed PWA on iPhone. Session persists in localStorage. */
(function (root) {
  "use strict";

  var cfg = root.MOEBIUS_CONFIG || {};
  var client = null;
  var listeners = [];

  function getClient() {
    if (client) return client;
    if (!root.supabase || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      throw new Error("Supabase not configured (vendor/supabase.js + config.js)");
    }
    client = root.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    client.auth.onAuthStateChange(function (_event, session) {
      listeners.forEach(function (fn) { fn(session ? session.user : null, session); });
    });
    return client;
  }

  function isConfigured() {
    return Boolean(root.supabase && cfg.supabaseUrl && cfg.supabaseAnonKey);
  }

  function onChange(fn) { listeners.push(fn); }

  function getSession() {
    return getClient().auth.getSession().then(function (r) { return r.data.session || null; });
  }

  function getUser() {
    return getSession().then(function (s) { return s ? s.user : null; });
  }

  // Step 1: send the 6-digit code. Creates the account on first use.
  function sendCode(email) {
    return getClient().auth.signInWithOtp({
      email: String(email || "").trim(),
      options: { shouldCreateUser: true }
    }).then(function (r) { if (r.error) throw r.error; return true; });
  }

  // Step 2: verify the code typed in the app.
  function verifyCode(email, code) {
    return getClient().auth.verifyOtp({
      email: String(email || "").trim(),
      token: String(code || "").replace(/\s+/g, ""),
      type: "email"
    }).then(function (r) { if (r.error) throw r.error; return r.data.session; });
  }

  function signOut() {
    return getClient().auth.signOut().then(function (r) { if (r.error) throw r.error; });
  }

  // Server-side state set by redeem-invite; user_metadata is not trusted anywhere.
  function hasInvite(user) {
    return Boolean(user && user.app_metadata && user.app_metadata.invite_ok === true);
  }
  function hasPro(user) {
    return Boolean(user && user.app_metadata && user.app_metadata.pro === true);
  }

  // POST to an Edge Function with the user's token. Resolves with parsed JSON; rejects with
  // {status, error, message} where message is already in the user's language.
  function callFunction(name, body) {
    return getSession().then(function (session) {
      if (!session) return Promise.reject({ status: 401, error: "not_logged_in", message: "" });
      return fetch(cfg.functionsBase + "/" + name, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + session.access_token,
          "apikey": cfg.supabaseAnonKey
        },
        body: JSON.stringify(body || {})
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) return Promise.reject({ status: res.status, error: data.error || "server_error", message: data.message || "" });
          return data;
        });
      });
    });
  }

  function redeemInvite(code, lang) {
    return callFunction("redeem-invite", { code: code, lang: lang }).then(function (r) {
      // app_metadata changed server-side; refresh the session so the client sees it.
      return getClient().auth.refreshSession().then(function () { return r; });
    });
  }

  root.MoebiusAuth = {
    isConfigured: isConfigured,
    onChange: onChange,
    getSession: getSession,
    getUser: getUser,
    sendCode: sendCode,
    verifyCode: verifyCode,
    signOut: signOut,
    hasInvite: hasInvite,
    hasPro: hasPro,
    callFunction: callFunction,
    redeemInvite: redeemInvite
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
