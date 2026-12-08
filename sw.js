/* Service worker สำหรับเว็บเก็บข้อมูล (cache-first, ออฟไลน์ได้) */
var CACHE = "smart-paddle-collect-v1";
var FILES = [
  "./",
  "index.html",
  "style.css",
  "app.js",
  "ble.js",
  "stream.js",
  "live_segmenter.js",
  "predict.js",
  "practice.js",
  "recorder.js",
  "uploader.js",
  "tests_mode.js",
  "model.json",
  "coach_rules.json",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png"
];
var NO_CACHE_HOSTS = ["script.google.com", "script.googleusercontent.com"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (NO_CACHE_HOSTS.indexOf(url.hostname) !== -1) return;
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(caches.match("index.html").then(function (hit) { return hit || fetch(req); }));
    return;
  }
  e.respondWith(
    caches.match(req).then(function (hit) { return hit || fetch(req); })
  );
});
