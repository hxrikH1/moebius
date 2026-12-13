/* Root cleanup Service Worker: removes any older root-scoped cache so `/` stays clean
 * while the möbius PWA Service Worker runs exclusively under `/moebius/`. */
self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.delete("moebius-ghpages-v1").then(function () {
      return self.registration.unregister();
    }).then(function () {
      return self.clients.matchAll({ type: "window" });
    }).then(function (clients) {
      clients.forEach(function (client) {
        if ("navigate" in client) client.navigate(client.url);
      });
    })
  );
});
