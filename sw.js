/* Tolle Lege service worker: keeps the whole app and all 73 books available offline. */
const VERSION = 'tl-2026-12-14-a';
const BOOKS_CACHE = 'tl-books-2026-12'; // the Bible text; renamed only when data/text changes, so app updates don't download it again
const FATHERS_CACHE = 'tl-fathers-2026-12'; // the Church Fathers, kept a chapter at a time as they're read; renamed only when data/fathers changes
const CORE = ["./", "index.html", "app.css", "core.js", "app.js", "reader.js", "views.js", "manifest.webmanifest", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "data/core.json", "data/study.json", "data/ccc.json", "lib/fflate.min.js"];
const BOOKS = ["GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA", "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "TOB", "JDT", "EST", "1MA", "2MA", "JOB", "PSA", "PRO", "ECC", "SNG", "WIS", "SIR", "ISA", "JER", "LAM", "BAR", "EZK", "DAN", "HOS", "JOL", "AMO", "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL", "MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS", "1PE", "2PE", "1JN", "2JN", "3JN", "JUD", "REV"].map(id => `data/text/${id}.json`);
const MATCH = { ignoreSearch: true, ignoreVary: true };

// A response that arrived whole: scripts compile (without running), data parses, pages end properly.
// An empty or cut-off copy of one file would otherwise break the app until the next version.
async function intact(url, res) {
  const path = new URL(url, self.location.href).pathname;
  if (/\.(png|jpe?g|webp|ico)$/.test(path)) return (await res.clone().arrayBuffer()).byteLength > 0;
  const text = await res.clone().text();
  if (!text) return false;
  try {
    if (path.endsWith('.js')) new Function(text);
    else if (/\.(json|webmanifest)$/.test(path)) JSON.parse(text);
    else if (path.endsWith('/') || path.endsWith('.html')) return /<\/html>\s*$/i.test(text);
  } catch (e) { return false; }
  return true;
}
// a copy from the network, never the browser's HTTP cache
async function freshCopy(url) {
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!(await intact(url, res))) throw new Error(`${url}: incomplete`);
  return res;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const copies = await Promise.all(CORE.map(async u => [u, await freshCopy(u)])); // any failure: keep the current version
    await Promise.all(copies.map(([u, res]) => cache.put(u, res)));
    const books = await caches.open(BOOKS_CACHE);
    await Promise.allSettled(BOOKS.map(async u => { if (!(await books.match(u, MATCH))) await books.put(u, await freshCopy(u)); }));
    const fathers = await caches.open(FATHERS_CACHE); // which chapters have commentary; the chapters themselves come when first read
    await Promise.allSettled(['data/fathers/index.json'].map(async u => fathers.put(u, await freshCopy(u))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION && key !== BOOKS_CACHE && key !== FATHERS_CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(url.pathname.includes('/data/text/') ? BOOKS_CACHE : url.pathname.includes('/data/fathers/') ? FATHERS_CACHE : VERSION);
    // the page asks for a fresh copy (cache: 'reload') when it repairs itself; otherwise the saved copy comes first
    const fresh = req.cache === 'reload' || req.cache === 'no-cache' || req.cache === 'no-store';
    if (!fresh) { const hit = await cache.match(req, MATCH); if (hit) return hit; }
    try {
      const res = await fetch(req);
      if (res.ok && !url.pathname.endsWith('/sw.js')) {
        const keep = res.clone();
        event.waitUntil(intact(req.url, res).then(ok => (ok ? cache.put(url.pathname, keep) : null)).catch(() => {}));
      }
      return res;
    } catch (err) {
      const hit = await cache.match(req, MATCH);
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || (await cache.match('./'));
      throw err;
    }
  })());
});
