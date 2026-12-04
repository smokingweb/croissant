// Service worker: l'app funziona offline. Il guscio si serve dalla cache; i contenuti dalla rete quando possibile
// (così le lezioni nuove arrivano subito) e dalla cache quando si è offline.
const VERSION = "v13-2026-12-04";
const SHELL = `shell-${VERSION}`;
const CONTENT = "content";
const SHELL_FILES = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/app.js", "js/util.js", "js/store.js", "js/srs.js", "js/content.js", "js/speech.js", "js/ui.js", "js/player.js", "js/views.js", "js/testi.js",
  "icons/icon-192.png", "icons/favicon-64.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    // cache: "reload" → sempre dalla rete, mai dalla cache HTTP del browser (eviterebbe file vecchi mescolati ai nuovi)
    await c.addAll(SHELL_FILES.map((f) => new Request(f, { cache: "reload" })));
    // pre-carica anche i contenuti attuali
    try {
      const cc = await caches.open(CONTENT);
      const idx = await fetch("content/indice.json", { cache: "no-cache" });
      const data = await idx.clone().json();
      await cc.put("content/indice.json", idx);
      const files = [data.verbi, data.risorse, data.lessico, ...(data.aree || []).map((a) => a.file), ...(data.lezioni || []).map((l) => l.file)];
      await cc.addAll(files.filter(Boolean).map((f) => new Request("content/" + f, { cache: "reload" })));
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
  // audio registrato: i file non cambiano mai (il nome è l'impronta del testo) → prima la cache, poi la rete
  if (url.pathname.includes("/audio/") && url.pathname.endsWith(".mp3")) {
    e.respondWith((async () => {
      const c = await caches.open("audio-v1");
      const key = url.pathname.slice(url.pathname.indexOf("audio/"));
      const hit = await c.match(key);
      if (hit) return hit;
      try { const r = await fetch(e.request); if (r.ok) c.put(key, r.clone()); return r; } catch { return Response.error(); }
    })());
    return;
  }
  if (url.pathname.includes("/content/") || url.pathname.endsWith("/audio/indice.json")) {
    e.respondWith((async () => {
      const c = await caches.open(CONTENT);
      try {
        const r = await fetch(e.request, { cache: "no-cache" });
        if (r.ok) c.put(e.request, r.clone());
        return r;
      } catch {
        return (await c.match(e.request, { ignoreSearch: true })) || Response.error();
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
