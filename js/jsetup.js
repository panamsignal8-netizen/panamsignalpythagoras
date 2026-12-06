/* =========================================================
   Layar PERSIAPAN "Jelajah Dunia": biodata -> pilihan soal -> mulai.
   Membungkus PP.screens.jelajah (explore.js) tanpa mengubah isinya.
   Sesi soal (PP.JSESS.map) mengganti ISI soal tiap warga; kunci kemajuan tetap
   id lama, sehingga progres/dunia/hadiah lama tidak rusak.
   Sumber soal: Soal Unggahan Guru (Bank Soal) | Soal Otomatis (PPGen) | Campuran.
   Bila soal unggahan belum ada, game tetap jalan dengan soal otomatis/bawaan.
   ========================================================= */
(function () {
  'use strict';
  const S = () => window.PPStore, orig = PP.screens.jelajah;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const J = PP.JSESS = PP.JSESS || { map: {}, ready: false, lastUn: 0, cfg: null };
  const shuf = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[x[i], x[j]] = [x[j], x[i]]; } return x; };
  const DEF = { src: 'upload', topic: 'all', batch: 'all', lv: 'Semua', n: 10 };
  const SRC = [
    ['upload', 'Soal Unggahan Guru', 'soal-unggahan', 'Dari Bank Soal kelas'],
    ['auto', 'Soal Otomatis', 'auto-soal', 'Dibuat acak oleh game'],
    ['mix', 'Campuran', 'sparkle', 'Unggahan + otomatis'],
    ['default', 'Soal Bawaan', 'map', 'Soal petualangan asli']
  ];
  const avail = (c) => {
    const bank = window.PPBank ? PPBank.pool({ topic: c.topic, batch: c.batch, lv: c.lv }).length : 0;
    return { upload: bank, auto: 999, mix: 999, default: (PP.xIds ? PP.xIds().length : 0) };
  };
  /* susun peta soal dari pengaturan */
  J.build = function (c) {
    const ids = PP.xIds ? PP.xIds() : [], map = {}; J.cfg = c;
    if (c.src === 'default') { J.map = {}; J.ready = true; return 0; }
    const n = Math.min(c.n, ids.length); let pool = [];
    const up = window.PPBank ? shuf(PPBank.pool({ topic: c.topic, batch: c.batch, lv: c.lv })) : [];
    const au = () => PPGen.batch(n, Math.floor(Math.random() * 4e9), { topics: c.topic !== 'all' && PPGen.TOPICS.some(t => t.id === c.topic) ? [c.topic] : null, lv: c.lv });
    if (c.src === 'upload') pool = up.slice(0, n);
    else if (c.src === 'auto') pool = au();
    else { const a = au(); for (let i = 0; i < n; i++) { const p = i % 2 === 0 && up.length ? up.shift() : a[i]; if (p) pool.push(p); } }
    pool.slice(0, n).forEach((it, i) => { if (ids[i] !== undefined) map[ids[i]] = it; });
    J.map = map; J.ready = true; return Object.keys(map).length;
  };
  PP.screens.jelajah = function () {
    const inner = orig(); let host = null, wiz = null;
    const start = () => { J.ready = true; host.classList.remove('js-on'); host.innerHTML = inner.html; inner.mount(host); };
    return {
      html: '<div id="jsHost" class="js-host fx-root"></div>',
      mount(root) {
        host = root.querySelector('#jsHost'); document.body.dataset.jsetup = '1';
        if (J.ready && Date.now() - J.lastUn < 2500) { start(); return; }   /* pindah dunia: tidak mengulang persiapan */
        J.ready = false; J.map = {}; wizard();
      },
      unmount() { J.lastUn = Date.now(); try { inner.unmount && inner.unmount(); } catch (e) { } delete document.body.dataset.jsetup; }
    };
    function wizard() {
      const d = S().data, c = Object.assign({}, DEF, d.jelajahCfg || {});
      if (c.src === 'upload' && !avail(c).upload) c.src = 'auto';
      let step = 1, dir = 1; const bio = { name: d.name || '', kelas: d.kelas || '', avatar: d.avatar || PP.AVORDER[0] };
      host.classList.add('js-on');
      const KEL = (window.PPAbsen && PPAbsen.KELAS) || [];
      const steps = () => `<ol class="fx-steps" aria-label="Langkah persiapan"><li class="${step > 1 ? 'is-done' : 'is-active'}"><span class="n">1</span>Biodata</li><li class="${step > 2 ? 'is-done' : step === 2 ? 'is-active' : ''}"><span class="n">2</span>Pilih soal</li><li class="${step === 3 ? 'is-active' : ''}"><span class="n">3</span>Mulai</li></ol>`;
      const bioOk = () => bio.name.trim().length >= 2 && !!bio.kelas;
      const draw = () => {
        const A = avail(c), pane = step === 1 ? p1() : step === 2 ? p2(A) : p3(A);
        host.innerHTML = `<div class="js-card panel" data-view="jelajah-setup" role="region" aria-label="Persiapan Jelajah Dunia"><div class="js-top"><button class="btn sm" id="jsX" aria-label="Kembali ke beranda">◀ Beranda</button><h2 class="h-title" style="margin:0">Persiapan Jelajah</h2></div>${steps()}<div class="js-pane ${dir > 0 ? 'fx-slide-in-r' : 'fx-slide-in-l'}">${pane}</div></div>`;
        host.querySelector('#jsX').onclick = () => PP.go('menu');
        (step === 1 ? w1 : step === 2 ? w2 : w3)(A);
      };
      const go = n => { dir = n > step ? 1 : -1; step = n; draw(); const h = host.querySelector('.js-pane input,.js-pane button,.js-pane select'); };
      /* ---- 1. biodata (tanpa No. absen / NISN) ---- */
      function p1() {
        return `<p class="small" style="margin:2px 0 6px">Data ini tersimpan di perangkatmu dan terisi otomatis lain kali.</p>
        <div class="js-form" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)"><label class="fx-field">Nama<input id="jsN" maxlength="40" autocomplete="name" value="${esc(bio.name)}"></label>
        <label class="fx-field">Kelas<select id="jsK"><option value="">Pilih kelas</option>${KEL.map(k => `<option value="${k}" ${bio.kelas === k ? 'selected' : ''}>${k.slice(0, 1)} ${k.slice(1)}</option>`).join('')}${bio.kelas && KEL.indexOf(bio.kelas) < 0 ? `<option selected>${esc(bio.kelas)}</option>` : ''}</select></label></div>
        <div class="js-avs" role="radiogroup" aria-label="Pilih avatar">${PP.AVORDER.map(k => `<label class="av ${bio.avatar === k ? 'on' : ''}"><input type="radio" name="jsAv" value="${k}" ${bio.avatar === k ? 'checked' : ''}><span class="av-pic">${PP.img(PP.AV[k].idle)}</span><span class="av-nm">${PP.AV[k].name}</span></label>`).join('')}</div>
        <p class="small" id="jsE" role="alert" style="color:#b3261e;margin:2px 0" hidden></p>
        <div class="row end"><button class="btn green" id="jsNext" ${bioOk() ? '' : 'aria-disabled="true"'}>Lanjut ▶</button></div>`;
      }
      function w1() {
        const n = host.querySelector('#jsN'), k = host.querySelector('#jsK'), e = host.querySelector('#jsE');
        n.oninput = () => { bio.name = n.value; }; k.onchange = () => { bio.kelas = k.value; };
        PP.$$('input[name=jsAv]', host).forEach(r => r.onchange = () => { bio.avatar = r.value; PP.$$('.av', host).forEach(l => l.classList.toggle('on', l.querySelector('input').checked)); });
        host.querySelector('#jsNext').onclick = () => {
          if (!bioOk()) { e.hidden = false; e.textContent = bio.name.trim().length < 2 ? 'Nama belum diisi.' : 'Pilih kelas dulu.'; (bio.name.trim().length < 2 ? n : k).focus(); return; }
          d.name = bio.name.trim().slice(0, 40); d.kelas = bio.kelas; d.avatar = bio.avatar; S().save(); try { window.PPNet && PPNet.sync && PPNet.sync(); } catch (x) { } go(2);
        };
      }
      /* ---- 2. pilihan soal ---- */
      function p2(A) {
        const bk = window.PPBank ? PPBank : { batches: [], topics: () => [] }, tops = c.src === 'auto' ? PPGen.TOPICS.map(t => [t.id, t.n]) : bk.topics().map(t => [t, t]);
        const total = A[c.src] > 900 ? PP.xIds().length : Math.min(A[c.src], PP.xIds().length), maxN = Math.max(1, c.src === 'default' ? 0 : total);
        return `<p class="small" style="margin:2px 0 6px">Pilih asal soal untuk warga di dunia Jelajah.</p>
        <div class="js-src" role="radiogroup" aria-label="Sumber soal">${SRC.map(s => { const n = A[s[0]], off = s[0] === 'upload' && !n; return `<button type="button" class="choice ${c.src === s[0] ? 'is-selected' : ''}" role="radio" aria-checked="${c.src === s[0]}" data-s="${s[0]}" ${off ? 'aria-disabled="true"' : ''} data-source="${s[0]}"><span class="icon-badge">${window.FX ? FX.icon(s[2]) : ''}</span><b>${s[1]}</b><small>${s[0] === 'upload' ? 'tersedia ' + n + ' soal' : s[0] === 'default' ? 'tersedia ' + n + ' warga' : s[3]}</small><span class="ck" aria-hidden="true">✓</span></button>`; }).join('')}</div>
        ${A.upload ? '' : '<p class="small ab-note" role="status">Belum ada soal unggahan dari guru, jadi game memakai soal otomatis atau bawaan.</p>'}
        ${c.src === 'default' ? '' : `<div class="js-opt"><label class="fx-field">Topik<select id="jsT"><option value="all">Semua topik</option>${tops.map(t => `<option value="${esc(t[0])}" ${c.topic === t[0] ? 'selected' : ''}>${esc(t[1])}</option>`).join('')}</select></label>
        ${c.src === 'upload' || c.src === 'mix' ? `<label class="fx-field">Batch<select id="jsB"><option value="all">Semua batch</option>${bk.batches.map(b => `<option value="${esc(b.id)}" ${c.batch === b.id ? 'selected' : ''}>${esc(b.n)} (${b.c})</option>`).join('')}</select></label>` : ''}
        <label class="fx-field">Tingkat<select id="jsL">${['Semua', 'Mudah', 'Sedang', 'Sulit'].map(l => `<option ${c.lv === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="fx-field">Jumlah soal <span class="js-chips" role="radiogroup" aria-label="Jumlah soal">${[5, 10, 15, 20, 25].map(n => `<button type="button" class="js-chip ${c.n === n ? 'on' : ''}" role="radio" aria-checked="${c.n === n}" data-n="${n}" ${n > maxN && c.src !== 'auto' && c.src !== 'mix' ? 'aria-disabled="true"' : ''}>${n}</button>`).join('')}</span></div></div>`}
        <p class="small" id="jsSum" role="status" aria-live="polite">${c.src === 'default' ? 'Semua warga memakai soal bawaan petualangan.' : (c.src === 'upload' ? 'Tersedia <b>' + A.upload + '</b> soal. Dipakai: <b>' + Math.min(c.n, A.upload, PP.xIds().length) + '</b>.' : 'Dipakai: <b>' + Math.min(c.n, PP.xIds().length) + '</b> soal dari <b>' + PP.xIds().length + '</b> warga; sisanya soal bawaan.')}</p>
        <div class="row between"><button class="btn" id="jsBack">◀ Kembali</button><button class="btn green" id="jsNext2">Lanjut ▶</button></div>`;
      }
      function w2(A) {
        PP.$$('[data-s]', host).forEach(b => b.onclick = () => { if (b.getAttribute('aria-disabled') === 'true') { PP.ui.toast('Belum ada soal unggahan guru.'); return; } c.src = b.dataset.s; c.topic = 'all'; c.batch = 'all'; draw(); });
        const t = host.querySelector('#jsT'), bb = host.querySelector('#jsB'), l = host.querySelector('#jsL');
        if (t) t.onchange = () => { c.topic = t.value; draw(); }; if (bb) bb.onchange = () => { c.batch = bb.value; draw(); }; if (l) l.onchange = () => { c.lv = l.value; draw(); };
        PP.$$('.js-chip', host).forEach(b => b.onclick = () => { c.n = +b.dataset.n; draw(); });
        host.querySelector('#jsBack').onclick = () => go(1);
        host.querySelector('#jsNext2').onclick = () => { if (c.src === 'upload' && !avail(c).upload) { PP.ui.toast('Tidak ada soal yang cocok dengan filter.'); return; } go(3); };
      }
      /* ---- 3. ringkasan & mulai ---- */
      function p3(A) {
        const sn = (SRC.find(s => s[0] === c.src) || [])[1], n = c.src === 'default' ? 0 : Math.min(c.n, c.src === 'upload' ? A.upload : 999, PP.xIds().length);
        const ok = bioOk() && (c.src !== 'upload' || A.upload > 0);
        return `<div class="js-sum"><p><b>${esc(bio.name)}</b> · Kelas ${esc(bio.kelas.slice(0, 1) + ' ' + bio.kelas.slice(1))}</p>
          <p>Soal: <b>${sn}</b>${c.src === 'default' ? '' : ' · ' + n + ' soal · ' + (c.lv === 'Semua' ? 'semua tingkat' : c.lv.toLowerCase()) + (c.topic !== 'all' ? ' · ' + esc((PPGen.TOPICS.find(t => t.id === c.topic) || { n: c.topic }).n) : '')}</p>
          <p class="small">Soal buatan siswa tetap jadi warga di dunia. Kemajuan lama tidak berubah.</p></div>
          <div class="row between"><button class="btn" id="jsBack">◀ Kembali</button><button class="btn green ${ok ? 'fx-shine' : ''}" id="jsGo" ${ok ? '' : 'aria-disabled="true"'}>Mulai Petualangan ▶</button></div>`;
      }
      function w3(A) {
        host.querySelector('#jsBack').onclick = () => go(2);
        host.querySelector('#jsGo').onclick = () => {
          if (host.querySelector('#jsGo').getAttribute('aria-disabled') === 'true') return;
          d.jelajahCfg = { src: c.src, topic: c.topic, batch: c.batch, lv: c.lv, n: c.n }; S().save();
          const used = J.build(c);
          if (window.FX) { try { FX.sfx.play('mulai'); } catch (e) { } }
          host.classList.add('js-iris'); setTimeout(() => start(), window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 380);
        };
      }
      draw();
    }
  };
})();

/* =========================================================
   Dua tombol "Keluar" yang berbeda (menggantikan versi di app.js):
   1) Keluar di BERANDA awal (layar splash)  -> keluar total dari game / browser.
   2) Keluar di HUD atas (merah, layar lain)  -> kembali ke tampilan awal
      "MULAI PETUALANGAN" (splash). Progres tetap tersimpan.
   Dimuat setelah app.js, jadi PP.acts['exit-game'] di sini yang dipakai.
   Catatan: browser hanya mengizinkan window.close() untuk jendela yang dibuka
   lewat skrip atau aplikasi terpasang (PWA). Bila ditolak, halaman dikosongkan
   (about:blank) sehingga game, musik, dan suara benar-benar berhenti.
   ========================================================= */
(function () {
  'use strict';
  if (!window.PP || !PP.acts) return;

  /* ---- 2) tombol Keluar di HUD -> ke tampilan awal ---- */
  function keTampilanAwal() {
    try { window.PPStore && PPStore.save(); } catch (e) { }
    try { PP.ui.close(); } catch (e) { }
    PP.ctx.isGuru = false;
    PP.go('splash');
  }

  /* ---- 1) Keluar total ---- */
  function keluarTotal() {
    PP.ui.modal(`<div style="text-align:center;padding:8px 0">
      <div style="font-size:2.4rem;margin-bottom:8px">👋</div>
      <h3 style="margin:0 0 8px">Keluar dari Game?</h3>
      <p class="modal-text">Progres kamu sudah tersimpan otomatis. Sampai jumpa lagi!</p>
      <div class="row center">
        <button class="btn" data-close>Batal</button>
        <button class="btn red" id="exitYes">Ya, Keluar</button>
      </div></div>`);
    PP.$('#exitYes').onclick = function () {
      try { window.PPStore && PPStore.save(); } catch (e) { }
      PP.ui.close();
      try { window.close(); } catch (e) { }
      /* Bila tab tidak mau ditutup, tinggalkan game sepenuhnya. */
      setTimeout(function () {
        try { location.replace('about:blank'); } catch (e) { location.href = 'about:blank'; }
      }, 250);
    };
  }

  /* Aksi "exit-game": tentukan tombol mana yang diklik. */
  PP.acts['exit-game'] = function (el) {
    if (el && el.closest && el.closest('#hud')) keTampilanAwal();
    else keluarTotal();
  };

  /* Pengaman: tombol Keluar di HUD apa pun cara pembuatannya (data-act lain,
     tanpa data-act, atau ditambah skrip lain) tetap diarahkan ke tampilan awal. */
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest && e.target.closest('#hud button, #hud [data-act]');
    if (!b) return;
    const teks = (b.textContent || '').trim().toLowerCase();
    const label = (b.getAttribute('aria-label') || b.title || '').toLowerCase();
    if (b.classList.contains('hud-exit') || b.dataset.act === 'exit-game' || teks === 'keluar' || label.indexOf('keluar') === 0) {
      e.preventDefault(); e.stopImmediatePropagation();
      keTampilanAwal();
    }
  }, true);
})();

/* =========================================================
   URUTAN KARTU MENU UTAMA (Beranda).
   Urutan belajar: Kegiatan Pendahuluan -> Absen -> Tujuan Pembelajaran ->
   Video Animasi -> Materi Pembelajaran -> Buku Digital -> Eksplorasi Pythagoras ->
   Peta Petualangan -> (sisanya tetap: Game, Kuis, Refleksi, Penilaian, dst).
   Kartu lain yang tidak ada di daftar ini tetap di belakang dengan urutan aslinya,
   jadi tidak ada fitur yang hilang. Cara kerja: kartu disusun ulang di layar
   tanpa mengubah rute atau fungsi tombol.
   Untuk mengubah urutan, cukup edit daftar URUTAN di bawah (pakai nama rute).
   ========================================================= */
(function () {
  'use strict';
  const URUTAN = ['planning', 'pendahuluan', 'absen', 'tujuan', 'video', 'materi_hub', 'buku', 'eksplorasi', 'peta'];

  function susun(grid) {
    const kartu = Array.from(grid.children).filter(el => el.classList && el.classList.contains('menu-card'));
    if (kartu.length < 2) return;
    const rank = el => { const i = URUTAN.indexOf(el.getAttribute('data-go')); return i < 0 ? URUTAN.length : i; };
    const urut = kartu.map((el, i) => ({ el, i, r: rank(el) })).sort((a, b) => a.r - b.r || a.i - b.i).map(x => x.el);
    if (urut.every((el, i) => el === kartu[i])) return;          /* sudah rapi: tidak perlu apa-apa */
    urut.forEach((el, i) => { grid.appendChild(el); el.style.setProperty('--i', i); });
  }

  function cek() {
    if (document.body.dataset.screen !== 'menu') return;
    const g = document.querySelector('#app .menu-grid');
    if (g) susun(g);
  }

  function pasang() {
    const host = document.getElementById('app') || document.body;
    new MutationObserver(cek).observe(host, { childList: true, subtree: true });
    cek();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();

/* =========================================================
   ALUR BELAJAR SISWA di Menu Utama (hanya akun siswa; akun guru tidak berubah).
   - Kartu inti diberi nomor 1-8 mengikuti urutan belajar.
   - Kartu giliran berikutnya berdenyut dan diberi label "Mulai di sini" / "Lanjut di sini".
   - Kartu yang sudah pernah dibuka diberi centang hijau, lalu sorotan pindah ke langkah berikutnya.
   - Setelah langkah 1-8 selesai, sorotan pindah ke Game ("Ayo berlatih").
   - Gelembung sambutan muncul sekali per siswa dan teks pemandu di samping ikut menyesuaikan.
   - Hanya petunjuk: semua kartu tetap bisa dibuka kapan saja, urutan tidak dipaksa.
   Kemajuan alur disimpan per nama siswa di perangkat (localStorage 'pp_alur_v1_<nama>').
   Mengubah urutan langkah: edit daftar LANGKAH (nama rute, judul).
   ========================================================= */
(function () {
  'use strict';
  const LANGKAH = [
    ['pendahuluan', 'Kegiatan Pendahuluan'], ['absen', 'Absen Kehadiran'], ['tujuan', 'Tujuan Pembelajaran'],
    ['video', 'Video Animasi'], ['materi_hub', 'Materi Pembelajaran'], ['buku', 'Buku Digital'],
    ['eksplorasi', 'Eksplorasi Pythagoras'], ['peta', 'Peta Petualangan']
  ];
  const LATIHAN = ['games', 'kuis', 'refleksi', 'nilai'];
  const RUTE = LANGKAH.map(x => x[0]);

  const siswa = () => { const d = window.PPStore && PPStore.data; return !!(d && d.avatar && !(window.PP && PP.AV_GURU && PP.AV_GURU[d.avatar])); };
  const kunci = () => 'pp_alur_v1_' + String((window.PPStore && PPStore.data && PPStore.data.name) || '').trim().toLowerCase().slice(0, 40);
  const muat = () => { try { const o = JSON.parse(localStorage.getItem(kunci()) || '{}'); return { buka: Array.isArray(o.buka) ? o.buka : [], intro: !!o.intro }; } catch (e) { return { buka: [], intro: false }; } };
  const simpan = o => { try { localStorage.setItem(kunci(), JSON.stringify(o)); } catch (e) { } };

  /* ---- gaya ---- */
  const st = document.createElement('style'); st.id = 'alur-css';
  st.textContent = `
.menu-card.alur-step,.menu-card.alur-latihan{position:relative}
.alur-no{position:absolute;top:6px;left:6px;z-index:3;min-width:26px;height:26px;padding:0 6px;box-sizing:border-box;border-radius:13px;background:#5e3716;color:#fff3c4;font:800 15px/22px 'Nunito',system-ui,sans-serif;text-align:center;border:2px solid #fff3c4;box-shadow:0 2px 0 rgba(0,0,0,.25);pointer-events:none}
.alur-done .alur-no{background:#2e9b3a;color:transparent}
.alur-done .alur-no::after{content:'\\2713';position:absolute;inset:0;color:#fff;font-size:15px;line-height:22px}
.alur-tag{position:absolute;top:6px;right:6px;z-index:3;padding:3px 9px;border-radius:999px;background:#ffd34d;color:#5e3716;font:800 12px/1.2 'Nunito',system-ui,sans-serif;border:2px solid #5e3716;box-shadow:0 2px 0 rgba(0,0,0,.25);pointer-events:none;white-space:nowrap}
.alur-tag.kecil{background:rgba(255,255,255,.88);border-color:rgba(94,55,22,.45);font-weight:700;font-size:11px;box-shadow:none}
.menu-card.alur-now{outline:4px solid #ffd34d;outline-offset:-3px;z-index:2;animation:alurDenyut 1.4s ease-in-out infinite}
.alur-now .alur-tag{animation:alurLompat 1s ease-in-out infinite}
@keyframes alurDenyut{0%,100%{box-shadow:0 0 0 0 rgba(255,211,77,.9),0 0 16px 2px rgba(255,211,77,.7);transform:scale(1)}50%{box-shadow:0 0 0 8px rgba(255,211,77,0),0 0 26px 6px rgba(255,211,77,.95);transform:scale(1.035)}}
@keyframes alurLompat{50%{transform:translateY(-3px)}}
@media (prefers-reduced-motion:reduce){.menu-card.alur-now,.alur-now .alur-tag{animation:none}}`;
  document.head.appendChild(st);

  /* ---- catat kartu yang sudah dibuka (lewat kartu, dock, atau tautan apa pun) ---- */
  function tandai() {
    if (!siswa()) return;
    const r = (location.hash || '').replace(/^#/, '').split('-')[0];
    if (RUTE.indexOf(r) < 0) return;
    const o = muat();
    if (o.buka.indexOf(r) < 0) { o.buka.push(r); simpan(o); }
  }
  window.addEventListener('hashchange', tandai);

  /* ---- pasang nomor, centang, dan sorotan ---- */
  function dekor(grid) {
    const o = muat();
    let giliran = null;
    for (let i = 0; i < RUTE.length; i++) { if (o.buka.indexOf(RUTE[i]) < 0) { giliran = RUTE[i]; break; } }
    const semua = !giliran;

    Array.from(grid.querySelectorAll(':scope > .menu-card')).forEach(el => {
      const r = el.getAttribute('data-go'), i = RUTE.indexOf(r), latihan = LATIHAN.indexOf(r) >= 0;
      if (i < 0 && !latihan) return;
      let tag = el.querySelector(':scope > .alur-tag');
      let teks = '', kecil = false, now = false;

      if (i >= 0) {
        el.classList.add('alur-step');
        let b = el.querySelector(':scope > .alur-no');
        if (!b) { b = document.createElement('span'); b.className = 'alur-no'; b.textContent = String(i + 1); el.appendChild(b); }
        el.classList.toggle('alur-done', o.buka.indexOf(r) >= 0);
        if (r === giliran) { now = true; teks = o.buka.length ? '\u25B6 Lanjut di sini' : '\u25B6 Mulai di sini'; }
      } else {
        el.classList.add('alur-latihan');
        if (semua && r === 'games') { now = true; teks = '\u25B6 Ayo berlatih'; }
        else { teks = 'Latihan'; kecil = true; }
      }
      el.classList.toggle('alur-now', now);
      if (teks) {
        if (!tag) { tag = document.createElement('span'); el.appendChild(tag); }
        const cls = 'alur-tag' + (kecil ? ' kecil' : '');
        if (tag.className !== cls) tag.className = cls;
        if (tag.textContent !== teks) tag.textContent = teks;
      } else if (tag) tag.remove();
    });

    /* teks pemandu di samping menyesuaikan dengan langkah berikutnya */
    const p = document.querySelector('#app .hub-side .guide-bubble p');
    if (p) {
      const nm = (window.PP && PP.nm) ? PP.nm() : '';
      let t;
      if (semua) t = 'Hebat, ' + nm + '! Urutan belajar selesai. Lanjut berlatih di Game, Kuis, dan Program Penilaian.';
      else { const n = RUTE.indexOf(giliran); t = 'Halo, ' + nm + '! Ikuti angka 1 sampai 8. Berikutnya: ' + (n + 1) + '. ' + LANGKAH[n][1] + '.'; }
      if (p.textContent !== t) p.textContent = t;
    }

    /* sambutan sekali per siswa */
    if (!o.intro) {
      o.intro = true; simpan(o);
      setTimeout(function () {
        const m = document.getElementById('modal');
        if (!m || !m.hidden || document.body.dataset.screen !== 'menu') return;
        const esc = (window.PP && PP.esc) ? PP.esc : (s => s);
        PP.ui.modal('<div style="text-align:center;padding:6px 0">' +
          '<div style="width:84px;margin:0 auto 6px">' + PP.img('owl_2', '', 'Hoo-Pytha') + '</div>' +
          '<h3 style="margin:0 0 8px">Selamat datang, ' + esc(PP.nm()) + '!</h3>' +
          '<p class="modal-text">Ikuti kartu bernomor <b>1 sampai 8</b>. Mulai dari kartu yang <b>bersinar</b>. Setelah dibuka, sinarnya pindah ke langkah berikutnya.</p>' +
          '<p class="modal-text small">Kamu tetap boleh membuka fitur lain kapan saja.</p>' +
          '<div class="row center"><button class="btn green" data-close>Siap, mulai!</button></div></div>');
      }, 600);
    }
  }

  function cek() {
    if (document.body.dataset.screen !== 'menu' || !siswa()) return;
    const g = document.querySelector('#app .menu-grid');
    if (g) dekor(g);
  }
  function pasang() {
    const host = document.getElementById('app') || document.body;
    new MutationObserver(cek).observe(host, { childList: true, subtree: true });
    cek();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
})();

/* =========================================================
   LAYAR PROFIL / PENDAFTARAN
   1) Tombol biru "kembali" di HUD (samping judul): sebelumnya tidak berfungsi saat
      pendaftaran karena tujuannya "menu", sedangkan menu terkunci sebelum terdaftar,
      sehingga pengguna dipantulkan kembali ke profil. Sekarang:
        - belum terdaftar  -> kembali ke tampilan awal (MULAI PETUALANGAN)
        - sudah terdaftar  -> kembali ke halaman sebelumnya (perilaku lama)
   2) Pilihan karakter disusun menjadi kisi (5 kolom di layar lebar, 3 di layar sempit)
      sehingga tidak memanjang ke bawah dan tidak ada ruang kosong di sampingnya.
   ========================================================= */
(function () {
  'use strict';
  if (window.PP && PP.acts && typeof PP.acts.back === 'function') {
    const asli = PP.acts.back;
    PP.acts.back = function (a, b) {
      if (!PP.registered()) {
        try { PP.ui.close(); } catch (e) { }
        PP.ctx.afterProfile = null;
        PP.ctx.isGuru = false;
        PP.go('splash');
        return;
      }
      asli.call(this, a, b);
    };
  }

  const st = document.createElement('style'); st.id = 'profil-css';
  st.textContent = `
.reg .av-group,
.reg fieldset.avs:not(:has(.av-group)){display:grid!important;box-sizing:border-box;width:100%!important;max-width:100%!important;align-self:stretch;grid-template-columns:repeat(5,minmax(96px,1fr))!important;gap:10px!important;align-items:stretch;justify-content:stretch}
.reg #pfGForm fieldset.avs{grid-template-columns:repeat(6,minmax(84px,1fr))!important}
.reg .avs .av{width:auto!important;min-width:96px!important;max-width:none!important;margin:0!important;box-sizing:border-box;display:flex!important;flex-direction:column;align-items:center;justify-content:flex-start;padding:6px 6px 8px;writing-mode:horizontal-tb!important;overflow:hidden}
.reg #pfGForm .avs .av{min-width:84px!important}
.reg .avs .av-pic{display:block!important;width:100%!important;height:112px!important;min-height:0!important;max-height:none!important;overflow:hidden}
.reg .avs .av-pic img{width:100%!important;height:100%!important;object-fit:contain;object-position:center bottom}
.reg .avs .av-nm{display:block!important;width:100%;font-size:13px;line-height:1.2;text-align:center;margin-top:4px;white-space:normal;word-break:normal;overflow-wrap:anywhere;writing-mode:horizontal-tb!important}
.reg .av-sec-label{margin:4px 0 6px}
@media (max-width:640px){
  .reg .av-group,.reg fieldset.avs:not(:has(.av-group)){grid-template-columns:repeat(3,minmax(88px,1fr))!important}
  .reg #pfGForm fieldset.avs{grid-template-columns:repeat(3,minmax(88px,1fr))!important}
  .reg .avs .av{min-width:88px!important}
  .reg .avs .av-pic{height:96px!important}
}`;
  document.head.appendChild(st);
})();
