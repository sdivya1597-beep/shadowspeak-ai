const base = self.registration.scope;
const key = "shadow-tiny-v4-" + base;
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(key);
      const page = await fetch(base);
      const assets =
        (await page.clone().text()).match(/\.\/assets\/[\w.-]+/g) || [];
      await c.addAll(
        [
          ...assets,
          "./tiny-worker.js",
          "./manifest.webmanifest",
          "./192.png",
          "./512.png",
        ].map((p) => new URL(p, base)),
      );
      await c.put(base, page);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(base) ||
    e.request.url.startsWith(base + "api/")
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(key);
      try {
        const r = await fetch(e.request);
        if (r.ok) await c.put(e.request, r.clone());
        return r;
      } catch {
        return (await c.match(e.request)) || Response.error();
      }
    })(),
  );
});
