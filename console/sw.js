// FlowVerse-ERP Clean Pass-Through & Legacy Cache-Purging Service Worker (v56.0.0)
// 1. Immediately replaces any legacy Workbox SW (fixes stuck old pages on retailflow-erp & distributionflow-erp).
// 2. Deletes all obsolete precache/SWR caches on activation.
// 3. Strictly bypasses cross-origin APIs (Firebase Firestore / Auth / gstatic) so streams never stall.
const FV_SW_VERSION = "flowverse-sw-v56.0.0";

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
  try {
    const reqUrl = new URL(event.request.url);
    if (reqUrl.origin !== self.location.origin) return;
  } catch {
    return;
  }
  event.respondWith(fetch(event.request));
});
