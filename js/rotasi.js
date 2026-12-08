/* =========================================================
   STATION ROTATION — pembagian kelompok, jadwal rotasi, layar kelas (IFP),
   "Stasiun Saya" untuk siswa, nilai per stasiun, templat rencana pembelajaran,
   dan Stasiun 2 Puzzle Fisik (unduh PDF, pembagian tugas, ceklis, nilai ke Rekap Nilai).
   Dimuat SETELAH js/akses_siswa.js (paling akhir). Tidak mengubah berkas lain.
   Data: rooms/{KODE}/rotasi/{kelas}  (lewat PPCloud: Firebase bila diisi, lokal bila tidak)
   Made by Didit Fakhrullah
   ========================================================= */
(function () {
  'use strict';
  if (!window.PP || !PP.screens || !window.PPCloud || !window.PPAbsen) return;

  const C = () => window.PPCloud;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isGuru = () => { try { return !!PP.isTeacher(); } catch (e) { return false; } };
  const needGuru = (f, why) => { try { if (window.PPGuru && !PPGuru.isGuru()) return PPGuru.login(ok => ok && f(), why || 'mengatur Station Rotation'); } catch (e) { } f(); };
  const sameN = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const arr = x => Array.isArray(x) ? x.filter(v => v != null) : Object.keys(x || {}).sort((a, b) => a - b).map(k => x[k]);
  const normK = s => {                              // "VIII A", "8a", "8A" -> "8A"
    const raw = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = raw.match(/^(VIII|VII|IX|7|8|9)([A-J])$/);
    return m ? (({ VII: 7, VIII: 8, IX: 9 })[m[1]] || m[1]) + m[2] : raw;
  };
  const kLabel = k => k ? 'Kelas ' + k.slice(0, 1) + ' ' + k.slice(1) : '';
  const LSK = 'pp_rotasi_kelas';
  const pickKelas = () => {
    let k = ''; try { k = localStorage.getItem(LSK) || ''; } catch (e) { }
    if (isGuru()) { if (!k) { try { k = normK(PPAbsen.data().kelas); } catch (e) { } } }
    else { const p = normK(window.PPStore && PPStore.data && PPStore.data.kelas); if (PPAbsen.KELAS.indexOf(p) >= 0) k = p; }
    return PPAbsen.KELAS.indexOf(k) >= 0 ? k : '';
  };
  const setK = k => { try { localStorage.setItem(LSK, k); } catch (e) { } };
  /* PENTING: elemen #app dipakai ulang oleh semua layar. Pendengar event yang dipasang di sana
     harus dilepas saat layar ditutup, kalau tidak, klik di layar ini ikut memicu kode layar lain. */
  const listen = (bag, el, type, fn) => { el.addEventListener(type, fn); bag.push(() => el.removeEventListener(type, fn)); };
  const unlisten = bag => { while (bag.length) { try { bag.pop()(); } catch (e) { } } };
  const setTitle = t => { const h = document.getElementById('hudTitle'); if (h) h.textContent = t; };

  /* ---------- model data ---------- */
  const JENIS = { o: 'Online mandiri', g: 'Dipimpin guru', k: 'Kolaborasi', p: 'Praktik fisik' };
  const IKON = { o: '💻', g: '👩‍🏫', k: '🤝', p: '🧩' };
  const RUTE = [['', 'Tanpa tombol'], ['peta', 'Peta Petualangan'], ['materi_hub', 'Materi Pembelajaran'], ['buku', 'Buku Digital'], ['kuis', 'Kuis Interaktif'], ['games', 'Game dan Tantangan'], ['jelajah', 'Jelajah Dunia'], ['eksplorasiSlider', 'Eksplorasi Slider'], ['rangka3d', 'Rangka Atap 3D'], ['lkpd', 'LKPD Proyek'], ['misi_mandiri', 'Misi Belajar Mandiri (stasiun 1)'], ['lkpd_detektif', 'LKPD Detektif (kartu)'], ['puzzle_stasiun', 'Puzzle Pythagoras (fisik)']];
  const rLabel = r => (RUTE.filter(x => x[0] === r)[0] || [0, r])[1];
  const DEF_ST = [
    { i: 'A', n: 'Misi Belajar Mandiri', j: 'o', t: 'Kerjakan sendiri: baca materi, tonton video animasi, isi tabel eksplorasi, lalu kuis (target skor 70).', r: 'misi_mandiri' },
    { i: 'B', n: 'Puzzle Pythagoras (fisik)', j: 'p', t: 'Susun puzzle fisik bersama kelompok di meja. Ceklis hasil dan nama anggota di aplikasi.', r: 'puzzle_stasiun' },
    { i: 'C', n: 'LKPD Detektif (kartu)', j: 'k', t: 'Cari jawaban di kartu detektif, lalu isi angkanya di LKPD Detektif. Nilai dihitung otomatis di halaman itu.', r: 'lkpd_detektif' }
  ];
  const KS0 = [{ a: 1, b: 5 }, { a: 6, b: 10 }, { a: 11, b: 14 }];     // set kartu LKPD Detektif (nomor kartu 1-14)
  const newDoc = () => ({ v: 1, dur: 15, st: DEF_ST.map(s => Object.assign({}, s)), g: [], run: { on: false, s: 0, a: 0 }, skor: {}, puz: {}, tj: '', tp: 'Teorema Pythagoras' });
  const norm = d => {                                // Firebase membuang array/objek kosong: pulihkan bentuknya
    d = d || {};
    const o = newDoc();
    o.dur = Math.max(5, Math.min(60, +d.dur || 15));
    const st = arr(d.st).map((s, i) => ({ i: String(s.i || 'ABCDE'[i] || i + 1), n: String(s.n || ''), j: JENIS[s.j] ? s.j : 'o', t: String(s.t || ''), r: String(s.r || '') }));
    if (st.length) o.st = st;
    o.g = arr(d.g).map(g => { const q = { i: String(g.i), n: String(g.n || ''), m: arr(g.m).map(String) }; const sv = parseInt(g.s, 10); if (sv >= 0) q.s = sv; return q; });
    o.det = d.det && typeof d.det === 'object' ? d.det : {};
    o.mis = d.mis && typeof d.mis === 'object' ? d.mis : {};
    o.ks = arr(d.ks).map(x => ({ a: Math.max(1, Math.min(14, parseInt(x.a, 10) || 1)), b: Math.max(1, Math.min(14, parseInt(x.b, 10) || 1)) })).map(x => x.a <= x.b ? x : { a: x.b, b: x.a });
    if (!o.ks.length) o.ks = KS0.map(x => Object.assign({}, x));
    o.run = Object.assign({ on: false, s: 0, a: 0 }, d.run || {}); o.run.on = !!o.run.on; o.run.s = +o.run.s || 0; o.run.a = +o.run.a || 0;
    o.skor = d.skor && typeof d.skor === 'object' ? d.skor : {};
    o.puz = d.puz && typeof d.puz === 'object' ? d.puz : {};
    o.tj = String(d.tj || ''); o.tp = String(d.tp || o.tp);
    return o;
  };
  /* waktu & giliran */
  const durMs = d => d.dur * 60000;
  const elapsed = d => d.run.a + (d.run.on ? Math.max(0, Date.now() - d.run.s) : 0);
  const state = d => {
    const S = d.st.length, tot = S * durMs(d), e = elapsed(d), done = e >= tot;
    return { S, e, done, rd: done ? S - 1 : Math.floor(e / durMs(d)), left: done ? 0 : durMs(d) - (e % durMs(d)), started: d.run.on || d.run.a > 0 };
  };
  const stOf = (d, gi, rd) => d.st[(gi + rd) % d.st.length];
  const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const act = {
    start: d => { d.run = { on: true, s: Date.now(), a: d.run.a }; },
    pause: d => { d.run = { on: false, s: 0, a: elapsed(d) }; },
    reset: d => { d.run = { on: false, s: 0, a: 0 }; },
    next: d => { const x = state(d); d.run = { on: d.run.on, s: d.run.on ? Date.now() : 0, a: Math.min((x.rd + 1) * durMs(d), x.S * durMs(d)) }; },
    prev: d => { const x = state(d); d.run = { on: d.run.on, s: d.run.on ? Date.now() : 0, a: Math.max(0, (x.rd - 1) * durMs(d)) }; }
  };
  const pushRun = (k, d) => C().put('rotasi/' + k + '/run', d.run);
  /* nilai stasiun siswa = rata-rata nilai kelompoknya */
  const stnOf = (d, nama) => {
    if (!d) return '';
    const g = d.g.filter(x => x.m.some(n => sameN(n, nama)))[0]; if (!g) return '';
    const v = Object.values((d.skor && d.skor[g.i]) || {}).map(Number).filter(x => isFinite(x));
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '';
  };
  const cache = {};
  const ensure = async k => { k = normK(k); if (!k) return null; try { const v = await C().get('rotasi/' + k); if (v !== undefined) cache[k] = v ? norm(v) : null; } catch (e) { } return cache[k] || null; };
  const roster = async k => {
    const ros = (await C().get('absen/roster/' + k)) || {};
    return Object.keys(ros).filter(id => ros[id] && typeof ros[id].n === 'string').map(id => ({ n: ros[id].n, o: +ros[id].o || 0 })).sort((a, b) => a.o - b.o || a.n.localeCompare(b.n)).map(x => x.n);
  };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* bel sederhana (tanpa berkas audio) */
  let ac = null;
  const beep = n => {
    try {
      if (window.PPAudio && PPAudio.set && (PPAudio.set.master === false || PPAudio.set.sfxOn === false)) return;
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      let t = ac.currentTime;
      for (let i = 0; i < (n || 3); i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = i % 2 ? 880 : 660; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.4); t += 0.45; }
    } catch (e) { }
  };

  /* ---------- gaya ---------- */
  const st = document.createElement('style');
  st.textContent = `.rt{display:flex;flex-direction:column;gap:10px}.rt h3{margin:0;font-size:1.05rem}.rt-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
  .rt-g{border:3px solid #3b2314;border-radius:14px;background:#fff8e0;padding:8px 10px;color:#3b2314}.rt-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .rt-chip{min-height:44px;padding:6px 12px;border:2px solid #3b2314;border-radius:999px;background:#fff;color:#3b2314;font:800 14px Nunito,sans-serif;cursor:pointer}
  .rt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
  .rt-card{border:3px solid #3b2314;border-radius:14px;background:#fff8e0;padding:10px;color:#3b2314}.rt-card label{display:block;font-weight:800;font-size:.8rem;margin:6px 0 2px}
  .rt-card input,.rt-card select,.rt-card textarea,.rt-in{width:100%;min-height:44px;padding:6px 8px;border:2px solid #3b2314;border-radius:10px;font:700 14px Nunito,sans-serif;background:#fff;color:#3b2314}
  .rt-card textarea{min-height:70px}.rt-tb{border-collapse:collapse;width:100%;font-size:.85rem;color:#3b2314}.rt-tb th,.rt-tb td{border:2px solid #3b2314;padding:6px;text-align:left;background:#fffdf3}.rt-tb th{background:#f3d994}
  .rt-tb input{width:70px;min-height:40px;border:2px solid #3b2314;border-radius:8px;padding:4px;font:800 14px Nunito,sans-serif}
  .rt-scroll{overflow-x:auto}.rt-pre{white-space:pre-wrap;background:#fffdf3;border:2px solid #3b2314;border-radius:10px;padding:10px;font:600 13px/1.5 Nunito,sans-serif;color:#3b2314;max-height:46vh;overflow:auto}
  .rt-time{font:900 clamp(3rem,13vw,8rem)/1 Nunito,sans-serif;text-align:center;color:#3b2314}.rt-sub{text-align:center;font-weight:800;font-size:clamp(1rem,2.6vw,1.6rem);color:#3b2314}
  .rt-big .rt-grid{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}.rt-stn{display:flex;gap:10px;align-items:center;margin:6px 0}.rt-stn b{font-size:clamp(1rem,2.2vw,1.5rem)}.rt-ic{font-size:2rem}
  .rt-fl{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(20,10,0,.82);color:#ffd34d;font:900 clamp(2rem,9vw,6rem) Nunito,sans-serif;text-align:center;padding:20px}
  .rt-step{display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:10px;font-weight:700;color:#3b2314}.rt-step.on{background:#ffd34d;font-weight:900}.rt-step.dn{opacity:.55}
  .rt-note{font-size:.82rem;color:#5a3a1b;margin:0}`;
  document.head.appendChild(st);

  /* ---------- gaya tambahan: tampilan HP dan IFP untuk layar Stasiun 1, 2, 3 ---------- */
  const st2 = document.createElement('style');
  st2.textContent = `.pp-st.wrap.narrow{max-width:780px}.pp-st .rt-card{padding:12px}.pp-st .rt-chips{gap:8px}
  .pp-st .rt-tb th:first-child,.pp-st .rt-tb td:first-child{position:sticky;left:0;z-index:1}
  .hub-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:14px 0}
  .hub-btn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:clamp(110px,24vh,230px);padding:12px 10px;border:3px solid #4a2a1d;border-radius:18px;background:linear-gradient(#ff9bb8,#e0507d);color:#fff;cursor:pointer;font-family:inherit;box-shadow:0 5px 0 #9c2f55;text-shadow:0 1px 2px rgba(0,0,0,.35);text-align:center}
  .hub-btn:active{transform:translateY(3px);box-shadow:0 2px 0 #9c2f55}
  .hub-ic{font-size:clamp(2rem,6.5vh,4.2rem);line-height:1}.hub-tx{display:flex;flex-direction:column;align-items:center;gap:4px}
  .hub-t{font-size:clamp(1.1rem,3vh,2.1rem);font-weight:800}.hub-d{font-size:clamp(.8rem,1.9vh,1.3rem);font-weight:600;line-height:1.3}
  .ks-sel{max-width:260px}
  @media (max-width:640px){
    .hub-grid{grid-template-columns:1fr;gap:10px;margin:10px 0}
    .hub-btn{flex-direction:row;justify-content:flex-start;gap:14px;min-height:84px;padding:10px 14px;text-align:left}.hub-tx{align-items:flex-start}
    .pp-st .rt-row{flex-direction:column;align-items:stretch}.pp-st .rt-row .btn{width:100%}
    .pp-st .rt-card{padding:9px}.pp-st .rt-tb{font-size:.8rem}.pp-st .rt-tb th,.pp-st .rt-tb td{padding:5px}.pp-st .rt-tb input{width:62px}
    .ks-sel{max-width:none}
  }
  @media (max-height:520px) and (min-aspect-ratio:3/2){.hub-btn{min-height:90px}.hub-d{display:none}}
  @media (min-width:1400px){
    .pp-st.wrap.narrow{max-width:min(1280px,94vw)}.pp-st .panel{font-size:1.3rem}.pp-st .h-title{font-size:2.1rem}
    .pp-st .btn{min-height:62px;font-size:1.25rem;padding:8px 22px}.pp-st .rt-chip{min-height:58px;font-size:1.1rem;padding:8px 18px}
    .pp-st .rt-card input,.pp-st .rt-card select,.pp-st .rt-in{min-height:58px;font-size:1.15rem}
    .pp-st .rt-tb{font-size:1.1rem}.pp-st .rt-tb th,.pp-st .rt-tb td{padding:10px}.pp-st .rt-tb input{width:100px;min-height:52px;font-size:1.1rem}
    .pp-st .rt-note,.pp-st .small{font-size:1rem}.rt-big .rt-card{padding:18px}.rt-big .rt-card .small{font-size:1.2rem}
  }
  .scan-ov{position:fixed;inset:0;z-index:100000;background:#0b0b0f;color:#fff;display:flex;flex-direction:column;font-family:inherit}
  .scan-top{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;padding-top:max(10px,env(safe-area-inset-top))}.scan-top b{font-size:1.2rem}
  .scan-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#000}.scan-stage video{width:100%;height:100%;object-fit:cover}
  .scan-frame{position:absolute;width:min(72vw,56vh,440px);aspect-ratio:1;border:4px solid #7ed36b;border-radius:20px;box-shadow:0 0 0 9999px rgba(0,0,0,.5);pointer-events:none}
  .scan-msg{position:absolute;left:12px;right:12px;bottom:14px;text-align:center;padding:10px 14px;border-radius:14px;background:rgba(0,0,0,.6);font-weight:700;line-height:1.35}
  .scan-res{padding:12px 14px;background:#1b1a22;border-top:3px solid #ffd34d;max-height:46vh;overflow:auto}.scan-lab{margin:0 0 4px;color:#ffd34d;font-weight:800}
  .scan-txt{background:#0b0b0f;border-radius:12px;padding:10px 12px;word-break:break-all;font-size:1.05rem;line-height:1.4;user-select:text}
  .scan-warn{margin:8px 0 0;color:#ffb4a8;font-weight:700;font-size:.92rem}.scan-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px}
  .scan-bar{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:12px 14px;padding-bottom:max(12px,env(safe-area-inset-bottom))}
  .scan-btn{display:inline-flex;align-items:center;justify-content:center;min-height:50px;padding:0 18px;border-radius:14px;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:#fff;font:inherit;font-weight:800;cursor:pointer}
  .scan-btn:active{transform:translateY(2px)}.scan-go{background:#2e8b3a;border-color:#7ed36b}
  @media (max-width:640px){.scan-row .scan-btn,.scan-bar .scan-btn{flex:1 1 44%}}
  @media (min-width:1400px){.scan-btn{min-height:68px;font-size:1.3rem;padding:0 28px}.scan-top b{font-size:1.8rem}.scan-msg{font-size:1.3rem}.scan-txt{font-size:1.4rem}}
  `;
  document.head.appendChild(st2);


  /* =====================================================
     GURU: pengatur Station Rotation
     ===================================================== */
  PP.screens.rotasi = function () {
    let k = pickKelas(), d = null, names = [], tab = 'kel', tmr = 0, tk = 0, unG = null, root = null, fail = false; const bag = [];
    const $ = s => root && root.querySelector(s);
    const saveDoc = () => { const o = Object.assign({}, d); delete o.puz; delete o.det; delete o.mis; return C().patch('rotasi/' + k, o); };   // PATCH: data puzzle siswa (puz) tidak ikut tertimpa
    const saveSoon = () => { clearTimeout(tmr); tmr = setTimeout(async () => { const ok = await saveDoc(); const s = $('#rtSv'); if (s) s.textContent = ok ? 'Tersimpan ✓' : 'Belum tersimpan, coba lagi'; }, 500); };
    const unassigned = () => names.filter(n => !d.g.some(g => g.m.some(m => sameN(m, n))));

    const ksPanel = () => `<div class="rt-card" style="margin-top:12px"><b>🕵️ Set kartu LKPD Detektif</b>
      <p class="rt-note" style="margin:4px 0 8px">Tiap kelompok mengerjakan satu set kartu (nomor kartu 1 sampai 14). Kelompok yang lebih banyak dari set akan memakai set secara bergiliran. Pengaturan ini langsung dipakai halaman LKPD Detektif.</p>
      ${d.ks.map((x, i) => `<div class="rt-row" style="margin:4px 0">Set ${i + 1}: kartu # <input class="rt-in" type="number" min="1" max="14" data-ks="${i}|a" value="${x.a}" style="width:72px"> sampai # <input class="rt-in" type="number" min="1" max="14" data-ks="${i}|b" value="${x.b}" style="width:72px">${d.ks.length > 1 ? `<button class="btn sm" data-rt="ksdel" data-i="${i}">Hapus</button>` : ''}</div>`).join('')}
      <div class="rt-row" style="margin:6px 0"><button class="btn" data-rt="ksadd">＋ Tambah set kartu</button></div>
      ${d.g.length ? `<b style="display:block;margin-top:8px">Set untuk tiap kelompok</b>${d.g.map((g, gi) => `<div class="rt-row" style="margin:4px 0"><span style="min-width:110px">${esc(g.n)}</span><select class="rt-in ks-sel" data-gs="${gi}">${d.ks.map((x, i) => `<option value="${i}" ${detSetOf(d, gi) === i ? 'selected' : ''}>Set ${i + 1} (#${x.a} sampai #${x.b})</option>`).join('')}</select></div>`).join('')}` : '<p class="rt-note">Bagi kelompok dulu untuk mengatur set tiap kelompok.</p>'}</div>`;
    const tabKelBase = () => {
      const un = unassigned(), gn = d.g.length || d.st.length;
      return `<div class="rt-row"><label class="ab-f">Jumlah kelompok<input class="rt-in" type="number" id="rtGn" min="2" max="12" value="${gn}" style="width:90px"></label><button class="btn green" data-rt="auto">Bagi otomatis (acak)</button></div>
        <p class="rt-note">${names.length} siswa dari daftar absen ${esc(kLabel(k))}. Ketuk nama untuk memindahkannya ke kelompok berikutnya. Membagi ulang otomatis menghapus nilai stasiun yang sudah diisi.</p>
        ${names.length ? '' : '<p class="err">Daftar siswa kelas ini kosong. Isi dulu di Absen Kehadiran, tab Absen Manual.</p>'}
        <div class="rt-grid">${d.g.map((g, gi) => `<div class="rt-g"><b>${esc(g.n)}</b> (${g.m.length})<div class="rt-chips">${g.m.map((n, i) => `<button class="rt-chip" data-mv="${gi}|${i}">${esc(n)}</button>`).join('') || '<span class="small">Kosong</span>'}</div></div>`).join('')}
        ${un.length ? `<div class="rt-g"><b>Belum dapat kelompok (${un.length})</b><div class="rt-chips">${un.map((n, i) => `<button class="rt-chip" data-un="${i}">${esc(n)}</button>`).join('')}</div></div>` : ''}</div>`;
    };
    const tabSta = () => `<div class="rt-row"><label class="ab-f">Jumlah stasiun<select class="rt-in" id="rtSc" style="width:100px">${[2, 3, 4, 5].map(n => `<option ${n === d.st.length ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <p class="rt-note">Idealnya jumlah kelompok sama dengan jumlah stasiun${d.g.length && d.g.length !== d.st.length ? ' (sekarang ' + d.g.length + ' kelompok, ' + d.st.length + ' stasiun)' : ''}. Satu stasiun online, satu dipimpin guru, satu kolaborasi.</p>
      <div class="rt-grid">${d.st.map((s, i) => `<div class="rt-card"><b>Stasiun ${esc(s.i)}</b>
        <label>Nama</label><input data-f="st|${i}|n" maxlength="40" value="${esc(s.n)}">
        <label>Jenis</label><select data-f="st|${i}|j">${Object.keys(JENIS).map(j => `<option value="${j}" ${j === s.j ? 'selected' : ''}>${IKON[j]} ${JENIS[j]}</option>`).join('')}</select>
        <label>Tugas siswa</label><textarea data-f="st|${i}|t" maxlength="200">${esc(s.t)}</textarea>
        <label>Tombol langsung ke</label><select data-f="st|${i}|r">${RUTE.map(r => `<option value="${r[0]}" ${r[0] === s.r ? 'selected' : ''}>${r[1]}</option>`).join('')}</select>${s.j === 'o' && s.r !== 'misi_mandiri' ? `<button class="btn gold sm" style="margin:8px 8px 0 0" data-rt="msset" data-i="${i}">📖 Jadikan misi belajar mandiri</button>` : ''}${s.r !== 'puzzle_stasiun' ? `<button class="btn gold sm" style="margin-top:8px" data-rt="pzset" data-i="${i}">🧩 Jadikan stasiun puzzle fisik</button>` : ''}</div>`).join('')}</div>`;
    const tabJad = () => {
      const rounds = d.st.map((_, i) => i);
      return `<div class="rt-row"><label class="ab-f">Lama tiap rotasi (menit)<input class="rt-in" type="number" id="rtDur" min="5" max="60" value="${d.dur}" style="width:110px"></label>
        <button class="btn green" data-rt="start">▶ Mulai</button><button class="btn" data-rt="pause">⏸ Jeda</button><button class="btn blue" data-rt="next">⏭ Rotasi berikutnya</button><button class="btn" data-rt="reset">↺ Ulang</button></div>
        <div class="rt-g"><b id="rtJs"></b> · <b id="rtJt" style="font-size:1.4rem"></b></div>
        <div class="rt-row"><button class="btn gold" data-rt="layar">🖥️ Buka layar kelas (IFP)</button></div>
        ${d.g.length ? `<div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th>${rounds.map(r => `<th>Rotasi ${r + 1}</th>`).join('')}</tr></thead><tbody>${d.g.map((g, gi) => `<tr><th>${esc(g.n)}</th>${rounds.map(r => { const s = stOf(d, gi, r); return `<td>${esc(s.i)} · ${esc(s.n)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="err">Bagi kelompok dulu di tab Kelompok.</p>'}`;
    };
    const avg = gid => { const v = d.st.map(s => (d.skor[gid] || {})[s.i]).filter(x => x !== undefined && x !== '' && isFinite(x)).map(Number); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; };
    const tabNil = () => d.g.length ? `<p class="rt-note">Isi nilai 0 sampai 100 untuk tiap kelompok di tiap stasiun (hasil LKPD, pengamatan di stasiun guru, dan seterusnya). Rata-ratanya muncul di Rekap Nilai, kolom Nilai Stasiun.${d.st.some(s => s.r === 'puzzle_stasiun') ? ' Nilai stasiun Puzzle terisi otomatis dari ceklis siswa (boleh diubah di sini).' : ''}${d.st.some(s => s.r === 'lkpd_detektif') ? ' Nilai stasiun LKPD Detektif terisi otomatis dari halaman LKPD Detektif.' : ''}${d.st.some(s => s.r === 'misi_mandiri') ? ' Nilai stasiun Misi Mandiri terisi otomatis dari baca, video, eksplorasi, dan kuis siswa.' : ''}</p>
      <div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th>${d.st.map(s => `<th>${esc(s.i)} · ${esc(s.n)}</th>`).join('')}<th>Rata-rata</th></tr></thead><tbody>${d.g.map(g => `<tr><th>${esc(g.n)}</th>${d.st.map(s => `<td><input type="number" min="0" max="100" data-sk="${esc(g.i)}|${esc(s.i)}" value="${esc((d.skor[g.i] || {})[s.i] == null ? '' : d.skor[g.i][s.i])}" aria-label="Nilai ${esc(g.n)} stasiun ${esc(s.i)}"></td>`).join('')}<td data-avg="${esc(g.i)}"><b>${avg(g.i)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="err">Bagi kelompok dulu di tab Kelompok.</p>';
    const tplText = () => {
      const S = d.st.length, tot = S * d.dur, lines = [];
      lines.push('RENCANA PEMBELAJARAN: STATION ROTATION', '', 'Mata pelajaran : Matematika', 'Kelas          : ' + kLabel(k), 'Topik          : ' + (d.tp || '-'), 'Model          : Station Rotation (' + S + ' stasiun x ' + d.dur + ' menit)', 'Alokasi waktu  : ' + (tot + 20) + ' menit (pembukaan 10, rotasi ' + tot + ', penutup 10)', '', 'TUJUAN PEMBELAJARAN', d.tj || '(isi tujuan pembelajaran)', '', 'LANGKAH PEMBELAJARAN', '1. Pembukaan (10 menit): salam, apersepsi, pembagian kelompok, penjelasan aturan rotasi dan tanda bel.', '2. Kegiatan inti, rotasi stasiun (' + tot + ' menit):');
      d.st.forEach((_, r) => { lines.push('   Rotasi ' + (r + 1) + ' (' + d.dur + ' menit)'); d.g.forEach((g, gi) => { const s = stOf(d, gi, r); lines.push('     ' + g.n + ' -> Stasiun ' + s.i + ' ' + s.n + ' (' + JENIS[s.j] + '). ' + s.t); }); });
      lines.push('3. Penutup (10 menit): refleksi (menu Refleksi), tiket keluar berupa kuis singkat, penyimpulan bersama.', '', 'PENILAIAN');
      d.st.forEach(s => lines.push('- Stasiun ' + s.i + ' ' + s.n + ': ' + (s.j === 'p' ? 'ceklis puzzle fisik di aplikasi (otomatis ke Rekap Nilai)' : s.j === 'o' ? (s.r === 'misi_mandiri' ? 'nilai misi mandiri otomatis (baca 10, video 10, eksplorasi 20, kuis 60%)' : 'nilai kuis dan game tercatat di aplikasi; guru mengisi nilai stasiun') : s.j === 'g' ? 'pengamatan dan tanya jawab oleh guru' : 'rubrik hasil kerja kelompok (LKPD)')));
      lines.push('Nilai stasiun dicatat guru di Station Rotation, tab Nilai, dan muncul di Rekap Nilai (kolom Nilai Stasiun).');
      return lines.join('\n');
    };
    const tabTpl = () => `<label class="ab-f">Topik<input class="rt-in" data-f="tp" maxlength="80" value="${esc(d.tp)}"></label>
      <label class="ab-f">Tujuan pembelajaran<textarea class="rt-in" data-f="tj" rows="4" maxlength="600" placeholder="Tulis tujuan pembelajaran, satu per baris">${esc(d.tj)}</textarea></label>
      <div class="rt-row"><button class="btn green" data-rt="copy">Salin teks</button><button class="btn blue" data-rt="doc">Unduh Word (.doc)</button></div>
      <pre class="rt-pre" id="rtOut">${esc(tplText())}</pre>`;
    const tabKel = () => tabKelBase() + ksPanel();
    const body = () => tab === 'kel' ? tabKel() : tab === 'sta' ? tabSta() : tab === 'jad' ? tabJad() : tab === 'nil' ? tabNil() : tabTpl();
    const tickUI = () => {
      const js = $('#rtJs'), jt = $('#rtJt'); if (!js || !d) return; const x = state(d);
      js.textContent = !x.started ? 'Belum dimulai' : x.done ? 'Selesai' : (d.run.on ? 'Berjalan' : 'Dijeda') + ' · Rotasi ' + (x.rd + 1) + ' dari ' + x.S; jt.textContent = fmt(x.left);
    };
    const draw = () => {
      clearInterval(tk);
      const el = $('#rtHub'); if (!el) return;
      if (window.PPGuru && !PPGuru.isGuru()) { el.innerHTML = '<div class="rk-lock" style="text-align:center"><h3>Khusus Guru</h3><p class="small">Station Rotation diatur oleh guru.</p><button class="btn green" data-rt="login">Masuk Guru</button></div>'; return; }
      el.innerHTML = `<div class="ab-head"><div><h2 class="h-title" style="margin:0">Station Rotation</h2><p class="small" style="margin:0">Kelompok, jadwal, dan waktu rotasi. <span id="rtSv"></span></p></div></div>
        <label class="ab-f">Kelas<select class="rt-in" id="rtK"><option value="">— pilih kelas —</option>${PPAbsen.KELAS.map(c => `<option value="${c}" ${c === k ? 'selected' : ''}>${esc(kLabel(c))}</option>`).join('')}</select></label>
        ${!k ? '<p class="small">Pilih kelas untuk mulai.</p>' : fail ? '<p class="err">Data belum bisa dimuat. Periksa koneksi.</p><button class="btn" data-rt="reload">Coba lagi</button>' : !d ? '<p class="small">Memuat…</p>' : `
        <div class="ab-tabs">${[['kel', 'Kelompok'], ['sta', 'Stasiun'], ['jad', 'Jadwal'], ['nil', 'Nilai'], ['tpl', 'Templat']].map(t => `<button class="ab-tab ${t[0] === tab ? 'on' : ''}" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div>
        <div class="rt scrollbox" id="rtBody">${body()}</div>`}`;
      if (d && tab === 'jad') { tickUI(); tk = setInterval(tickUI, 500); }
    };
    const load = async () => {
      fail = false; d = null; draw(); if (!k) return;
      const v = await C().get('rotasi/' + k);
      if (v === undefined) { fail = true; draw(); return; }
      d = norm(v); if (!d.g.length) names = []; names = await roster(k); draw();
    };
    const auto = n => {
      n = Math.max(2, Math.min(12, +n || 3)); const sh = shuffle(names);
      d.g = Array.from({ length: n }, (_, i) => ({ i: 'g' + (i + 1), n: 'Kelompok ' + (i + 1), m: [] }));
      sh.forEach((nm, i) => d.g[i % n].m.push(nm)); d.skor = {}; d.puz = {}; d.det = {}; d.mis = {}; C().del('rotasi/' + k + '/mis'); C().del('rotasi/' + k + '/skor'); C().del('rotasi/' + k + '/puz'); C().del('rotasi/' + k + '/det'); saveDoc(); draw();
    };
    return {
      html: '<div class="wrap narrowish"><div class="panel fill pad ab scrollbox" id="rtHub"></div></div>',
      unmount() { clearInterval(tk); clearTimeout(tmr); unG && unG(); unlisten(bag); root = null; },
      mount(r) {
        root = r; setTitle('Station Rotation');
        try { unG = PPGuru.onChange(() => { if (!d) load(); else draw(); }); } catch (e) { }
        listen(bag, r, 'click', e => {
          const b = e.target.closest('[data-tab],[data-mv],[data-un],[data-rt]'); if (!b) return;
          if (b.dataset.tab) { tab = b.dataset.tab; draw(); return; }
          if (!d && (b.dataset.mv || b.dataset.un)) return;
          if (b.dataset.mv) { const [gi, i] = b.dataset.mv.split('|').map(Number), nm = d.g[gi].m.splice(i, 1)[0]; d.g[(gi + 1) % d.g.length].m.push(nm); saveSoon(); draw(); return; }
          if (b.dataset.un) { const nm = unassigned()[+b.dataset.un]; if (nm && d.g.length) { d.g[0].m.push(nm); saveSoon(); draw(); } else PP.ui.toast('Bagi kelompok dulu.'); return; }
          const a = b.dataset.rt;
          if (!d && a !== 'login' && a !== 'reload') return;
          if (a === 'login') needGuru(draw);
          else if (a === 'reload') load();
          else if (a === 'auto') { if (!names.length) return PP.ui.toast('Daftar siswa kosong.'); auto($('#rtGn').value); }
          else if (act[a]) { if (!d.g.length && a === 'start') return PP.ui.toast('Bagi kelompok dulu.'); beep(1); act[a](d); pushRun(k, d); tickUI(); }
          else if (a === 'msset') { const i = +b.dataset.i; if (d.st[i]) { Object.assign(d.st[i], { n: 'Misi Belajar Mandiri', j: 'o', t: 'Kerjakan sendiri: baca materi, tonton video animasi, isi tabel eksplorasi, lalu kuis (target skor 70).', r: 'misi_mandiri' }); saveSoon(); draw(); PP.ui.toast('Stasiun ' + d.st[i].i + ' sekarang misi belajar mandiri.'); } }
          else if (a === 'ksadd') { d.ks.push({ a: 1, b: 5 }); saveSoon(); draw(); }
          else if (a === 'ksdel') { const i = +b.dataset.i; if (d.ks.length > 1) { d.ks.splice(i, 1); d.g.forEach(g => { if (g.s >= d.ks.length) delete g.s; else if (g.s > i) g.s--; }); saveSoon(); draw(); } }
          else if (a === 'pzset') { const i = +b.dataset.i; if (d.st[i]) { Object.assign(d.st[i], { n: 'Puzzle Pythagoras (fisik)', j: 'p', t: 'Susun puzzle fisik bersama kelompok di meja. Ceklis hasil dan nama anggota di aplikasi.', r: 'puzzle_stasiun' }); saveSoon(); draw(); PP.ui.toast('Stasiun ' + d.st[i].i + ' sekarang puzzle fisik.'); } }
          else if (a === 'layar') { setK(k); PP.go('rotasi-layar'); }
          else if (a === 'copy') { const t = tplText(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => PP.ui.toast('Teks disalin.'), () => PP.ui.modal('<h3>Salin teks</h3><textarea class="csvbox" readonly rows="10">' + esc(t) + '</textarea><div class="row end"><button class="btn" data-close>Tutup</button></div>')); }
          else if (a === 'doc') { const h = '<html><head><meta charset="utf-8"></head><body><div style="white-space:pre-wrap;font-family:Arial;font-size:11pt">' + esc(tplText()) + '</div></body></html>'; const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + h], { type: 'application/msword' })); l.download = 'rencana_station_rotation_' + k + '.doc'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 3000); }
        });
        listen(bag, r, 'change', e => {
          const t = e.target;
          if (t.id === 'rtK') { k = t.value; if (k) setK(k); load(); }
          else if (t.id === 'rtSc') { const n = +t.value; while (d.st.length < n) { const i = d.st.length; d.st.push({ i: 'ABCDE'[i], n: 'Stasiun ' + 'ABCDE'[i], j: 'o', t: '', r: '' }); } d.st.length = n; saveSoon(); draw(); }
          else if (t.dataset.ks) { const p = t.dataset.ks.split('|'), x = d.ks[+p[0]]; if (x) { x[p[1]] = Math.max(1, Math.min(14, parseInt(t.value, 10) || 1)); if (x.a > x.b) { if (p[1] === 'a') x.b = x.a; else x.a = x.b; } saveSoon(); draw(); } }
          else if (t.dataset.gs) { const g = d.g[+t.dataset.gs]; if (g) { g.s = +t.value; saveSoon(); draw(); } }
          else if (t.id === 'rtDur') { d.dur = Math.max(5, Math.min(60, +t.value || 15)); t.value = d.dur; saveSoon(); }
        });
        listen(bag, r, 'input', e => {
          const t = e.target;
          if (t.dataset.f) { const p = t.dataset.f.split('|'); if (p[0] === 'st') d.st[+p[1]][p[2]] = t.value; else d[p[0]] = t.value; saveSoon(); if (tab === 'tpl') { const o = $('#rtOut'); if (o) o.textContent = tplText(); } }
          else if (t.dataset.sk) {
            const [gid, sid] = t.dataset.sk.split('|'); let v = t.value === '' ? null : Math.max(0, Math.min(100, Math.round(+t.value)));
            d.skor[gid] = d.skor[gid] || {}; if (v === null) delete d.skor[gid][sid]; else d.skor[gid][sid] = v;
            C().put('rotasi/' + k + '/skor/' + gid + '/' + sid, v); const c = $('[data-avg="' + gid + '"]'); if (c) c.innerHTML = '<b>' + avg(gid) + '</b>';
          }
        });
        load();
      }
    };
  };

  /* =====================================================
     LAYAR KELAS (IFP): hitung mundur + tabel kelompok ke stasiun
     ===================================================== */
  PP.screens['rotasi-layar'] = function () {
    let k = pickKelas(), d = null, stop = null, iv = 0, last = -2, root = null; const bag = [];
    const $ = s => root && root.querySelector(s);
    const flash = txt => { const f = document.createElement('div'); f.className = 'rt-fl'; f.textContent = txt; f.onclick = () => f.remove(); document.body.appendChild(f); setTimeout(() => f.remove(), 7000); };
    const ctl = () => isGuru() ? `<button class="btn green sm" data-rt="start">▶ Mulai</button><button class="btn sm" data-rt="pause">⏸ Jeda</button><button class="btn blue sm" data-rt="next">⏭ Berikutnya</button><button class="btn sm" data-rt="reset">↺ Ulang</button><button class="btn gold sm" data-rt="full">⛶ Layar penuh</button>` : '';
    const grid = () => {
      const x = state(d), g = $('#rtGrid'); if (!g) return;
      g.innerHTML = d.g.map((gr, gi) => { const s = stOf(d, gi, x.rd), nx = x.rd < x.S - 1 ? stOf(d, gi, x.rd + 1) : null;
        return `<div class="rt-card"><b style="font-size:1.2rem">${esc(gr.n)}</b><div class="rt-stn"><span class="rt-ic">${IKON[s.j]}</span><b>Stasiun ${esc(s.i)}: ${esc(s.n)}</b></div><div class="small">${esc(gr.m.slice(0, 8).join(', '))}${gr.m.length > 8 ? '…' : ''}</div>${nx && x.started && !x.done ? `<div class="small" style="margin-top:6px"><b>Berikutnya:</b> Stasiun ${esc(nx.i)} ${esc(nx.n)}</div>` : ''}</div>`; }).join('');
    };
    const tick = () => {
      if (!d || !root) return; const x = state(d);
      const tT = $('#rtT'), tS = $('#rtSub'), tB = $('#rtBar'); if (!tT || !tS || !tB) return;
      tT.textContent = fmt(x.left);
      tS.textContent = !x.started ? 'Menunggu guru menekan Mulai' : x.done ? 'Selesai. Terima kasih!' : (d.run.on ? '' : 'Dijeda · ') + 'Rotasi ' + (x.rd + 1) + ' dari ' + x.S;
      tB.style.width = (x.started ? Math.min(100, x.e / (x.S * durMs(d)) * 100) : 0) + '%';
      const key = x.started ? (x.done ? 'done' : x.rd) : -1;
      if (key !== last) { if (last !== -2 && x.started) { beep(3); flash(x.done ? 'SELESAI!' : 'PINDAH STASIUN!'); } last = key; grid(); }
    };
    const watch = () => { stop && stop(); stop = null; if (!k) return; stop = C().watch('rotasi/' + k, v => { d = norm(v); cache[k] = d; const t = $('#rtLk'); if (t) t.textContent = kLabel(k); if (!d.g.length) { const g = $('#rtGrid'); if (g) g.innerHTML = '<p class="err">Guru belum membagi kelompok.</p>'; } else { last = last === -2 ? -2 : last; grid(); } tick(); }, 2000); };
    return {
      html: '<div class="wrap wide"><div class="panel fill pad rt rt-big scrollbox" id="rtL"></div></div>',
      unmount() { stop && stop(); clearInterval(iv); unlisten(bag); root = null; },
      mount(r) {
        root = r; setTitle('Layar Station Rotation');
        const sel = isGuru() ? `<select class="rt-in" id="rtK" style="width:auto"><option value="">— kelas —</option>${PPAbsen.KELAS.map(c => `<option value="${c}" ${c === k ? 'selected' : ''}>${esc(kLabel(c))}</option>`).join('')}</select>` : '';
        $('#rtL').innerHTML = `<div class="rt-row" style="justify-content:space-between"><div><h2 class="h-title" style="margin:0">Station Rotation</h2><p class="small" style="margin:0" id="rtLk">${esc(kLabel(k))}</p></div><div class="rt-row">${sel}${ctl()}<button class="btn sm" data-go="${isGuru() ? 'rotasi' : 'menu'}">Kembali</button></div></div>
          <div class="rt-time" id="rtT">00:00</div><div class="rt-sub" id="rtSub">Memuat…</div><div class="bar"><i id="rtBar"></i></div><div class="rt-grid" id="rtGrid"></div>`;
        listen(bag, r, 'click', e => {
          const b = e.target.closest('[data-rt]'); if (!b || !d) return; const a = b.dataset.rt;
          if (a === 'full') { try { (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement); } catch (x) { } return; }
          if (act[a]) needGuru(() => { beep(1); act[a](d); pushRun(k, d); tick(); });
        });
        listen(bag, r, 'change', e => { if (e.target.id === 'rtK') { k = e.target.value; if (k) setK(k); d = null; last = -2; watch(); } });
        watch(); iv = setInterval(tick, 500);
      }
    };
  };

  /* =====================================================
     SISWA: Stasiun Saya
     ===================================================== */
  PP.screens.stasiun = function () {
    let k = pickKelas(), d = null, stop = null, iv = 0, sig = '', root = null, lastRd = -2; const bag = [];
    const $ = s => root && root.querySelector(s);
    const nm = () => String(PP.nm ? PP.nm() : '').trim();
    const draw = () => {
      const el = $('#stBox'); if (!el) return;
      const head = '<div class="ab-head"><div><h2 class="h-title" style="margin:0">Stasiun Saya</h2><p class="small" style="margin:0">Ke mana kelompokmu sekarang dan apa tugasnya.</p></div></div>';
      if (!k) { el.innerHTML = head + '<label class="ab-f">Pilih kelasmu<select class="rt-in" id="stK"><option value="">— pilih kelas —</option>' + PPAbsen.KELAS.map(c => '<option value="' + c + '">' + esc(kLabel(c)) + '</option>').join('') + '</select></label>'; return; }
      if (!d || !d.g.length) { el.innerHTML = head + '<p class="small">Guru belum mengatur Station Rotation untuk ' + esc(kLabel(k)) + '.</p>'; return; }
      const gi = d.g.findIndex(g => g.m.some(n => sameN(n, nm())));
      if (gi < 0) { el.innerHTML = head + '<p class="small">Namamu belum masuk kelompok. Beri tahu gurumu.</p>'; return; }
      const g = d.g[gi], x = state(d), s = x.started && !x.done ? stOf(d, gi, x.rd) : null;
      const ok = s && s.r && PP.screens[s.r];
      el.innerHTML = head + '<p class="small" style="margin:6px 0"><b>' + esc(g.n) + '</b>: ' + esc(g.m.join(', ')) + '</p>' +
        (!x.started ? '<div class="rt-card"><b>Menunggu guru memulai rotasi.</b></div>' : x.done ? '<div class="rt-card"><b>Rotasi selesai. Terima kasih!</b></div>' :
          '<div class="rt-card"><div class="rt-stn"><span class="rt-ic">' + IKON[s.j] + '</span><b>Stasiun ' + esc(s.i) + ': ' + esc(s.n) + '</b></div><span class="pill">' + JENIS[s.j] + '</span><p style="margin:8px 0">' + esc(s.t) + '</p><div class="rt-time" id="stT" style="font-size:clamp(2.4rem,9vw,4rem)"></div>' +
          (ok ? '<button class="btn green" data-go="' + esc(s.r) + '">Buka: ' + esc(rLabel(s.r)) + '</button>' : '') + '</div>') +
        '<h3 style="margin:10px 0 4px">Jadwal kelompokmu</h3>' + d.st.map((_, r) => { const t = stOf(d, gi, r), cls = x.started && !x.done && r === x.rd ? 'on' : (x.done || (x.started && r < x.rd)) ? 'dn' : ''; return '<div class="rt-step ' + cls + '"><span>' + (cls === 'on' ? '▶' : cls === 'dn' ? '✓' : '•') + '</span><span>Rotasi ' + (r + 1) + ': Stasiun ' + esc(t.i) + ' ' + esc(t.n) + '</span></div>'; }).join('');
    };
    const tick = () => {
      if (!d || !d.g.length) return; const x = state(d), t = $('#stT'); if (t) t.textContent = fmt(x.left);
      const gi = d.g.findIndex(g => g.m.some(n => sameN(n, nm()))), key = [k, gi, x.started, x.done, x.rd, JSON.stringify(d.st), JSON.stringify(d.g)].join('|');
      if (key !== sig) { const moved = sig && x.started && lastRd !== -2 && (x.rd !== lastRd || x.done); sig = key; lastRd = x.started ? x.rd : -2; draw(); const t2 = $('#stT'); if (t2) t2.textContent = fmt(x.left); if (moved) { beep(2); if (!x.done && gi >= 0) PP.ui.toast('Waktunya pindah ke Stasiun ' + stOf(d, gi, x.rd).i); } }
    };
    const watch = () => { stop && stop(); stop = null; if (!k) { draw(); return; } stop = C().watch('rotasi/' + k, v => { d = v ? norm(v) : null; if (d) cache[k] = d; else { sig = ''; draw(); } tick(); }, 2500); };
    return {
      html: '<div class="wrap narrow"><div class="panel fill pad rt scrollbox" id="stBox"></div></div>',
      unmount() { stop && stop(); clearInterval(iv); unlisten(bag); root = null; },
      mount(r) {
        root = r; setTitle('Stasiun Saya');
        if (isGuru()) { r.querySelector('#stBox').innerHTML = '<h2 class="h-title">Stasiun Saya</h2><p class="small">Halaman ini untuk siswa. Guru mengatur dan memantau rotasi lewat Station Rotation.</p><div class="row"><button class="btn green" data-go="rotasi">Buka Station Rotation</button><button class="btn gold" data-go="rotasi-layar">Layar kelas</button></div>'; return; }
        listen(bag, r, 'change', e => { if (e.target.id === 'stK' && e.target.value) { k = e.target.value; setK(k); watch(); } });
        draw(); watch(); iv = setInterval(tick, 500);
      }
    };
  };

  /* =====================================================
     STASIUN 2: PUZZLE FISIK (disusun di meja, aplikasi untuk petunjuk dan ceklis)
     Data: rotasi/{kelas}/puz/{idKelompok} = { n, ex:{hash:nama}, ab:{hash:1}, as:{p0:{hash:1}}, ok:{p0:{hash:1}} }
     Kunci memakai hash nama (bukan nama) karena nama boleh memuat titik. Nilai kelompok ikut ke skor stasiun.
     ===================================================== */
  const PDF_PUZZLE = 'puzzle-pythagoras-stasiun2.pdf';
  const MISS_TXT = 'File PDF belum ada di situs. Unggah file bernama ' + PDF_PUZZLE + ' ke repo GitHub, di folder yang sama dengan index.html.';
  const PZ = [
    { n: 'Puzzle 1', t: 'Bukti Bingkai I', g: 'Isi bingkai (a + b) × (a + b) dengan 4 segitiga siku-siku dan 1 persegi miring.', q: 'Berapa sisi persegi miring di tengah? Mengapa luasnya disebut c²?' },
    { n: 'Puzzle 2', t: 'Bukti Bingkai II', g: 'Isi bingkai yang sama dengan persegi a², persegi b², dan 4 segitiga yang sama.', q: 'Bingkai dan 4 segitiganya sama. Apa kesimpulan tentang c², a², dan b²?' },
    { n: 'Puzzle 3', t: 'Persegi pada Sisi', g: 'Persegi a² utuh dan 4 puing persegi b² disusun menutup persegi c².', q: 'Mengapa a² + b² sama dengan c²? Tunjukkan dengan pecahanmu.' },
    { n: 'Puzzle 4', t: 'Kenali Sisi dan Teorema', g: 'Pasang nama sisi alas, tegak, miring, lalu susun c² = a² + b².', q: 'Sisi mana yang berhadapan dengan sudut siku-siku? Mengapa selalu paling panjang?' },
    { n: 'Puzzle 5', t: 'Rumus Mencari Sisi', g: 'Susun rumus untuk mencari sisi miring, sisi tegak, dan sisi alas.', q: 'Mengapa mencari sisi miring dijumlah, sedangkan mencari sisi tegak atau alas dikurangi?' }
  ];
  const STEPS = [
    'Ambil lembar WADAH dan amplop PECAHAN sesuai nomor puzzle tugasmu (lihat tabel Pembagian tugas).',
    'Jika pecahan belum digunting, gunting mengikuti tanda ✂. Garis hitam putus-putus untuk tepi pecahan, garis merah putus-putus untuk memisahkan pecahan.',
    'Letakkan wadah di meja dengan gambar menghadap ke atas. Susun pecahan ke dalam wadah. Jangan membalik pecahan.',
    'Pecahan benar bila semuanya terpakai, tidak ada celah, dan tidak ada yang bertumpuk.',
    'Isi jawaban di lembar wadah, lalu jelaskan hasilnya kepada anggota kelompok.',
    'Minta satu anggota memeriksa susunanmu. Bila sudah benar, ketuk kotak ceklis namamu di bawah.'
  ];
  const oo = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  const hid = s => { s = String(s).trim().toLowerCase(); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'n' + (h >>> 0).toString(36); };
  const pzRec = (d, gid) => { const r = oo(oo(d && d.puz)[gid]); return { n: String(r.n || ''), ex: oo(r.ex), ab: oo(r.ab), as: oo(r.as), ok: oo(r.ok), has: !!(d && d.puz && d.puz[gid]) }; };
  const pzMembers = (d, gid, rec) => {
    const out = [], seen = {}, g = d.g.filter(x => x.i === gid)[0];
    const add = (n, ex) => { n = String(n || '').trim(); if (!n) return; const h = hid(n); if (seen[h]) return; seen[h] = 1; out.push({ n, h, ex, off: !!rec.ab[h] }); };
    if (g) g.m.forEach(n => add(n, false));
    Object.keys(rec.ex).forEach(h => add(rec.ex[h], true));
    return out;
  };
  const autoAs = act => {                              // bagi 5 puzzle sesuai jumlah anggota hadir
    const as = {}; PZ.forEach((_, p) => { as['p' + p] = {}; });
    if (!act.length) return as;
    if (act.length <= PZ.length) PZ.forEach((_, p) => { as['p' + p][act[p % act.length]] = 1; });
    else act.forEach((h, j) => { as['p' + (j % PZ.length)][h] = 1; });
    return as;
  };
  const pzStat = (d, gid) => {
    const rec = pzRec(d, gid), mem = pzMembers(d, gid, rec), act = mem.filter(m => !m.off).map(m => m.h);
    const base = Object.keys(rec.as).length ? rec.as : autoAs(act);
    const as = PZ.map((_, p) => Object.keys(oo(base['p' + p])).filter(h => act.indexOf(h) >= 0));
    const okOf = (p, h) => !!oo(rec.ok['p' + p])[h];
    const done = p => as[p].length > 0 && as[p].every(h => okOf(p, h));
    const per = {};
    mem.forEach(m => { if (m.off) return; const mine = as.map((a, p) => a.indexOf(m.h) >= 0 ? p : -1).filter(p => p >= 0); per[m.h] = { n: mine.length, d: mine.filter(p => okOf(p, m.h)).length, mine }; });
    const nDone = PZ.filter((_, p) => done(p)).length;
    return { rec, mem, act, as, okOf, done, per, nDone, score: Math.round(100 * nDone / PZ.length) };
  };
  /* nilai puzzle satu siswa (untuk Rekap Nilai): selesai/tugas dan persen */
  const pzOf = (doc, nama) => {
    try {
      if (!doc) return null;
      const g = doc.g.filter(x => x.m.some(n => sameN(n, nama)))[0]; if (!g || !doc.puz || !doc.puz[g.i]) return null;
      const s = pzStat(doc, g.i), p = s.per[hid(nama)]; if (!p || !p.n) return null;
      return { t: p.d + '/' + p.n, n: Math.round(100 * p.d / p.n) };
    } catch (e) { return null; }
  };
  const pzStation = d => d.st.filter(s => s.r === 'puzzle_stasiun')[0] || null;

  /* =====================================================
     STASIUN 1: MISI BELAJAR MANDIRI (baca, video animasi, eksplorasi, kuis) — dikerjakan sendiri di perangkat
     Data: rotasi/{kelas}/mis/{idKelompok}/{hashNama} = { b:1, v:1, e:1, q:skorKuisTerbaik, t:waktu }
     Nilai siswa = Baca 10 + Video 10 + Eksplorasi 20 + Kuis 60% dari skor. Nilai kelompok = rata-rata anggota.
     Pemutar video berada di kartu tersendiri yang tidak ikut digambar ulang, supaya video tidak terputus.
     ===================================================== */
  const MIS_KKM = 70;
  const MIS_TAB = [{ a: 3, b: 4 }, { a: 5, b: 12 }];
  const misRec = (d, gid, h) => oo(oo(oo(d && d.mis)[gid])[h]);
  const misNilai = r => Math.round((r.b ? 10 : 0) + (r.v ? 10 : 0) + (r.e ? 20 : 0) + 0.6 * Math.max(0, Math.min(100, +r.q || 0)));
  const misStat = (d, gid) => {
    const g = d.g.filter(x => x.i === gid)[0], mem = g ? g.m : [];
    const rows = mem.map(n => { const r = misRec(d, gid, hid(n)); return { n, h: hid(n), b: !!r.b, v: !!r.v, e: !!r.e, q: +r.q || 0, nilai: misNilai(r), done: !!(r.b && r.v && r.e && (+r.q || 0) >= MIS_KKM) }; });
    return { rows, avg: rows.length ? Math.round(rows.reduce((s, x) => s + x.nilai, 0) / rows.length) : 0, nDone: rows.filter(x => x.done).length };
  };
  const misOf = (doc, nama) => {
    try {
      const g = doc.g.filter(x => x.m.some(n => sameN(n, nama)))[0]; if (!g || !doc.mis || !doc.mis[g.i]) return '';
      const r = misRec(doc, g.i, hid(nama)); return (r.b || r.v || r.e || r.q) ? misNilai(r) : '';
    } catch (e) { return ''; }
  };

  PP.screens.misi_mandiri = function () {
    let k = pickKelas(), d = null, stop = null, root = null, busy = 0, iv = 0, sigKey = '', pend = false, lastQ = -1, vi = 0, vidBuilt = false; const bag = [];
    const $ = s => root && root.querySelector(s);
    const nm = () => String(PP.nm ? PP.nm() : '').trim();
    const quizBest = () => { try { const q = PPStore.data.quiz; return q && q.best ? Math.max(0, Math.min(100, Math.round(+q.best.score || 0))) : 0; } catch (e) { return 0; } };
    const quizTry = () => { try { return +PPStore.data.quiz.attempts || 0; } catch (e) { return 0; } };
    const myGroup = () => d && d.g.filter(x => x.m.some(n => sameN(n, nm())))[0];
    const typing = () => { const a = document.activeElement; return !!(a && root && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
    const wr = async fn => { busy++; try { await fn(); } catch (e) { } setTimeout(() => { busy--; }, 1600); };
    const LK = () => 'pp_mis_' + k + '_' + hid(nm());
    const localRec = () => { try { return JSON.parse(localStorage.getItem(LK()) || '{}') || {}; } catch (e) { return {}; } };
    const rec = () => { const g = myGroup(); const c = g ? misRec(d, g.i, hid(nm())) : {}; const l = localRec(); return { b: c.b || l.b || 0, v: c.v || l.v || 0, e: c.e || l.e || 0, q: Math.max(+c.q || 0, +l.q || 0) }; };
    const save = patch => {
      const r = Object.assign(rec(), patch, { t: Date.now() });
      try { localStorage.setItem(LK(), JSON.stringify(r)); } catch (e) { }
      const g = myGroup(); if (!g || !d) return;
      d.mis = d.mis || {}; d.mis[g.i] = d.mis[g.i] || {}; d.mis[g.i][hid(nm())] = r;
      wr(() => C().put('rotasi/' + k + '/mis/' + g.i + '/' + hid(nm()), r));
      const st = d.st.filter(s => s.r === 'misi_mandiri')[0];
      if (st) { const sc = misStat(d, g.i).avg; d.skor = d.skor || {}; d.skor[g.i] = d.skor[g.i] || {}; d.skor[g.i][st.i] = sc; wr(() => C().put('rotasi/' + k + '/skor/' + g.i + '/' + st.i, sc)); }
    };
    /* ---- video animasi (diambil dari daftar video yang sama dengan menu Video Animasi) ---- */
    const vids = () => (PP.VIDEOS || []);
    const vSrc = v => v.src || ((PPStore.data && PPStore.data.videoUrls) || {})[v.id] || '';
    const vYt = v => v.yt || ((String(vSrc(v)).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/) || [])[1] || '');
    const pauseVid = () => { try { const x = $('#msVideo'); if (x) x.pause(); } catch (e) { } };
    const stage = () => {
      const v = vids()[vi], box = $('#msVStage'); if (!box) return;
      if (!v) { box.innerHTML = '<p class="rt-note">Video belum tersedia. Guru dapat memasukkannya lewat menu Video Animasi.</p>'; return; }
      const yt = vYt(v), src = vSrc(v);
      if (yt) {
        box.innerHTML = '<button type="button" class="btn red" data-ms="yt" style="width:100%;min-height:96px;font-size:1.05rem">▶ Putar video YouTube<br><span class="small" style="font-weight:600">Butuh koneksi internet</span></button><p class="small" style="margin:6px 0 0">' + esc(v.title) + '</p>';
      } else if (src) {
        box.innerHTML = '<video id="msVideo" controls playsinline preload="metadata" ' + (v.poster ? 'poster="' + esc(v.poster) + '" ' : '') + 'src="' + esc(src) + '" style="width:100%;max-height:52vh;border-radius:12px;background:#000"></video><p class="small" style="margin:6px 0 0">' + esc(v.title) + '</p>';
        const x = $('#msVideo');
        if (x) {
          x.addEventListener('timeupdate', () => { if (x.duration > 0 && x.currentTime / x.duration >= 0.8 && !rec().v) { save({ v: 1 }); updVid(); draw(); PP.ui.toast('Video selesai ditonton.'); } });
          x.addEventListener('ended', () => { if (!rec().v) { save({ v: 1 }); updVid(); draw(); } });
          x.addEventListener('error', () => { const p = box.querySelector('p'); if (p) p.insertAdjacentHTML('afterend', '<p class="err" style="margin:6px 0 0">Video tidak bisa diputar. Cek koneksi, atau pilih video lain.</p>'); });
        }
      } else box.innerHTML = '<p class="rt-note">Video belum tersedia. Guru dapat memasukkannya lewat menu Video Animasi.</p>';
    };
    const updVid = () => {
      const r = rec(), s = $('#msVSt'), b = $('[data-ms="v"]');
      if (s) s.innerHTML = r.v ? '<b>✅ Video sudah ditonton.</b>' : 'Tonton video pertama sampai hampir selesai, nilainya tercatat otomatis.';
      if (b) b.textContent = r.v ? '✅ Sudah ditonton' : 'Tandai sudah menonton';
    };
    const buildVid = () => {
      const slot = $('#msV'); if (!slot) return;
      const L = vids();
      slot.innerHTML = '<div class="rt-card"><b>② Tonton video animasi</b><p class="small" style="margin:4px 0 8px">Video penjelasan yang sama dengan menu Video Animasi.</p>' +
        (L.length > 1 ? '<div class="rt-chips" id="msVTabs" style="margin:0 0 8px">' + L.map((v, i) => '<button type="button" class="rt-chip" style="' + (i === vi ? 'background:#ffd34d' : '') + '" data-ms="vt|' + i + '">' + (i + 1) + '. ' + (vYt(v) ? 'YouTube' : 'Petualangan') + '</button>').join('') + '</div>' : '') +
        '<div id="msVStage"></div><p id="msVSt" style="margin:8px 0 0"></p><div class="rt-row" style="margin-top:8px"><button type="button" class="btn" data-ms="v"></button></div></div>';
      vidBuilt = true; stage(); updVid();
    };
    const classPick = () => '<label class="ab-f">Kelas<select class="rt-in" id="msK"><option value="">— pilih kelas —</option>' + PPAbsen.KELAS.map(c => '<option value="' + c + '" ' + (c === k ? 'selected' : '') + '>' + esc(kLabel(c)) + '</option>').join('') + '</select></label>';
    const head = '<div class="ab-head"><div><h2 class="h-title" style="margin:0">Stasiun 1: Misi Belajar Mandiri</h2><p class="small" style="margin:0">Kerjakan sendiri di perangkatmu: baca, tonton video, eksplorasi, lalu kuis.</p></div></div>';
    const chip = (ok, t) => '<span style="display:inline-block;margin:2px 4px 2px 0;padding:1px 9px;border-radius:999px;border:1.5px solid ' + (ok ? '#2e8b3a' : '#a89a80') + ';background:' + (ok ? '#c9efc2' : '#fff7e0') + ';font-size:.85rem;font-weight:700;line-height:1.5;white-space:nowrap">' + (ok ? '✓ ' : '○ ') + t + '</span>';
    const tabel = r => '<div class="rt-scroll"><table class="rt-tb"><thead><tr><th>a</th><th>b</th><th>a²</th><th>b²</th><th>c²</th></tr></thead><tbody>' + MIS_TAB.map((x, i) => '<tr><td>' + x.a + '</td><td>' + x.b + '</td>' + ['a2', 'b2', 'c2'].map(f => '<td><input class="rt-in" type="number" inputmode="numeric" data-mt="' + i + '|' + f + '" style="width:76px"' + (r.e ? ' disabled value="' + (f === 'a2' ? x.a * x.a : f === 'b2' ? x.b * x.b : x.a * x.a + x.b * x.b) + '"' : '') + '></td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    const draw = () => {
      const A = $('#msA'), B = $('#msB'), V = $('#msV'); if (!A || !B || !V) return;
      const hideVid = () => { V.hidden = true; };
      if (!k) { A.innerHTML = head + classPick(); B.innerHTML = ''; hideVid(); return; }
      if (!d) { A.innerHTML = head + classPick() + '<p class="small">Memuat…</p>'; B.innerHTML = ''; hideVid(); return; }
      const g = myGroup(), r = rec(), qb = Math.max(r.q, quizBest()), mine = misNilai({ b: r.b, v: r.v, e: r.e, q: qb });
      let a = head, b = '';
      if (isGuru()) {
        hideVid();
        b += classPick() + '<div class="rt-card"><b>📊 Pantau misi mandiri</b><div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th><th>Anggota tuntas</th><th>Nilai</th></tr></thead><tbody>' + d.g.map(g2 => { const S = misStat(d, g2.i); return '<tr><th>' + esc(g2.n) + '</th><td>' + S.rows.map(x => chip(x.done, esc(x.n) + ' · ' + x.nilai)).join(' ') + '</td><td><b>' + S.avg + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>';
        if (!d.st.some(s => s.r === 'misi_mandiri')) b += '<p class="rt-note">Stasiun belum dihubungkan. Di tab Stasiun, pilih tombol langsung ke "Misi Belajar Mandiri".</p>';
      } else {
        V.hidden = false; if (!vidBuilt) buildVid(); else updVid();
        if (!nm()) a += '<p class="err">Namamu belum terbaca. Masuk dulu dari beranda.</p>';
        if (!g) a += classPick() + '<p class="rt-note">Namamu belum ada di kelompok kelas ini, jadi nilai misi belum masuk ke kelompok. Tetap kerjakan, lalu beri tahu gurumu.</p>';
        a += '<div class="rt-card"><b>① Baca materi</b><p class="small" style="margin:4px 0 8px">Pelajari teorema Pythagoras: sisi alas, sisi tegak, dan sisi miring.</p><div class="rt-row"><button class="btn green" data-go="materi_hub">📖 Buka materi</button><button class="btn" data-ms="b">' + (r.b ? '✅ Sudah dibaca' : 'Tandai sudah baca') + '</button></div></div>';
        b += '<div class="rt-card"><b>③ Eksplorasi</b><p class="small" style="margin:4px 0 8px">Geser sisi segitiga di Eksplorasi, lalu isi tabel pengamatan ini. Ingat: a² + b² = c².</p><div class="rt-row"><button class="btn green" data-go="eksplorasiSlider">🔬 Buka eksplorasi</button></div>' + tabel(r) + (r.e ? '<p style="margin:6px 0 0"><b>✅ Tabel benar. Eksplorasi selesai.</b></p>' : '<div class="rt-row" style="margin-top:8px"><button class="btn" data-ms="chk">Periksa tabel</button></div><p class="rt-note" id="msMsg" style="margin:6px 0 0"></p>') + '</div>';
        b += '<div class="rt-card"><b>④ Kuis</b><p class="small" style="margin:4px 0 8px">Kerjakan kuis interaktif. Target skor minimal ' + MIS_KKM + '. Skor terbaik dicatat otomatis.</p><div class="rt-row"><button class="btn green" data-go="kuis">📝 Buka kuis</button></div><p style="margin:8px 0 0">Skor terbaikmu: <b>' + qb + '</b> (' + quizTry() + ' percobaan) ' + (qb >= MIS_KKM ? '✅ Target tercapai' : '· belum mencapai target') + '</p></div>';
        b += '<div class="rt-card"><b>🎯 Nilai misimu: ' + mine + '</b><p class="rt-note" style="margin:4px 0 0">Baca 10 + Video 10 + Eksplorasi 20 + Kuis 60% dari skor. Nilai masuk ke Rekap Nilai.</p></div>';
        if (g) { const S = misStat(d, g.i); b += '<div class="rt-card"><b>👥 ' + esc(g.n) + '</b><div class="rt-chips" style="margin-top:6px">' + S.rows.map(x => chip(x.done, esc(x.n) + ' · ' + x.nilai)).join('') + '</div><p style="margin:8px 0 0"><b>Nilai kelompok: ' + S.avg + '</b> (' + S.nDone + ' dari ' + S.rows.length + ' anggota tuntas)</p></div>'; }
      }
      A.innerHTML = a; B.innerHTML = b;
    };
    const act = a => {
      if (!d) return;
      const p = a.split('|'); a = p[0];
      if (a === 'b') { save({ b: rec().b ? 0 : 1 }); return draw(); }
      if (a === 'v') { save({ v: rec().v ? 0 : 1 }); updVid(); return draw(); }
      if (a === 'vt') { vi = +p[1] || 0; pauseVid(); buildVid(); return; }
      if (a === 'yt') {
        const v = vids()[vi], yt = v && vYt(v), box = $('#msVStage'); if (!yt || !box) return;
        box.innerHTML = '<div style="position:relative;width:100%;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000"><iframe title="' + esc(v.title) + '" src="https://www.youtube-nocookie.com/embed/' + esc(yt) + '?rel=0&playsinline=1" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div><p class="small" style="margin:6px 0 0">' + esc(v.title) + '</p>';
        return;
      }
      if (a === 'chk') {
        let all = true, bad = 0;
        MIS_TAB.forEach((x, i) => { const exp = { a2: x.a * x.a, b2: x.b * x.b, c2: x.a * x.a + x.b * x.b }; ['a2', 'b2', 'c2'].forEach(f => { const inp = $('[data-mt="' + i + '|' + f + '"]'); const ok = inp && inp.value !== '' && +inp.value === exp[f]; if (inp) inp.style.outline = ok ? '3px solid #3ba55c' : '3px solid #d2402f'; if (!ok) { all = false; bad++; } }); });
        if (all) { save({ e: 1 }); PP.ui.toast('Tabel benar. Eksplorasi selesai.'); return draw(); }
        const m = $('#msMsg'); if (m) m.textContent = bad + ' kotak masih salah (garis merah). Hitung ulang: a² = a × a, b² = b × b, c² = a² + b².';
      }
    };
    const watch = () => {
      stop && stop(); stop = null; if (!k) { draw(); return; }
      stop = C().watch('rotasi/' + k, v => { d = norm(v || {}); cache[k] = d; const key = JSON.stringify([d.g, d.st, d.mis]); if (key === sigKey) return; if (busy > 0 || typing()) { pend = true; return; } sigKey = key; pend = false; draw(); }, 3000);
    };
    return {
      html: '<div class="wrap narrow pp-st"><div class="panel fill pad rt scrollbox" id="msBox"><div id="msA"></div><div id="msV" hidden></div><div id="msB"></div></div></div>',
      unmount() { pauseVid(); stop && stop(); clearInterval(iv); unlisten(bag); root = null; },
      mount(r) {
        root = r; setTitle('Stasiun 1: Misi Mandiri');
        listen(bag, r, 'click', e => { const b = e.target.closest('[data-ms]'); if (b) act(b.dataset.ms); });
        listen(bag, r, 'change', e => { if (e.target.id === 'msK') { k = e.target.value; if (k) setK(k); d = null; draw(); watch(); } });
        draw(); watch();
        iv = setInterval(() => {                                   // skor kuis baru dari halaman kuis ikut tercatat otomatis
          if (d && !isGuru() && nm()) { const qb = quizBest(); if (qb !== lastQ) { lastQ = qb; if (qb > rec().q) { save({ q: qb }); if (!typing()) draw(); } } }
          if (pend && !busy && !typing()) { pend = false; draw(); }
        }, 1500);
      }
    };
  };

  /* ===== Jembatan ke halaman LKPD Detektif (iframe): kelompok, set kartu, dan nilai per kelompok rotasi ===== */
  const detSetOf = (d, gi) => { const sv = d.g[gi] && d.g[gi].s; return (sv >= 0 && sv < d.ks.length) ? sv : gi % d.ks.length; };
  const detOf = (doc, nama) => {
    try { if (!doc || !doc.det) return ''; const g = doc.g.filter(x => x.m.some(n => sameN(n, nama)))[0]; const r = g && doc.det[g.i]; return r && r.nilai !== undefined ? Number(r.nilai) : ''; } catch (e) { return ''; }
  };
  let detD = null, detK = '';
  window.PPDet = {
    load: async () => {
      const k = pickKelas(); if (!k) return null;
      const v = await C().get('rotasi/' + k); detD = norm(v || {}); detK = k; cache[k] = detD;
      const nm = String(PP.nm ? PP.nm() : '').trim(), gi = detD.g.findIndex(g => g.m.some(n => sameN(n, nm)));
      return { kelas: k, sets: detD.ks.map(x => [x.a, x.b]), groups: detD.g.map((g, i) => ({ n: i + 1, gid: g.i, name: g.n, members: g.m.slice(), set: detSetOf(detD, i) })), mine: gi >= 0 ? gi + 1 : 0 };
    },
    save: async (n, rec) => {
      if (!detD || !detK || !detD.g[n - 1]) return false;
      const g = detD.g[n - 1], o = { n: String(rec.team || ''), a: String(rec.anggota || ''), nilai: Number(rec.nilai) || 0, benar: Number(rec.benar) || 0, total: Number(rec.total) || 0, w: String(rec.waktu || ''), st: String(rec.status || ''), kartu: String(rec.kartu || ''), t: Date.now() };
      detD.det = detD.det || {}; detD.det[g.i] = o;
      await C().put('rotasi/' + detK + '/det/' + g.i, o);
      const st = detD.st.filter(s => s.r === 'lkpd_detektif')[0];
      if (st) await C().put('rotasi/' + detK + '/skor/' + g.i + '/' + st.i, o.nilai);
      return true;
    }
  };

  PP.screens.puzzle_stasiun = function () {
    let k = pickKelas(), d = null, gid = '', stop = null, root = null, busy = 0, pend = false, iv = 0, miss = false, sigKey = ''; const bag = [];
    const $ = s => root && root.querySelector(s);
    const nm = () => String(PP.nm ? PP.nm() : '').trim();
    const LSG = 'pp_puz_g_';
    const getSel = () => { try { return localStorage.getItem(LSG + k) || ''; } catch (e) { return ''; } };
    const setSel = v => { try { localStorage.setItem(LSG + k, v); } catch (e) { } };
    const typing = () => { const a = document.activeElement; return !!(a && root && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
    const manualIds = () => Object.keys(oo(d && d.puz)).filter(x => x.charAt(0) === 'm');
    const groupName = id => { const g = d.g.filter(x => x.i === id)[0]; const r = pzRec(d, id); return r.n || (g ? g.n : '') || 'Kelompok'; };
    const resolve = () => {
      if (!d) return '';
      if (isGuru()) { const s = getSel(); return (d.g.some(g => g.i === s) || manualIds().indexOf(s) >= 0) ? s : (d.g[0] ? d.g[0].i : ''); }
      const g = d.g.filter(x => x.m.some(n => sameN(n, nm())))[0]; if (g) return g.i;
      const s = getSel(); return (d.g.some(x => x.i === s) || manualIds().indexOf(s) >= 0 || s.charAt(0) === 'm') ? s : '';
    };
    const base = () => 'rotasi/' + k + '/puz/' + gid;
    const loc = () => { d.puz = d.puz || {}; d.puz[gid] = d.puz[gid] || {}; return d.puz[gid]; };
    const wr = async fn => { busy++; try { await fn(); } catch (e) { } setTimeout(() => { busy--; }, 1600); };
    const syncScore = () => {
      const st = pzStation(d); if (!st || !d.g.some(g => g.i === gid)) return;
      const sc = pzStat(d, gid).score; d.skor = d.skor || {}; d.skor[gid] = d.skor[gid] || {}; d.skor[gid][st.i] = sc;
      wr(() => C().put('rotasi/' + k + '/skor/' + gid + '/' + st.i, sc));
    };
    const noPdf = () => {
      miss = true; const n = $('#pzPdfNote'); if (n) { n.textContent = MISS_TXT; n.style.display = 'block'; }
      PP.ui.toast('PDF belum diunggah ke situs.');
    };
    const pdfAda = async () => { try { const r = await fetch(PDF_PUZZLE, { method: 'HEAD', cache: 'no-cache' }); return r.ok; } catch (e) { return false; } };
    const download = async () => {
      try {
        const r = await fetch(PDF_PUZZLE, { cache: 'no-cache' }); if (!r.ok) return noPdf();
        const b = await r.blob(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = PDF_PUZZLE; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        PP.ui.toast('PDF puzzle diunduh.');
      } catch (e) { if (await pdfAda()) { try { window.open(PDF_PUZZLE, '_blank'); } catch (x) { } } else noPdf(); }
    };
    const bukaTab = async () => { if (await pdfAda()) { try { window.open(PDF_PUZZLE, '_blank'); } catch (e) { } } else noPdf(); };
    const head = '<div class="ab-head"><div><h2 class="h-title" style="margin:0">Stasiun 2: Puzzle Pythagoras</h2><p class="small" style="margin:0">Puzzle disusun langsung di meja. Aplikasi ini untuk petunjuk dan ceklis.</p></div></div>';
    const dlCard = () => '<div class="rt-card"><b>📄 Puzzle fisik (PDF)</b><p class="small" style="margin:4px 0 8px">12 halaman: 5 puzzle, tiap puzzle punya wadah dan pecahan bertanda gunting. Cetak ukuran 100% (Actual size).</p><div class="rt-row"><button class="btn green" data-pz="dl">⬇ Unduh PDF puzzle</button><button class="btn" data-pz="open">↗ Buka di tab baru</button></div><p class="err" id="pzPdfNote" style="display:' + (miss ? 'block' : 'none') + ';margin:8px 0 0">' + (miss ? esc(MISS_TXT) : '') + '</p></div>';
    const classPick = () => '<label class="ab-f">Kelas<select class="rt-in" id="pzK"><option value="">— pilih kelas —</option>' + PPAbsen.KELAS.map(c => '<option value="' + c + '" ' + (c === k ? 'selected' : '') + '>' + esc(kLabel(c)) + '</option>').join('') + '</select></label>';
    const steps = () => '<div class="rt-card"><b>Petunjuk menyusun puzzle</b><ol style="margin:6px 0 0 18px;padding:0">' + STEPS.map(s => '<li style="margin:4px 0">' + esc(s) + '</li>').join('') + '</ol>' +
      '<div style="margin-top:8px">' + PZ.map(p => '<details style="margin:4px 0"><summary><b>' + esc(p.n) + ' · ' + esc(p.t) + '</b></summary><p class="small" style="margin:4px 0">' + esc(p.g) + '</p><p class="small" style="margin:4px 0"><b>Jelaskan:</b> ' + esc(p.q) + '</p></details>').join('') + '</div></div>';
    const drawGroup = () => {
      const S = pzStat(d, gid), me = hid(nm()), gs = d.g.filter(x => x.i === gid)[0], stn = pzStation(d), manual = !gs;
      const act = S.mem.filter(m => !m.off).length;
      const info = act ? (act <= PZ.length ? (PZ.length % act === 0 ? 'Tiap siswa mengerjakan ' + (PZ.length / act) + ' puzzle.' : 'Ada siswa yang mengerjakan lebih dari 1 puzzle.') : 'Ada puzzle yang dikerjakan berpasangan.') : 'Belum ada anggota hadir.';
      let h = '';
      /* kelompok */
      h += '<div class="rt-card"><b>👥 Kelompok</b>';
      if (isGuru()) h += '<label>Pilih kelompok</label><select class="rt-in" id="pzG">' + d.g.map(g => '<option value="' + esc(g.i) + '" ' + (g.i === gid ? 'selected' : '') + '>' + esc(groupName(g.i)) + '</option>').join('') + manualIds().map(m => '<option value="' + esc(m) + '" ' + (m === gid ? 'selected' : '') + '>' + esc(groupName(m)) + ' (manual)</option>').join('') + '</select>';
      else if (manual || !d.g.some(x => x.m.some(n => sameN(n, nm())))) h += '<label>Kelompok</label><select class="rt-in" id="pzG"><option value="">— pilih kelompok —</option>' + d.g.map(g => '<option value="' + esc(g.i) + '" ' + (g.i === gid ? 'selected' : '') + '>' + esc(groupName(g.i)) + '</option>').join('') + manualIds().map(m => '<option value="' + esc(m) + '" ' + (m === gid ? 'selected' : '') + '>' + esc(groupName(m)) + '</option>').join('') + '<option value="__baru">Kelompok lain (tulis sendiri)…</option></select>';
      h += '<label>Nama kelompok</label><input class="rt-in" id="pzN" maxlength="30" value="' + esc(S.rec.n || (gs ? gs.n : '')) + '" placeholder="Tulis nama kelompok"' + (manual ? ' readonly' : '') + '>';
      h += '<label>Anggota (ketuk nama untuk hadir atau tidak hadir)</label><div class="rt-chips">' + S.mem.map(m => '<button class="rt-chip" style="' + (m.off ? 'opacity:.45;text-decoration:line-through' : (m.h === me ? 'background:#ffd34d' : '')) + '" data-pz="off|' + m.h + '">' + (m.off ? '✗ ' : '✓ ') + esc(m.n) + (m.ex ? ' ＋' : '') + '</button>' + (m.ex ? '<button class="rt-chip" aria-label="Hapus ' + esc(m.n) + '" data-pz="rm|' + m.h + '">🗑</button>' : '')).join('') + '</div>';
      h += '<div class="rt-row" style="margin-top:8px"><input class="rt-in" id="pzAdd" maxlength="40" placeholder="Tambah nama anggota" style="flex:1;min-width:140px"><button class="btn green" data-pz="add">＋ Tambah</button></div></div>';
      /* pembagian tugas */
      h += '<div class="rt-card"><b>🧩 Pembagian tugas</b><p class="rt-note" style="margin:4px 0 8px">' + act + ' anggota hadir. ' + esc(info) + ' Ketuk nama untuk mengubah siapa yang mengerjakan.</p>' +
        PZ.map((p, i) => '<div style="margin:6px 0"><b>' + esc(p.n) + '</b> · ' + esc(p.t) + '<div class="rt-chips">' + S.mem.filter(m => !m.off).map(m => '<button class="rt-chip" style="' + (S.as[i].indexOf(m.h) >= 0 ? 'background:#7ed36b' : '') + '" data-pz="as|' + i + '|' + m.h + '">' + esc(m.n) + '</button>').join('') + (S.as[i].length ? '' : '<span class="small">Belum ada penyusun</span>') + '</div></div>').join('') +
        '<div class="rt-row" style="margin-top:6px"><button class="btn" data-pz="auto">↺ Bagi ulang otomatis</button></div></div>';
      /* ceklis */
      h += '<div class="rt-card"><b>✅ Ceklis puzzle dan nama siswa</b><p class="rt-note" style="margin:4px 0 8px">Ketuk kotak setelah susunan puzzle diperiksa anggota lain dan sudah benar.</p><div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Nama</th>' + PZ.map((p, i) => '<th title="' + esc(p.t) + '">P' + (i + 1) + '</th>').join('') + '<th>Selesai</th></tr></thead><tbody>' +
        S.mem.filter(m => !m.off).map(m => { const pr = S.per[m.h] || { n: 0, d: 0 }; return '<tr><th' + (m.h === me ? ' style="background:#ffd34d"' : '') + '>' + esc(m.n) + '</th>' + PZ.map((_, i) => S.as[i].indexOf(m.h) >= 0 ? '<td style="text-align:center"><button class="rt-chip" style="min-width:44px;' + (S.okOf(i, m.h) ? 'background:#7ed36b' : '') + '" data-pz="ok|' + i + '|' + m.h + '" aria-label="' + esc(m.n) + ' ' + esc(PZ[i].n) + '">' + (S.okOf(i, m.h) ? '✓' : '○') + '</button></td>' : '<td style="text-align:center">·</td>').join('') + '<td><b>' + pr.d + '/' + pr.n + '</b>' + (pr.n && pr.d === pr.n ? ' ✅' : '') + '</td></tr>'; }).join('') +
        '<tr><th>Puzzle tuntas</th>' + PZ.map((_, i) => '<td style="text-align:center">' + (S.done(i) ? '✅' : '') + '</td>').join('') + '<td><b>' + S.nDone + '/' + PZ.length + '</b></td></tr></tbody></table></div>' +
        '<div class="bar" style="margin:8px 0"><i style="width:' + S.score + '%"></i></div><p style="margin:0"><b>Nilai kelompok: ' + S.score + '</b> (' + S.nDone + ' dari ' + PZ.length + ' puzzle tuntas)</p>' +
        (S.nDone === PZ.length ? '<p style="margin:6px 0 0"><b>🎉 Semua puzzle selesai. Hebat!</b></p>' : '') +
        '<p class="rt-note" style="margin:6px 0 0">' + (manual ? 'Kelompok tulis sendiri: nilai belum masuk Rekap Nilai karena kelompok ini tidak ada di daftar guru.' : stn ? 'Nilai kelompok masuk Rekap Nilai (Nilai Stasiun ' + esc(stn.i) + ', Nilai Stasiun, dan Nilai Puzzle tiap siswa).' : (isGuru() ? 'Stasiun puzzle belum dihubungkan. Di Station Rotation, tab Stasiun, pilih tombol langsung ke "Puzzle Pythagoras (fisik)".' : 'Nilai individu tetap masuk Rekap Nilai.')) + '</p>' +
        (isGuru() ? '<div class="rt-row" style="margin-top:8px"><button class="btn" data-pz="clear">Hapus semua ceklis kelompok ini</button></div>' : '') + '</div>';
      return h;
    };
    const drawAll = () => {
      let h = '<div class="rt-card"><b>📊 Pantau semua kelompok</b><div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th>' + PZ.map((_, i) => '<th>P' + (i + 1) + '</th>').join('') + '<th>Nilai</th></tr></thead><tbody>' +
        d.g.concat(manualIds().map(m => ({ i: m, n: groupName(m) }))).map(g => { const s = pzStat(d, g.i); return '<tr><th><button class="rt-chip" data-pz="pick|' + esc(g.i) + '">' + esc(groupName(g.i)) + '</button></th>' + PZ.map((_, i) => '<td style="text-align:center">' + (s.done(i) ? '✅' : '') + '</td>').join('') + '<td><b>' + s.score + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>';
      return h;
    };
    const draw = () => {
      const el = $('#pzBox'); if (!el) return;
      if (isGuru() && window.PPGuru && !PPGuru.isGuru()) { el.innerHTML = head + dlCard() + '<div class="rk-lock" style="text-align:center"><h3>Khusus Guru</h3><button class="btn green" data-pz="login">Masuk Guru</button></div>'; return; }
      let h = head + dlCard();
      if (!k) { el.innerHTML = h + classPick() + '<p class="small">Pilih kelas untuk mengisi ceklis.</p>'; return; }
      if (!d) { el.innerHTML = h + classPick() + '<p class="small">Memuat…</p>'; return; }
      gid = resolve();
      h += (isGuru() || !d.g.some(x => x.m.some(n => sameN(n, nm()))) ? classPick() : '');
      h += steps();
      if (!d.g.length && !gid) h += '<p class="small">Guru belum membagi kelompok untuk ' + esc(kLabel(k)) + '. Kamu tetap bisa menulis kelompok sendiri.</p>';
      if (!gid) {
        h += '<div class="rt-card"><b>Pilih kelompokmu</b><label>Kelompok</label><select class="rt-in" id="pzG"><option value="">— pilih kelompok —</option>' + d.g.map(g => '<option value="' + esc(g.i) + '">' + esc(groupName(g.i)) + '</option>').join('') + manualIds().map(m => '<option value="' + esc(m) + '">' + esc(groupName(m)) + '</option>').join('') + '<option value="__baru">Kelompok lain (tulis sendiri)…</option></select></div>';
      } else h += drawGroup();
      if (isGuru()) h += drawAll() + '<div class="row"><button class="btn green" data-go="rotasi">Buka Station Rotation</button></div>';
      el.innerHTML = h;
    };
    const setLocalAs = as => { loc().as = as; };
    const curAs = () => { const S = pzStat(d, gid), as = {}; S.as.forEach((a, p) => { if (a.length) { as['p' + p] = {}; a.forEach(h => { as['p' + p][h] = 1; }); } }); return as; };
    const pick = v => {
      if (v === '__baru') { const n = (window.prompt ? window.prompt('Tulis nama kelompokmu:') : '') || ''; const t = n.trim().slice(0, 30); if (!t) { draw(); return; } v = 'm' + hid(t).slice(1); gid = v; setSel(v); loc().n = t; wr(() => C().put('rotasi/' + k + '/puz/' + v + '/n', t)); draw(); return; }
      gid = v; setSel(v); draw();
    };
    const act2 = async s => {
      const p = s.split('|'), a = p[0];
      if (a === 'dl') return download();
      if (a === 'open') return bukaTab();
      if (a === 'login') return needGuru(draw);
      if (!d) return;
      if (a === 'pick') { gid = p[1]; setSel(gid); return draw(); }
      if (!gid) return;
      const rec = loc();
      if (a === 'ok') {
        const key = 'p' + p[1], h = p[2]; rec.ok = oo(rec.ok); rec.ok[key] = oo(rec.ok[key]);
        if (rec.ok[key][h]) { delete rec.ok[key][h]; wr(() => C().del(base() + '/ok/' + key + '/' + h)); } else { rec.ok[key][h] = 1; wr(() => C().put(base() + '/ok/' + key + '/' + h, 1)); try { beep(1); } catch (e) { } }
        syncScore(); return draw();
      }
      if (a === 'off') { const h = p[1]; rec.ab = oo(rec.ab); if (rec.ab[h]) { delete rec.ab[h]; wr(() => C().del(base() + '/ab/' + h)); } else { rec.ab[h] = 1; wr(() => C().put(base() + '/ab/' + h, 1)); } syncScore(); return draw(); }
      if (a === 'rm') { const h = p[1]; rec.ex = oo(rec.ex); delete rec.ex[h]; rec.ab = oo(rec.ab); delete rec.ab[h]; wr(() => Promise.all([C().del(base() + '/ex/' + h), C().del(base() + '/ab/' + h)])); syncScore(); return draw(); }
      if (a === 'add') {
        const inp = $('#pzAdd'), n = inp ? inp.value.trim().slice(0, 40) : ''; if (!n) return PP.ui.toast('Tulis nama anggota dulu.');
        const h = hid(n); if (pzMembers(d, gid, pzRec(d, gid)).some(m => m.h === h)) return PP.ui.toast('Nama itu sudah ada.');
        rec.ex = oo(rec.ex); rec.ex[h] = n; wr(() => C().put(base() + '/ex/' + h, n)); syncScore(); return draw();
      }
      if (a === 'as') {
        const key = 'p' + p[1], h = p[2], as = curAs(); as[key] = oo(as[key]);
        if (as[key][h]) delete as[key][h]; else as[key][h] = 1;
        Object.keys(as).forEach(x => { if (!Object.keys(as[x]).length) delete as[x]; });
        if (!Object.keys(as).length) { delete rec.as; wr(() => C().del(base() + '/as')); } else { setLocalAs(as); wr(() => C().put(base() + '/as', as)); }
        syncScore(); return draw();
      }
      if (a === 'auto') { delete rec.as; wr(() => C().del(base() + '/as')); syncScore(); PP.ui.toast('Tugas dibagi ulang otomatis.'); return draw(); }
      if (a === 'clear') { if (!window.confirm || window.confirm('Hapus semua ceklis kelompok ini?')) { delete rec.ok; wr(() => C().del(base() + '/ok')); syncScore(); draw(); } }
    };
    const watch = () => {
      stop && stop(); stop = null; if (!k) { draw(); return; }
      stop = C().watch('rotasi/' + k, v => { d = norm(v || {}); cache[k] = d; const key = JSON.stringify([d.g, d.st, d.puz, d.skor]); if (key === sigKey) return; if (busy > 0 || typing()) { pend = true; return; } sigKey = key; pend = false; draw(); }, 3000);
    };
    return {
      html: '<div class="wrap narrow pp-st"><div class="panel fill pad rt scrollbox" id="pzBox"></div></div>',
      unmount() { stop && stop(); clearInterval(iv); unlisten(bag); root = null; },
      mount(r) {
        root = r; setTitle('Stasiun 2: Puzzle Fisik');
        listen(bag, r, 'click', e => { const b = e.target.closest('[data-pz]'); if (b) act2(b.dataset.pz); });
        listen(bag, r, 'change', e => {
          const t = e.target;
          if (t.id === 'pzK') { k = t.value; if (k) setK(k); d = null; gid = ''; draw(); watch(); }
          else if (t.id === 'pzG') { if (t.value) pick(t.value); }
          else if (t.id === 'pzN' && d && gid && !t.readOnly) { const v = t.value.trim().slice(0, 30); loc().n = v; wr(() => v ? C().put(base() + '/n', v) : C().del(base() + '/n')); }
        });
        listen(bag, r, 'keydown', e => { if (e.key === 'Enter' && e.target.id === 'pzAdd') { e.preventDefault(); act2('add'); } });
        draw(); watch();
        iv = setInterval(() => { if (pend && !busy && !typing()) { pend = false; draw(); } }, 1500);
      }
    };
  };

  /* =====================================================
     SCAN QR (kamera): tombol 📷 di bilah atas, membuka pemindai layar penuh.
     Memakai BarcodeDetector bawaan browser bila ada; bila tidak, memuat js/jsqr.js (hanya saat pertama kali dibutuhkan).
     Cadangan bila kamera tidak bisa dipakai: pilih/ambil foto kode QR.
     ===================================================== */
  const SCAN_JSQR = 'js/jsqr.js';
  let scanJsP = null, scanCv = null;
  const scanRaf = f => (window.requestAnimationFrame ? window.requestAnimationFrame(f) : setTimeout(f, 60));
  const scanCaf = h => (window.cancelAnimationFrame ? window.cancelAnimationFrame(h) : clearTimeout(h));
  const scanLoadJs = () => window.jsQR ? Promise.resolve(window.jsQR) : (scanJsP = scanJsP || new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = SCAN_JSQR;
    s.onload = () => window.jsQR ? res(window.jsQR) : rej(new Error('nodecoder'));
    s.onerror = () => { scanJsP = null; rej(new Error('nodecoder')); };
    document.head.appendChild(s);
  }));
  const scanDetector = (() => { try { return ('BarcodeDetector' in window) ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null; } catch (e) { return null; } })();
  let scanDet = scanDetector;
  const scanBytes = b => { const u = Uint8Array.from(b); try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { try { return new TextDecoder('windows-1252').decode(u); } catch (e2) { return String.fromCharCode.apply(null, u); } } };
  const scanDecode = async (src, maxSide) => {
    if (scanDet) { try { const r = await scanDet.detect(src); if (r && r.length) return String(r[0].rawValue || ''); return ''; } catch (e) { scanDet = null; } }
    const J = await scanLoadJs();
    const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height; if (!sw || !sh) return '';
    const k = Math.min(1, (maxSide || 640) / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    scanCv = scanCv || document.createElement('canvas'); scanCv.width = w; scanCv.height = h;
    const cx = scanCv.getContext('2d', { willReadFrequently: true }); cx.drawImage(src, 0, 0, w, h);
    const im = cx.getImageData(0, 0, w, h), r = J(im.data, im.width || w, im.height || h, { inversionAttempts: 'dontInvert' });
    return r ? (scanBytes(r.binaryData || []) || r.data || '') : '';
  };
  const scanUrl = t => { try { const u = new URL(String(t).trim()); return /^https?:$/.test(u.protocol) ? u : null; } catch (e) { return null; } };

  const Scan = { el: null, stream: null, raf: 0, facing: 'environment', busy: false, last: 0, found: false, key: null };
  const scanQ = s => Scan.el && Scan.el.querySelector(s);
  const scanMsg = (t, err) => { const m = scanQ('#scMsg'); if (m) { m.textContent = t; m.style.background = err ? 'rgba(160,30,30,.9)' : 'rgba(0,0,0,.6)'; } };
  const scanStopStream = () => { try { if (Scan.stream) Scan.stream.getTracks().forEach(t => t.stop()); } catch (e) { } Scan.stream = null; const v = scanQ('#scVideo'); if (v) { try { v.pause(); } catch (e) { } v.srcObject = null; } };
  const scanClose = () => {
    scanCaf(Scan.raf); scanStopStream();
    if (Scan.key) { document.removeEventListener('keydown', Scan.key, true); Scan.key = null; }
    if (Scan.el) { Scan.el.remove(); Scan.el = null; }
    Scan.found = false; Scan.busy = false;
  };
  const scanFound = txt => {
    Scan.found = true; scanCaf(Scan.raf); try { navigator.vibrate && navigator.vibrate(80); } catch (e) { }
    const u = scanUrl(txt), same = u && u.origin === location.origin, f = scanQ('#scFrame'); if (f) f.style.borderColor = '#ffd34d';
    const res = scanQ('#scRes'); if (!res) return;
    res.hidden = false;
    res.innerHTML = '<p class="scan-lab">Hasil scan</p><div class="scan-txt" id="scTxt">' + esc(String(txt).slice(0, 600)) + '</div>' +
      (u && !same ? '<p class="scan-warn">Tautan ke situs lain. Buka hanya bila kamu percaya sumbernya.</p>' : '') +
      '<div class="scan-row">' + (u ? '<button type="button" class="scan-btn scan-go" data-sc="go">' + (same ? '➜ Buka di aplikasi' : '↗ Buka tautan') + '</button>' : '') +
      '<button type="button" class="scan-btn" data-sc="copy">📋 Salin</button><button type="button" class="scan-btn" data-sc="again">🔁 Scan lagi</button></div>';
    Scan.text = String(txt); const b = res.querySelector('button'); if (b) b.focus();
  };
  const scanLoop = async () => {
    const v = scanQ('#scVideo'); if (!Scan.el || !v || Scan.found) return;
    if (v.readyState >= 2 && !Scan.busy && Date.now() - Scan.last > 140) {
      Scan.busy = true; Scan.last = Date.now();
      try { const t = await scanDecode(v, 640); if (t) { Scan.busy = false; return scanFound(t); } }
      catch (e) { if (String(e && e.message) === 'nodecoder') { Scan.busy = false; scanMsg('Pemindai belum lengkap: file js/jsqr.js belum ada di situs. Coba Chrome terbaru, atau unggah file itu ke repo.', true); return; } }
      Scan.busy = false;
    }
    Scan.raf = scanRaf(scanLoop);
  };
  const scanStart = async () => {
    scanStopStream(); Scan.found = false; const res = scanQ('#scRes'); if (res) res.hidden = true; const f = scanQ('#scFrame'); if (f) f.style.borderColor = '#7ed36b';
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { scanMsg('Kamera tidak tersedia di tampilan ini (butuh https). Pakai tombol Pilih foto.', true); return; }
    scanMsg('Membuka kamera…');
    try {
      const st = await md.getUserMedia({ audio: false, video: { facingMode: { ideal: Scan.facing }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (!Scan.el) { st.getTracks().forEach(t => t.stop()); return; }
      Scan.stream = st; const v = scanQ('#scVideo'); v.srcObject = st; v.setAttribute('playsinline', ''); v.muted = true;
      try { await v.play(); } catch (e) { }
      const tr = st.getVideoTracks()[0], cap = tr && tr.getCapabilities ? tr.getCapabilities() : null, tb = scanQ('[data-sc="torch"]'); if (tb) tb.hidden = !(cap && cap.torch);
      scanMsg('Arahkan kamera ke kode QR'); Scan.raf = scanRaf(scanLoop);
    } catch (e) {
      const n = e && e.name;
      scanMsg(n === 'NotAllowedError' || n === 'SecurityError' ? 'Izin kamera ditolak. Ketuk ikon gembok di kolom alamat, izinkan Kamera, lalu tekan Coba lagi.' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'Kamera tidak ditemukan. Pakai tombol Pilih foto.' : n === 'NotReadableError' ? 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu tekan Coba lagi.' : 'Kamera tidak bisa dibuka. Pakai tombol Pilih foto.', true);
      const rb = scanQ('[data-sc="retry"]'); if (rb) rb.hidden = false;
    }
  };
  const scanPhoto = async file => {
    if (!file) return; scanCaf(Scan.raf); scanMsg('Membaca foto…'); const f = scanQ('#scFrame');
    try {
      let src; try { src = await createImageBitmap(file); } catch (e) { src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(file); }); }
      const t = await scanDecode(src, 1400);
      if (t) { scanFound(t); } else { scanMsg('Kode QR tidak terbaca di foto itu. Coba foto yang lebih dekat dan terang.', true); if (f) f.style.borderColor = '#d2402f'; Scan.raf = scanRaf(scanLoop); }
    } catch (e) { scanMsg(String(e && e.message) === 'nodecoder' ? 'Pemindai belum lengkap: file js/jsqr.js belum ada di situs.' : 'Foto tidak bisa dibaca.', true); }
  };
  const scanAct = async a => {
    if (a === 'close') return scanClose();
    if (a === 'retry' || a === 'again') { const rb = scanQ('[data-sc="retry"]'); if (rb) rb.hidden = true; return scanStart(); }
    if (a === 'flip') { Scan.facing = Scan.facing === 'environment' ? 'user' : 'environment'; return scanStart(); }
    if (a === 'torch') { try { const tr = Scan.stream && Scan.stream.getVideoTracks()[0]; Scan.torch = !Scan.torch; await tr.applyConstraints({ advanced: [{ torch: Scan.torch }] }); } catch (e) { scanMsg('Senter tidak didukung di perangkat ini.', true); } return; }
    if (a === 'copy') { try { await navigator.clipboard.writeText(Scan.text || ''); PP.ui.toast('Teks disalin.'); } catch (e) { const t = scanQ('#scTxt'); if (t) { const r = document.createRange(); r.selectNodeContents(t); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } PP.ui.toast('Tekan lama teks untuk menyalin.'); } return; }
    if (a === 'go') {
      const u = scanUrl(Scan.text || ''); if (!u) return;
      if (u.origin === location.origin) { scanClose(); location.href = u.href; } else { try { window.open(u.href, '_blank', 'noopener'); } catch (e) { } }
    }
  };
  const scanOpen = () => {
    if (Scan.el) return;
    const el = document.createElement('div'); el.id = 'ppScan'; el.className = 'scan-ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pemindai QR');
    el.innerHTML = '<div class="scan-top"><b>📷 Scan QR</b><button type="button" class="scan-btn" data-sc="close">✕ Tutup</button></div>' +
      '<div class="scan-stage"><video id="scVideo" playsinline muted autoplay></video><div id="scFrame" class="scan-frame"></div><div id="scMsg" class="scan-msg" aria-live="polite">Membuka kamera…</div></div>' +
      '<div id="scRes" class="scan-res" hidden></div>' +
      '<div class="scan-bar"><button type="button" class="scan-btn" data-sc="retry" hidden>↻ Coba lagi</button><button type="button" class="scan-btn" data-sc="flip">🔄 Ganti kamera</button><button type="button" class="scan-btn" data-sc="torch" hidden>🔦 Senter</button>' +
      '<label class="scan-btn" for="scFile">🖼 Pilih foto</label><input type="file" id="scFile" accept="image/*" capture="environment" hidden></div>';
    document.body.appendChild(el); Scan.el = el; Scan.torch = false;
    el.addEventListener('click', e => { const b = e.target.closest('[data-sc]'); if (b) scanAct(b.dataset.sc); });
    el.querySelector('#scFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; scanPhoto(f); });
    Scan.key = e => { if (e.key === 'Escape') { e.stopPropagation(); scanClose(); } }; document.addEventListener('keydown', Scan.key, true);
    const c = el.querySelector('[data-sc="close"]'); if (c) c.focus();
    scanStart();
  };
  window.PPScan = { open: scanOpen, close: scanClose, decode: scanDecode };
  const scanHud = () => {
    const h = document.getElementById('hud'); if (!h) return false; if (document.getElementById('hudScan')) return true;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'hudScan'; b.className = 'hud-btn nosfx'; b.setAttribute('aria-label', 'Scan QR'); b.title = 'Scan QR';
    b.style.cssText = 'display:flex;align-items:center;justify-content:center;font-size:1.25rem;line-height:1;padding:0'; b.textContent = '📷';
    b.addEventListener('click', scanOpen); h.insertBefore(b, h.querySelector('.hud-exit') || null); return true;
  };
  if (!scanHud()) document.addEventListener('DOMContentLoaded', scanHud);
  setTimeout(scanHud, 1500); setTimeout(scanHud, 4000);

  /* =====================================================
     LAYAR PILIHAN STASIUN: satu kartu di menu utama, tiga stasiun di dalamnya
     (tombol memakai ukuran sendiri, tidak bergantung pada gaya baris menu utama)
     ===================================================== */
  PP.screens.stasiun_hub = function () {
    const card = (go, ic, t, d) => '<button type="button" class="hub-btn" data-go="' + go + '"><span class="hub-ic">' + ic + '</span><span class="hub-tx"><b class="hub-t">' + t + '</b><span class="hub-d">' + d + '</span></span></button>';
    return {
      html: '<div class="wrap narrow pp-st"><div class="panel fill pad rt scrollbox"><div class="ab-head"><div><h2 class="h-title" style="margin:0">Stasiun Pembelajaran</h2><p class="small" style="margin:0">Pilih stasiun yang sedang kamu kerjakan.</p></div></div>' +
        '<div class="hub-grid">' +
        card('misi_mandiri', '📖', 'Stasiun 1', 'Misi belajar mandiri: baca, video, eksplorasi, kuis') +
        card('puzzle_stasiun', '🧩', 'Stasiun 2', 'Puzzle fisik: unduh PDF, ceklis, nama kelompok') +
        card('lkpd_detektif', '🕵️', 'Stasiun 3', 'LKPD Detektif: kartu dan nilai kelompok') + '</div>' +
        '<div class="row"><button class="btn green" data-go="' + (isGuru() ? 'rotasi' : 'stasiun') + '">' + (isGuru() ? 'Buka Station Rotation' : 'Stasiun Saya') + '</button></div></div></div>',
      mount() { setTitle('Stasiun 1, 2, 3'); },
      unmount() { }
    };
  };

  /* =====================================================
     Menu utama: kartu Station Rotation (guru) / Stasiun Saya (siswa)
     ===================================================== */
  const baseMenu = PP.screens.menu;
  if (typeof baseMenu === 'function') {
    PP.screens.menu = function () {
      const r = baseMenu.apply(null, arguments);
      try {
        const t = document.createElement('template'); t.innerHTML = r.html;
        const g = t.content.querySelector('.menu-grid');
        if (g && !t.content.querySelector('[data-go="rotasi"],[data-go="stasiun"]')) {
          const go = isGuru() ? 'rotasi' : 'stasiun', ttl = isGuru() ? 'Station Rotation' : 'Stasiun Saya', dsc = isGuru() ? 'Kelompok, jadwal, dan timer.' : 'Lihat stasiun dan tugas kelompokmu.';
          g.insertAdjacentHTML('beforeend', '<button class="menu-card c8" data-go="' + go + '" style="--i:20"><span class="mc-ic"><span class="mc-plate" style="font-size:2.2rem">🔄</span></span><b>' + ttl + '</b><span class="mc-d">' + dsc + '</span></button>');
        }
        if (g && !t.content.querySelector('[data-go="stasiun_hub"]')) g.insertAdjacentHTML('beforeend', '<button class="menu-card c8" data-go="stasiun_hub" style="--i:21"><span class="mc-ic"><span class="mc-plate" style="font-size:2.2rem">🧭</span></span><b>Stasiun 1 · 2 · 3</b><span class="mc-d">Misi mandiri, puzzle, dan LKPD Detektif.</span></button>');
        r.html = t.innerHTML;
      } catch (e) { console.warn('[rotasi]', e); }
      return r;
    };
  }

  /* =====================================================
     Rekap Nilai: kolom "Nilai Stasiun" (rata-rata nilai kelompok)
     ===================================================== */
  if (window.PPRapor) {
    const R = PPRapor, i = R.HEAD.findIndex(h => h[0] === 'fn');
    if (!R.HEAD.some(h => h[0] === 'stn')) R.HEAD.splice(i < 0 ? R.HEAD.length : i, 0, ['stn', 'Nilai Stasiun']);
    if (!R.HEAD.some(h => h[0] === 'pzt')) { const j = R.HEAD.findIndex(h => h[0] === 'fn'); R.HEAD.splice(j < 0 ? R.HEAD.length : j, 0, ['pzt', 'Puzzle Stasiun 2 (selesai)'], ['pzn', 'Nilai Puzzle Stasiun 2'], ['dkt', 'Nilai LKPD Detektif'], ['mis', 'Nilai Misi Stasiun 1']); }
    const oAll = R.all, oCell = R.cell, oMine = R.mine;
    R.all = async function () {
      const res = await oAll.apply(this, arguments);
      try { const all = (await C().get('rotasi')) || {}; (res.rows || []).forEach(r => { const doc = all[normK(r.k)], nd = doc ? norm(doc) : null; r.stn = nd ? stnOf(nd, r.n) : ''; const z = nd ? pzOf(nd, r.n) : null; r.pzt = z ? z.t : ''; r.pzn = z ? z.n : ''; r.dkt = nd ? detOf(nd, r.n) : ''; r.mis = nd ? misOf(nd, r.n) : ''; }); } catch (e) { }
      return res;
    };
    R.mine = function () { const o = oMine.apply(this, arguments); try { ensure(o.k); } catch (e) { } return o; };
    R.cell = function (r, key) { if (key === 'mis') { return r.mis !== undefined ? r.mis : misOf(cache[normK(r.k)], r.n); } if (key === 'dkt') { return r.dkt !== undefined ? r.dkt : detOf(cache[normK(r.k)], r.n); } if (key === 'pzt' || key === 'pzn') { if (r[key] !== undefined) return r[key]; const z = pzOf(cache[normK(r.k)], r.n); return z ? (key === 'pzt' ? z.t : z.n) : ''; } if (key === 'stn') return r.stn !== undefined ? r.stn : stnOf(cache[normK(r.k)], r.n); return oCell.apply(this, arguments); };
  }
  try { const p = pickKelas(); if (p) ensure(p); } catch (e) { }

  window.PPRotasi = { ready: ensure, _t: { norm, state, stOf, stnOf, act, normK, fmt, arr } };
})();
