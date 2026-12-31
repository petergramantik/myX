// Service worker: aplikace se načte i bez internetu. Verzi doplní build.sh – každé nasazení má vlastní mezipaměť.
const VER = "__VER__";
// dev verze (…/dev/) má vlastní mezipaměť, aby si s produkcí navzájem nemazaly kopie
const PFX = /\/dev\/$/.test(new URL(self.registration.scope).pathname) ? "myxdev-" : "myx-";
const CACHE = PFX + VER;
const SHELL = ["./", "index.html", "main.js?v=" + VER, "main.css?v=" + VER, "config.js?v=" + VER, "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-180.png", "icons/icon-96.png", "icons/favicon.ico"];
// Předem uložit vše potřebné ke spuštění. Když se to celé nepovede (slabý signál při aktualizaci), instalace selže
// a zůstane stará verze s úplnou mezipamětí – nová se zkusí při dalším otevření. (Dřív se neúplná verze aktivovala
// a smazala starou mezipaměť → bez signálu se aplikace nespustila.)
// Přesměrovaná odpověď (Cloudflare Pages přesměruje index.html → /) se nesmí vrátit na otevření stránky
// (prohlížeč ji odmítne: ERR_FAILED) – uloží a vrací se jako čistá kopie bez příznaku přesměrování.
const clean = async (r) => (r && r.redirected ? new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers }) : r);
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    try {
      await Promise.all(SHELL.map(async (u) => {
        const r = await fetch(u, { cache: "reload", credentials: "same-origin" });
        if (!r.ok) throw new Error(u + " " + r.status);
        await c.put(u, await clean(r));
      }));
    } catch (err) { await caches.delete(CACHE); throw err; }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== "myx-share" && k.startsWith(PFX)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Sdílený soubor (export Shearwater Cloud z Quick Share, WhatsAppu…): uloží se do mezipaměti a aplikace ho po otevření načte jako cizí log.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === "POST" && u.pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      try {
        // A187: všechny sdílené položky (WhatsApp může poslat soubor jako text) – přednost má databáze / JSON, jinak největší soubor, jinak text
        const fd = await e.request.formData();
        const all = [...fd.entries()];
        const files = all.map(([, v]) => v).filter((v) => v && typeof v !== "string");
        const head = async (f) => new TextDecoder().decode(new Uint8Array(await f.slice(0, 16).arrayBuffer()));
        let f = null;
        for (const x of files) { const h = await head(x); if (h.startsWith("SQLite format 3") || h.startsWith("{")) { f = x; break; } }
        if (!f && files.length) f = files.reduce((a, b) => (b.size > a.size ? b : a));
        const texts = all.filter(([, v]) => typeof v === "string" && v.length > 20).map(([, v]) => v);
        const body = f || (texts.length ? new Blob([texts.reduce((a, b) => (b.length > a.length ? b : a))], { type: "text/plain" }) : null);
        if (body) {
          const c = await caches.open("myx-share");
          await c.put("shared.db", new Response(body, { headers: {
            "X-Name": encodeURIComponent((f && f.name) || (f ? "sdileny.db" : "sdileny-text.txt")),
            "X-Type": encodeURIComponent(body.type || ""),
            "X-Items": all.map(([k, v]) => `${k}:${typeof v === "string" ? "text" + v.length : (v.type || "?") + "/" + v.size}`).join(","),
          } }));
        }
      } catch (_) { /* nic */ }
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Spuštění nesmí čekat na síť: bez signálu (nebo se slabým signálem, kdy požadavek „visí“) se aplikace načte z mezipaměti.
  // Stránka a soubory aplikace: nejdřív uložená kopie, na pozadí obnova. Nová verze přijde s novým sw.js (jiná VER → nová mezipaměť → reload).
  const nav = e.request.mode === "navigate";
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await clean(nav ? (await cache.match("./")) || (await cache.match("index.html")) : await cache.match(e.request));
    const net = fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" })
      .then(async (r) => { if (r.ok && !nav) cache.put(e.request, await clean(r.clone())); return nav ? clean(r) : r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    // není v mezipaměti: síť, nejdéle 8 s, pak náhradní stránka (jen při otevírání aplikace)
    try { return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))]); }
    catch { return (nav && (await clean((await caches.match("./")) || (await caches.match("index.html"))))) || Response.error(); }
  })());
});
