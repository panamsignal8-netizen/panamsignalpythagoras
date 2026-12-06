/* =========================================================
   SERVICE WORKER — Petualangan Pythagoras (PWA, offline)
   Strategi:
   - Pasang: simpan inti aplikasi (HTML, CSS, semua JS, ikon).
   - Halaman (navigasi): jaringan dulu, jika gagal pakai salinan tersimpan.
   - Berkas aset (gambar, suara, video): salinan tersimpan dulu, lalu jaringan (dan disimpan).
   - Video/suara mendukung permintaan Range (agar bisa diputar/digeser dari cache).
   - Font Google: stale-while-revalidate.
   - Gambar/suara/video/PDF/pustaka disimpan di 'pp-media' yang bertahan walau VERSION naik.
   - Firebase / database / API lain: TIDAK pernah disimpan (selalu jaringan).
   - Pesan {type:'CACHE_ALL', urls:[...]} dari halaman = unduh semua aset untuk offline.
   Naikkan VERSION setiap kali kode/aset berubah agar cache lama diganti.
   ========================================================= */
const VERSION = 'pp-v77';
/* Gudang unduhan offline (gambar, suara, video, PDF, pustaka, huruf). TIDAK dihapus saat VERSION naik,
   jadi siswa tidak perlu mengunduh ulang setiap kali aplikasi diperbarui. */
const MEDIA = 'pp-media';
const isMedia = url => /\.(png|jpe?g|webp|gif|svg|ico|mp3|wav|ogg|m4a|mp4|webm|pdf)$/i.test(new URL(url, location.href).pathname);
const isExternal = url => /^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//.test(new URL(url, location.href).href);
const storeFor = url => caches.open(isMedia(url) || isExternal(url) ? MEDIA : VERSION);
const OPT = { ignoreSearch: true, ignoreVary: true };
/* cari di gudang yang sesuai; alamat luar dicocokkan utuh (parameter huruf Google ada di ?query) */
async function lookup(url) { const c = await storeFor(url); return c.match(url, isExternal(url) ? { ignoreVary: true } : OPT); }
const CORE = CORE_LIST();
function CORE_LIST() {
  return ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'offline.html', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    let list = CORE.slice();
    try { const r = await fetch('pp-assets.json', { cache: 'no-store' }); const j = await r.json(); list = (j.core || list).concat('pp-assets.json'); } catch (x) { }
    await Promise.allSettled(list.map(async u => (await storeFor(u)).add(new Request(u, { cache: 'reload' }))));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const media = await caches.open(MEDIA);
    for (const k of await caches.keys()) {
      if (!k.startsWith('pp-') || k === VERSION || k === MEDIA) continue;
      const old = await caches.open(k);                                    // selamatkan unduhan dari versi lama
      for (const q of await old.keys()) if ((isMedia(q.url) || isExternal(q.url)) && !(await media.match(q, { ignoreVary: true }))) { const r = await old.match(q); if (r) await media.put(q, r).catch(() => { }); }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
const isFont = u => /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
async function rangeResponse(req, res) {
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || ''); if (!m) return res;
  const b = await res.arrayBuffer(), n = b.byteLength; let s = m[1] === '' ? Math.max(0, n - +m[2]) : +m[1], en = m[1] !== '' && m[2] !== '' ? +m[2] : n - 1; en = Math.min(en, n - 1);
  return new Response(b.slice(s, en + 1), { status: 206, statusText: 'Partial Content', headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Range': `bytes ${s}-${en}/${n}`, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return; const u = new URL(req.url);
  if (u.origin !== location.origin) {
    if (isFont(u)) e.respondWith((async () => { const c = await caches.open(MEDIA), h = await c.match(req, { ignoreVary: true }); const f = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => h || Response.error()); return h || f; })());
    else if (isExternal(u)) e.respondWith((async () => { const h = await lookup(req.url); if (h) return h; const r = await fetch(req); if (r.ok) (await caches.open(MEDIA)).put(req.url, r.clone()).catch(() => { }); return r; })());
    return;                                                              // Firebase dll: langsung jaringan
  }
  /* Hanya navigasi ke halaman utama (/ atau /index.html) yang memakai pola "jaringan dulu + simpan index.html".
     Iframe (lkpd-detektif.html) dan unduhan (PDF kartu) lewat jalur "cache dulu" di bawah,
     supaya index.html yang tersimpan tidak tertimpa dan keduanya tetap terbuka saat offline. */
  if (req.mode === 'navigate' && req.destination !== 'iframe' && /(^|\/)(index\.html)?$/.test(u.pathname)) {
    e.respondWith((async () => { try { const r = await fetch(req); const c = await caches.open(VERSION); c.put('index.html', r.clone()).catch(() => { }); return r; } catch (x) { const c = await caches.open(VERSION); return (await c.match('index.html')) || (await c.match('./')) || (await c.match('offline.html')); } })());
    return;
  }
  e.respondWith((async () => {
    const hit = await lookup(req.url);
    if (hit) return req.headers.has('range') ? rangeResponse(req, hit) : hit;
    try {
      if (req.headers.has('range')) return await fetch(req);               // belum tersimpan: biarkan jaringan melayani potongan
      const r = await fetch(req); if (r.ok && r.status === 200) { const copy = r.clone(); storeFor(req.url).then(c => c.put(req, copy)).catch(() => { }); } return r;
    } catch (x) {                                                          // halaman → tampilkan offline.html; berkas lain → gagal apa adanya
      if (req.mode === 'navigate') return (await (await caches.open(VERSION)).match('offline.html')) || Response.error();
      return Response.error();
    }
  })());
});
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') return self.skipWaiting();
  if (d.type === 'CLEAR') { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pp-')).map(k => caches.delete(k)))).then(() => say(e, { type: 'CLEARED' }))); return; }
  if (d.type === 'STATUS') { e.waitUntil((async () => { let n = 0; for (const k of [VERSION, MEDIA]) n += (await (await caches.open(k)).keys()).length; say(e, { type: 'STATUS', n, version: VERSION }); })()); return; }
  if (d.type === 'CACHE_ALL') {
    e.waitUntil((async () => {
      const urls = d.urls || [], sizes = d.sizes || {}, failed = []; let done = 0, i = 0, full = false;
      const wait = ms => new Promise(ok => setTimeout(ok, ms));
      /* satu berkas: lewati bila sudah tersimpan utuh; bila gagal, coba lagi sampai 3 kali */
      const save = async u => {
        const c = await storeFor(u), old = await lookup(u);
        if (old) { if (!(u in sizes) || (await old.blob()).size === sizes[u]) return null; }
        let why = '';
        for (let n = 1; n <= 3; n++) {
          try {
            const r = await fetch(u, { cache: 'reload' });
            if (r.status !== 200) { why = 'kode ' + r.status; if (r.status === 404) break; }
            else { await c.put(u, r); return null; }
          } catch (x) { if (x && x.name === 'QuotaExceededError') { full = true; return 'memori penuh'; } why = 'koneksi terputus'; }
          if (n < 3) await wait(1500 * n);
        }
        return old ? null : why;                                           // salinan lama masih bisa dipakai offline
      };
      const worker = async () => { while (i < urls.length && !full) { const u = urls[i++]; let why; try { why = await save(u); } catch (x) { why = 'gagal disimpan'; } if (why) failed.push({ u, why }); done++; say(e, { type: 'PROGRESS', done, total: urls.length, fail: failed.length }); } };
      await Promise.all([worker(), worker(), worker()]);
      say(e, { type: 'DONE', done, total: urls.length, fail: failed.length + (urls.length - done), failed: failed.slice(0, 40), full });
    })());
  }
});
async function say(e, msg) { const cs = await self.clients.matchAll({ includeUncontrolled: true }); cs.forEach(c => c.postMessage(msg)); }
