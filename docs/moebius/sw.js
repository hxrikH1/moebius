/* möbius GitHub Pages Service Worker — Full offline PWA caching (including local pdf.js). */
var CACHE_NAME = "moebius-pwa-v13";
var SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./paddle-env.js",
  "./tiers.js",
  "./db.js",
  "./engine.js",
  "./pdf-parser.js",
  "./billing.js",
  "./config.js",
  "./vendor/supabase.js",
  "./auth.js",
  "./ai-import.js",
  "./i18n.js",
  "./core.js",
  "./views.js",
  "./chat.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./vendor/pdf.min.mjs",
  "./vendor/pdf.worker.mjs",
  "./templates/weekly_plan_template_en.pdf",
  "./templates/weekly_plan_template_it.pdf",
  "./templates/weekly_plan_template_de.pdf"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        SHELL_ASSETS.map(function (url) {
          return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  var url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (cached) {
        return cached || (req.mode === "navigate" ? caches.match("./index.html") : null) || new Response("Offline", { status: 503 });
      });
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clients) {
      for (var i = 0; i < clients.length; i++) {
        if ("focus" in clients[i]) return clients[i].focus();
      }
      return self.clients.openWindow("./");
    })
  );
});
