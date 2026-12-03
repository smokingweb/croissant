// Service worker: l'app funziona offline. Il guscio si serve dalla cache; i contenuti dalla rete quando possibile
// (così i moduli nuovi arrivano subito) e dalla cache quando si è offline.
const VERSION = "v1-2026-12-03";
const SHELL = `shell-${VERSION}`;
const CONTENT = "content";
const SHELL_FILES = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/app.js", "js/util.js", "js/store.js", "js/srs.js", "js/content.js", "js/speech.js", "js/ui.js", "js/player.js", "js/views.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(SHELL_FILES);
    // pre-carica anche i contenuti attuali
    try {
      const cc = await caches.open(CONTENT);
      const idx = await fetch("content/indice.json", { cache: "no-cache" });
      const data = await idx.clone().json();
      await cc.put("content/indice.json", idx);
      await cc.addAll(["content/" + data.verbi, "content/" + data.risorse, ...data.moduli.map((m) => "content/" + m.file)]);
    } catch {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/content/")) {
    e.respondWith((async () => {
      const c = await caches.open(CONTENT);
      try {
        const r = await fetch(e.request, { cache: "no-cache" });
        if (r.ok) c.put(url.pathname.slice(url.pathname.indexOf("content/")), r.clone());
        return r;
      } catch {
        return (await c.match(url.pathname.slice(url.pathname.indexOf("content/")))) || (await c.match(e.request)) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); }
    catch { return (await caches.match("index.html")) || Response.error(); }
  })());
});
