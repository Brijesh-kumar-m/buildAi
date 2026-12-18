// Scope /diary only. Cache this static form and same-origin Next assets.
// No API responses, account pages, files or personalized HTML are stored.
// Offline expense, payment and invoice forms. Upgrade shell, keep encrypted queue.
const CACHE = "buildai-diary-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const page = await fetch("/diary", { cache: "reload" });
      if (!page.ok || page.redirected) throw Error("Diary unavailable");
      const html = await page.clone().text();
      if (!html.includes("data-offline-diary")) throw Error("Unexpected page");
      const assets = [
        ...new Set(
          Array.from(
            html.matchAll(
              /(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g,
            ),
            (m) => m[1].replaceAll("&amp;", "&"),
          ),
        ),
      ];
      if (!assets.some((x) => x.includes(".js")))
        throw Error("Missing app bundle");
      const cache = await caches.open(CACHE);
      await cache.addAll([...assets, "/icon.svg"]);
      await cache.put("/diary", page);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const req = e.request,
    u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  if (req.mode === "navigate" && u.pathname === "/diary") {
    e.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok && !res.redirected) return res;
        } catch {}
        return (
          (await caches.match("/diary", { cacheName: CACHE })) ||
          Response.error()
        );
      })(),
    );
  } else if (
    u.pathname.startsWith("/_next/static/") ||
    u.pathname === "/icon.svg"
  ) {
    e.respondWith(
      caches.match(req, { cacheName: CACHE }).then((r) => r || fetch(req)),
    );
  }
});
