// FlowVerse-ERP Clean Pass-Through & Legacy Cache-Purging Service Worker (v42.0.0)
// 1. Immediately replaces any legacy Workbox SW (fixes stuck old pages on retailflow-erp & distributionflow-erp).
// 2. Deletes all obsolete precache/SWR caches on activation.
// 3. Satisfies Chrome/Edge PWA Home Screen installability cleanly without ever serving stale HTML for JS chunks.
const FV_SW_VERSION = "flowverse-sw-v42.0.0";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event && event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});
