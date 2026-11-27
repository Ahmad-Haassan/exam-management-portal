/*
 * Secure Exam app-shell service worker.
 *
 * Design rule: this worker NEVER caches API responses, exam pages, or private data.
 * Offline answering is handled by the IndexedDB queue in lib/client/offline.ts.
 * The worker only keeps public static assets available and shows an offline fallback.
 */
const CACHE = "secure-exam-shell-v2";
const SHELL = ["/offline.html", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Authoritative time, answer keys, receipts, user data — never intercept.
  if (url.pathname.startsWith("/api/")) return;

  // Never cache dev chunks on localhost.
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;

  const isStatic =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/manifest.webmanifest";

  if (isStatic) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  // Navigations are network-only; if offline, show a neutral fallback page.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/offline.html")));
  }
});
