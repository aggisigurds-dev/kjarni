// Cool Drawings works without internet: everything is copied to the tablet on the first visit.
// Bump VERSION and keep FILES complete when a file in this folder is added, renamed or removed.
const VERSION = "cool-drawings-v2";
const FILES = [
  "icon-192.png",
  "icon-512.png",
  "index.html",
  "klecks-65db2d3/Caveat-Regular.2fe80bbd.woff2",
  "klecks-65db2d3/ClimateCrisis-Regular-VariableFont_YEAR.3ad02523.woff2",
  "klecks-65db2d3/CorrectionBrush.a69973aa.woff2",
  "klecks-65db2d3/DancingScript-Regular.ef2fe647.woff2",
  "klecks-65db2d3/Diabolik-Regular-VF.f4eeb79e.woff2",
  "klecks-65db2d3/FreckleFace-Regular.05946539.woff2",
  "klecks-65db2d3/Gloock-Regular.60f8f765.woff2",
  "klecks-65db2d3/GochiHand-Regular.c45792b0.woff2",
  "klecks-65db2d3/LICENSE.txt",
  "klecks-65db2d3/Pacha.08c8457a.woff2",
  "klecks-65db2d3/PassionOne-Bold.9e08b0dc.woff2",
  "klecks-65db2d3/PixeloidSans.bc292131.woff2",
  "klecks-65db2d3/PlaypenSans-Thin.314b29a4.woff2",
  "klecks-65db2d3/Quicksand-Light.1f0c44a2.woff2",
  "klecks-65db2d3/Silkscreen-Regular.cef2b4cb.woff2",
  "klecks-65db2d3/Tehroc-Regular.4540047b.woff2",
  "klecks-65db2d3/UPPRUNI.txt",
  "klecks-65db2d3/YUNGA-Display.30c04a15.woff2",
  "klecks-65db2d3/ag-psd.b9713589.js",
  "klecks-65db2d3/brush-sketchy.6c75169d.png",
  "klecks-65db2d3/cursor-fill.ab749dde.png",
  "klecks-65db2d3/cursor-picker.71be1460.png",
  "klecks-65db2d3/cursor-rotate.0c8e34b1.png",
  "klecks-65db2d3/cursor-text.b4ebf6cd.png",
  "klecks-65db2d3/cursor-zoom-ew.d3ab2d60.png",
  "klecks-65db2d3/de.c0c18356.js",
  "klecks-65db2d3/edit-invert.91bfa402.png",
  "klecks-65db2d3/edit-tilt-shift.7ad164eb.png",
  "klecks-65db2d3/edit-triangle-blur.17417e43.png",
  "klecks-65db2d3/edit-unsharp-mask.38afa514.png",
  "klecks-65db2d3/embed.0d6d2e55.css",
  "klecks-65db2d3/embed.js",
  "klecks-65db2d3/es.4a119b93.js",
  "klecks-65db2d3/fi.210c134c.js",
  "klecks-65db2d3/font-licenses.d190f8e8.js",
  "klecks-65db2d3/fr.073d9ff6.js",
  "klecks-65db2d3/help.html",
  "klecks-65db2d3/hu.63c291c3.js",
  "klecks-65db2d3/id.a806650b.js",
  "klecks-65db2d3/ja.e84d7314.js",
  "klecks-65db2d3/klecks-logo.ae8bd45e.png",
  "klecks-65db2d3/ko.12c27be5.js",
  "klecks-65db2d3/licenses.54315020.js",
  "klecks-65db2d3/loading.7ff8a2ac.gif",
  "klecks-65db2d3/lv.29e267fa.js",
  "klecks-65db2d3/main-embed.4b5cbbb2.css",
  "klecks-65db2d3/main-embed.51237f94.js",
  "klecks-65db2d3/nl.93251d00.js",
  "klecks-65db2d3/pt-BR.169e466b.js",
  "klecks-65db2d3/ru.26c28331.js",
  "klecks-65db2d3/sv.4967695c.js",
  "klecks-65db2d3/zh-CN.46d952e9.js",
  "klecks-65db2d3/zh-TW.0c62789f.js",
  "mala.html",
  "manifest.webmanifest",
  "pages/blasters.svg",
  "pages/jet.svg",
  "pages/skater.svg",
  "pages/supercar.svg",
  "pages/thunder.svg",
  "pages/truck.svg",
  "safn.js",
  "sky.js"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("cool-drawings-") && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith("/cool-drawings/")) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    // The painter's files never change. Our own pages are refreshed in the background for next time.
    if (hit && url.pathname.includes("/klecks-")) return hit;
    const fresh = fetch(e.request, { cache: "no-cache" }).then(async (r) => {
      if (r.ok && !r.redirected) await cache.put(url.pathname, r.clone());
      return r;
    });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  })());
});
