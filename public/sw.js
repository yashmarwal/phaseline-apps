/* Spotter OS service worker.
   Does three things: keeps the last copy of pages you opened so they still open offline, keeps member photos, and shows push alerts.
   It never touches anything that changes data, and the saved copies are deleted when you log out. */
const PAGES = "pl-pages-v1";
const IMGS = "pl-img-v1";
const MAX_PAGES = 60;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const clearAll = () => caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("pl-")).map((k) => caches.delete(k))));
self.addEventListener("message", (e) => { if (e.data === "clear") e.waitUntil(clearAll()); });

const isRsc = (req) => req.headers.get("RSC") === "1" && !req.headers.get("Next-Router-Prefetch");
function keyOf(req) {
  const u = new URL(req.url);
  u.searchParams.delete("_rsc"); // Next adds a changing cache-buster to its client data requests
  if (isRsc(req)) u.searchParams.set("__rsc", "1");
  return new Request(u.toString());
}

async function trim(cache) {
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) await cache.delete(k);
}

const OFFLINE = () => new Response(
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title><body style="font-family:system-ui;padding:2rem;max-width:30rem;margin:auto"><h1>You are offline</h1><p>This page has not been opened on this phone before, so there is no saved copy. Pages you opened earlier still work. Reconnect to see everything.</p><p><a href="/gym/app">Back to the overview</a></p>',
  { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });

async function networkFirst(req) {
  const key = keyOf(req);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") {
      const c = await caches.open(PAGES);
      await c.put(key, res.clone());
      trim(c);
    }
    return res;
  } catch (err) {
    const hit = await caches.match(key);
    if (hit) return hit;
    if (req.mode === "navigate") return OFFLINE();
    throw err;
  }
}

async function cacheFirst(req) {
  const c = await caches.open(IMGS);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/gym/app/photo/") || p.startsWith("/gym/logo/")) return e.respondWith(cacheFirst(req));
  if (!p.startsWith("/gym/app") || p.startsWith("/gym/app/export") || p.startsWith("/gym/app/members/search")) return;
  if (req.mode === "navigate" || isRsc(req)) e.respondWith(networkFirst(req));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* plain text push */ }
  e.waitUntil(self.registration.showNotification(d.title || "Spotter OS", { body: d.body || "", icon: "/gym/icon/192", badge: "/gym/icon/192", data: { url: d.url || "/gym/app/alerts" } }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/gym/app/alerts";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    const open = cs.find((c) => new URL(c.url).origin === self.location.origin);
    return open ? open.focus().then((c) => c.navigate(url)) : self.clients.openWindow(url);
  }));
});
