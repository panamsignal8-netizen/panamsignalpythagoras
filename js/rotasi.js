/* =========================================================
   STATION ROTATION — pembagian kelompok, jadwal rotasi, layar kelas (IFP),
   "Stasiun Saya" untuk siswa, nilai per stasiun, dan templat rencana pembelajaran.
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
  const JENIS = { o: 'Online mandiri', g: 'Dipimpin guru', k: 'Kolaborasi' };
  const IKON = { o: '💻', g: '👩‍🏫', k: '🤝' };
  const RUTE = [['', 'Tanpa tombol'], ['peta', 'Peta Petualangan'], ['materi_hub', 'Materi Pembelajaran'], ['buku', 'Buku Digital'], ['kuis', 'Kuis Interaktif'], ['games', 'Game dan Tantangan'], ['jelajah', 'Jelajah Dunia'], ['eksplorasiSlider', 'Eksplorasi Slider'], ['rangka3d', 'Rangka Atap 3D'], ['lkpd', 'LKPD Proyek']];
  const rLabel = r => (RUTE.filter(x => x[0] === r)[0] || [0, r])[1];
  const DEF_ST = [
    { i: 'A', n: 'Belajar Mandiri Online', j: 'o', t: 'Kerjakan pos di Peta Petualangan dan jawab kuisnya.', r: 'peta' },
    { i: 'B', n: 'Bimbingan Guru', j: 'g', t: 'Eksplorasi segitiga siku-siku bersama guru, lalu tanya jawab.', r: '' },
    { i: 'C', n: 'Kerja Kelompok LKPD', j: 'k', t: 'Selesaikan LKPD bersama kelompok.', r: 'lkpd' }
  ];
  const newDoc = () => ({ v: 1, dur: 15, st: DEF_ST.map(s => Object.assign({}, s)), g: [], run: { on: false, s: 0, a: 0 }, skor: {}, tj: '', tp: 'Teorema Pythagoras' });
  const norm = d => {                                // Firebase membuang array/objek kosong: pulihkan bentuknya
    d = d || {};
    const o = newDoc();
    o.dur = Math.max(5, Math.min(60, +d.dur || 15));
    const st = arr(d.st).map((s, i) => ({ i: String(s.i || 'ABCDE'[i] || i + 1), n: String(s.n || ''), j: JENIS[s.j] ? s.j : 'o', t: String(s.t || ''), r: String(s.r || '') }));
    if (st.length) o.st = st;
    o.g = arr(d.g).map(g => ({ i: String(g.i), n: String(g.n || ''), m: arr(g.m).map(String) }));
    o.run = Object.assign({ on: false, s: 0, a: 0 }, d.run || {}); o.run.on = !!o.run.on; o.run.s = +o.run.s || 0; o.run.a = +o.run.a || 0;
    o.skor = d.skor && typeof d.skor === 'object' ? d.skor : {};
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

  /* =====================================================
     GURU: pengatur Station Rotation
     ===================================================== */
  PP.screens.rotasi = function () {
    let k = pickKelas(), d = null, names = [], tab = 'kel', tmr = 0, tk = 0, unG = null, root = null, fail = false; const bag = [];
    const $ = s => root && root.querySelector(s);
    const saveSoon = () => { clearTimeout(tmr); tmr = setTimeout(async () => { const ok = await C().put('rotasi/' + k, d); const s = $('#rtSv'); if (s) s.textContent = ok ? 'Tersimpan ✓' : 'Belum tersimpan, coba lagi'; }, 500); };
    const unassigned = () => names.filter(n => !d.g.some(g => g.m.some(m => sameN(m, n))));

    const tabKel = () => {
      const un = unassigned(), gn = d.g.length || d.st.length;
      return `<div class="rt-row"><label class="ab-f">Jumlah kelompok<input class="rt-in" type="number" id="rtGn" min="2" max="8" value="${gn}" style="width:90px"></label><button class="btn green" data-rt="auto">Bagi otomatis (acak)</button></div>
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
        <label>Tombol langsung ke</label><select data-f="st|${i}|r">${RUTE.map(r => `<option value="${r[0]}" ${r[0] === s.r ? 'selected' : ''}>${r[1]}</option>`).join('')}</select></div>`).join('')}</div>`;
    const tabJad = () => {
      const rounds = d.st.map((_, i) => i);
      return `<div class="rt-row"><label class="ab-f">Lama tiap rotasi (menit)<input class="rt-in" type="number" id="rtDur" min="5" max="60" value="${d.dur}" style="width:110px"></label>
        <button class="btn green" data-rt="start">▶ Mulai</button><button class="btn" data-rt="pause">⏸ Jeda</button><button class="btn blue" data-rt="next">⏭ Rotasi berikutnya</button><button class="btn" data-rt="reset">↺ Ulang</button></div>
        <div class="rt-g"><b id="rtJs"></b> · <b id="rtJt" style="font-size:1.4rem"></b></div>
        <div class="rt-row"><button class="btn gold" data-rt="layar">🖥️ Buka layar kelas (IFP)</button></div>
        ${d.g.length ? `<div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th>${rounds.map(r => `<th>Rotasi ${r + 1}</th>`).join('')}</tr></thead><tbody>${d.g.map((g, gi) => `<tr><th>${esc(g.n)}</th>${rounds.map(r => { const s = stOf(d, gi, r); return `<td>${esc(s.i)} · ${esc(s.n)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="err">Bagi kelompok dulu di tab Kelompok.</p>'}`;
    };
    const avg = gid => { const v = d.st.map(s => (d.skor[gid] || {})[s.i]).filter(x => x !== undefined && x !== '' && isFinite(x)).map(Number); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : '-'; };
    const tabNil = () => d.g.length ? `<p class="rt-note">Isi nilai 0 sampai 100 untuk tiap kelompok di tiap stasiun (hasil LKPD, pengamatan di stasiun guru, dan seterusnya). Rata-ratanya muncul di Rekap Nilai, kolom Nilai Stasiun.</p>
      <div class="rt-scroll"><table class="rt-tb"><thead><tr><th>Kelompok</th>${d.st.map(s => `<th>${esc(s.i)} · ${esc(s.n)}</th>`).join('')}<th>Rata-rata</th></tr></thead><tbody>${d.g.map(g => `<tr><th>${esc(g.n)}</th>${d.st.map(s => `<td><input type="number" min="0" max="100" data-sk="${esc(g.i)}|${esc(s.i)}" value="${esc((d.skor[g.i] || {})[s.i] == null ? '' : d.skor[g.i][s.i])}" aria-label="Nilai ${esc(g.n)} stasiun ${esc(s.i)}"></td>`).join('')}<td data-avg="${esc(g.i)}"><b>${avg(g.i)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="err">Bagi kelompok dulu di tab Kelompok.</p>';
    const tplText = () => {
      const S = d.st.length, tot = S * d.dur, lines = [];
      lines.push('RENCANA PEMBELAJARAN: STATION ROTATION', '', 'Mata pelajaran : Matematika', 'Kelas          : ' + kLabel(k), 'Topik          : ' + (d.tp || '-'), 'Model          : Station Rotation (' + S + ' stasiun x ' + d.dur + ' menit)', 'Alokasi waktu  : ' + (tot + 20) + ' menit (pembukaan 10, rotasi ' + tot + ', penutup 10)', '', 'TUJUAN PEMBELAJARAN', d.tj || '(isi tujuan pembelajaran)', '', 'LANGKAH PEMBELAJARAN', '1. Pembukaan (10 menit): salam, apersepsi, pembagian kelompok, penjelasan aturan rotasi dan tanda bel.', '2. Kegiatan inti, rotasi stasiun (' + tot + ' menit):');
      d.st.forEach((_, r) => { lines.push('   Rotasi ' + (r + 1) + ' (' + d.dur + ' menit)'); d.g.forEach((g, gi) => { const s = stOf(d, gi, r); lines.push('     ' + g.n + ' -> Stasiun ' + s.i + ' ' + s.n + ' (' + JENIS[s.j] + '). ' + s.t); }); });
      lines.push('3. Penutup (10 menit): refleksi (menu Refleksi), tiket keluar berupa kuis singkat, penyimpulan bersama.', '', 'PENILAIAN');
      d.st.forEach(s => lines.push('- Stasiun ' + s.i + ' ' + s.n + ': ' + (s.j === 'o' ? 'skor otomatis dari kuis dan game di aplikasi' : s.j === 'g' ? 'pengamatan dan tanya jawab oleh guru' : 'rubrik hasil kerja kelompok (LKPD)')));
      lines.push('Nilai stasiun dicatat guru di Station Rotation, tab Nilai, dan muncul di Rekap Nilai (kolom Nilai Stasiun).');
      return lines.join('\n');
    };
    const tabTpl = () => `<label class="ab-f">Topik<input class="rt-in" data-f="tp" maxlength="80" value="${esc(d.tp)}"></label>
      <label class="ab-f">Tujuan pembelajaran<textarea class="rt-in" data-f="tj" rows="4" maxlength="600" placeholder="Tulis tujuan pembelajaran, satu per baris">${esc(d.tj)}</textarea></label>
      <div class="rt-row"><button class="btn green" data-rt="copy">Salin teks</button><button class="btn blue" data-rt="doc">Unduh Word (.doc)</button></div>
      <pre class="rt-pre" id="rtOut">${esc(tplText())}</pre>`;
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
      n = Math.max(2, Math.min(8, +n || 3)); const sh = shuffle(names);
      d.g = Array.from({ length: n }, (_, i) => ({ i: 'g' + (i + 1), n: 'Kelompok ' + (i + 1), m: [] }));
      sh.forEach((nm, i) => d.g[i % n].m.push(nm)); d.skor = {}; C().put('rotasi/' + k, d); draw();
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
          else if (a === 'layar') { setK(k); PP.go('rotasi-layar'); }
          else if (a === 'copy') { const t = tplText(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => PP.ui.toast('Teks disalin.'), () => PP.ui.modal('<h3>Salin teks</h3><textarea class="csvbox" readonly rows="10">' + esc(t) + '</textarea><div class="row end"><button class="btn" data-close>Tutup</button></div>')); }
          else if (a === 'doc') { const h = '<html><head><meta charset="utf-8"></head><body><div style="white-space:pre-wrap;font-family:Arial;font-size:11pt">' + esc(tplText()) + '</div></body></html>'; const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + h], { type: 'application/msword' })); l.download = 'rencana_station_rotation_' + k + '.doc'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 3000); }
        });
        listen(bag, r, 'change', e => {
          const t = e.target;
          if (t.id === 'rtK') { k = t.value; if (k) setK(k); load(); }
          else if (t.id === 'rtSc') { const n = +t.value; while (d.st.length < n) { const i = d.st.length; d.st.push({ i: 'ABCDE'[i], n: 'Stasiun ' + 'ABCDE'[i], j: 'o', t: '', r: '' }); } d.st.length = n; saveSoon(); draw(); }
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
    const oAll = R.all, oCell = R.cell, oMine = R.mine;
    R.all = async function () {
      const res = await oAll.apply(this, arguments);
      try { const all = (await C().get('rotasi')) || {}; (res.rows || []).forEach(r => { const doc = all[normK(r.k)]; r.stn = doc ? stnOf(norm(doc), r.n) : ''; }); } catch (e) { }
      return res;
    };
    R.mine = function () { const o = oMine.apply(this, arguments); try { ensure(o.k); } catch (e) { } return o; };
    R.cell = function (r, key) { if (key === 'stn') return r.stn !== undefined ? r.stn : stnOf(cache[normK(r.k)], r.n); return oCell.apply(this, arguments); };
  }
  try { const p = pickKelas(); if (p) ensure(p); } catch (e) { }

  window.PPRotasi = { ready: ensure, _t: { norm, state, stOf, stnOf, act, normK, fmt, arr } };
})();
