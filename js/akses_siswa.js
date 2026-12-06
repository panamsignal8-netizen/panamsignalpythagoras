/* =========================================================
   AKSES SISWA — pembeda tampilan akun Guru dan akun Siswa.
   Dimuat PALING AKHIR (setelah js/presentasi_hub.js), membungkus layar yang sudah ada
   tanpa mengubah berkas lain.
   1. Menu utama: siswa tidak melihat Kegiatan Pendahuluan dan Tujuan Pembelajaran.
      Kartu Buku Digital dihapus dari menu (untuk guru dan siswa).
   2. Materi Pembelajaran: kartu Buku Digital dimasukkan ke sini (guru dan siswa).
   3. Absen Kehadiran: siswa hanya melihat riwayat absennya sendiri, tanpa "Masuk Guru".
   4. Rekap Nilai: siswa hanya melihat riwayat nilainya sendiri, tanpa "Masuk Guru".
   5. Rekap dan Upload: siswa tidak melihat Buat Soal.
   Made by Didit Fakhrullah
   ========================================================= */
(function () {
  'use strict';
  if (!window.PP || !PP.screens) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isGuru = () => { try { return !!PP.isTeacher(); } catch (e) { return false; } };

  /* bungkus satu layar: fn(layarAsli, argumen) mengembalikan hasil layar */
  function wrap(name, fn) {
    const base = PP.screens[name];
    if (typeof base !== 'function') return;
    PP.screens[name] = function () { return fn(base, arguments); };
  }
  /* ubah html hasil layar lewat DOM: edit(content) */
  function editHtml(res, edit) {
    try {
      const t = document.createElement('template');
      t.innerHTML = res.html;
      edit(t.content);
      res.html = t.innerHTML;
    } catch (e) { console.warn('[akses_siswa]', e); }
    return res;
  }

  /* ---------- 1. Menu utama ---------- */
  wrap('menu', (base, args) => editHtml(base.apply(null, args), c => {
    const hide = ['buku'].concat(isGuru() ? [] : ['pendahuluan', 'tujuan']);
    hide.forEach(k => c.querySelectorAll('.menu-card[data-go="' + k + '"]').forEach(n => n.remove()));
  }));

  /* ---------- 2. Materi Pembelajaran: tambah Buku Digital ---------- */
  const BUKU_CARD = '<button class="mh-card" data-mh="buku" style="--c:#0ea5e9;--i:6"><span class="mh-ico" aria-hidden="true">📖</span><span class="mh-lab">BUKU</span><b>Buku Digital</b><span class="mh-d">Baca materi halaman demi halaman seperti buku asli.</span><span class="mh-foot"><span class="mh-go">Baca Buku ➜</span></span></button>';
  wrap('materi_hub', (base, args) => editHtml(base.apply(null, args), c => {
    const g = c.querySelector('.mh-grid');
    if (g && !c.querySelector('[data-mh="buku"]')) g.insertAdjacentHTML('beforeend', BUKU_CARD);
  }));

  /* ---------- 5. Rekap dan Upload: siswa tanpa Buat Soal ---------- */
  wrap('lomba', (base, args) => {
    const r = base.apply(null, args);
    if (isGuru()) return r;
    return editHtml(r, c => {
      c.querySelectorAll('[data-lb="buatsoal"]').forEach(n => n.remove());
      const rk = c.querySelector('[data-lb="rekap"]');
      if (rk) {
        rk.querySelectorAll('.lb-tag').forEach(n => n.remove());
        const d = rk.querySelector('.lb-d'); if (d) d.textContent = 'Riwayat nilaimu sendiri.';
      }
    });
  });
  /* tautan langsung #buatsoal juga ditutup untuk siswa */
  wrap('buatsoal', (base, args) => {
    if (isGuru()) return base.apply(null, args);
    return { html: '<div class="wrap narrow"><div class="panel pad center"><h2 class="h-title">Khusus Guru</h2><p>Fitur Buat Soal hanya tersedia untuk akun guru.</p><button class="btn green" data-go="menu">Ke Menu Utama</button></div></div>' };
  });

  /* ---------- 3. Absen Kehadiran: riwayat absen siswa sendiri ---------- */
  const ST = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa' };
  const ROM = { VII: 7, VIII: 8, IX: 9 };
  const kelasProfil = () => {
    const raw = String((window.PPStore && PPStore.data && PPStore.data.kelas) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = raw.match(/^(VIII|VII|IX|7|8|9)([A-J])$/);
    return m ? (ROM[m[1]] || m[1]) + m[2] : '';
  };
  const tglId = d => { try { return new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };

  wrap('absen', (base, args) => {
    if (isGuru()) return base.apply(null, args);
    return {
      html: '<div class="wrap narrowish"><div class="panel fill pad ab" id="abSw"></div></div>',
      mount(root) {
        const box = root.querySelector('#abSw');
        const nm = String(PP.nm ? PP.nm() : '').trim().toLowerCase();
        let kelas = kelasProfil();
        const head = '<div class="ab-head"><span class="ab-ic">' + (PP.ICONS && PP.ICONS.absen || '') + '</span><div><h2 class="h-title" style="margin:0">Riwayat Absen Saya</h2><p class="small" style="margin:0">Hanya kehadiranmu sendiri yang tampil di sini.</p></div></div>';
        const pick = () => {
          box.innerHTML = head + '<label class="ab-f">Pilih kelasmu <select id="abSwK" aria-label="Pilih kelas"><option value="">— pilih kelas —</option>' +
            PPAbsen.KELAS.map(k => '<option value="' + k + '">' + esc(PPAbsen.kelasLabel(k)) + '</option>').join('') + '</select></label>';
          box.querySelector('#abSwK').onchange = e => { kelas = e.target.value; if (kelas) load(); };
        };
        const load = async () => {
          box.innerHTML = head + '<p class="small">Memuat riwayat absenmu…</p>';
          let me = null, hist = [];
          try {
            const ros = (await PPCloud.get('absen/roster/' + kelas)) || {};
            me = Object.keys(ros).filter(id => ros[id] && typeof ros[id].n === 'string').map(id => ({ id, nama: ros[id].n })).find(s => s.nama.trim().toLowerCase() === nm) || null;
            if (me) {
              const all = await PPAbsen.loadAll(kelas);
              hist = Object.keys(all).filter(d => all[d] && all[d][me.id]).sort().reverse().map(d => [d, all[d][me.id]]);
            }
            if (!me && !(PPCloud.online && PPCloud.online())) {             // mode lokal: pakai data di perangkat ini
              const D = PPAbsen.data(), s = (D.siswa || []).find(x => x.nama.trim().toLowerCase() === nm);
              if (s) { me = s; hist = Object.keys(D.rekam || {}).filter(d => D.rekam[d] && D.rekam[d][s.id]).sort().reverse().map(d => [d, D.rekam[d][s.id]]); }
            }
          } catch (e) {
            box.innerHTML = head + '<p class="small">Riwayat belum bisa dimuat. Periksa koneksi lalu coba lagi.</p><button class="btn sm" id="abSwRe">Coba lagi</button>';
            box.querySelector('#abSwRe').onclick = load; return;
          }
          if (!me) {
            box.innerHTML = head + '<p class="small">Namamu belum ada di daftar ' + esc(PPAbsen.kelasLabel(kelas)) + '. Pastikan penulisan namamu sama dengan daftar guru, atau minta guru menambahkannya.</p><button class="btn sm" id="abSwGanti">Ganti kelas</button>';
            box.querySelector('#abSwGanti').onclick = pick; return;
          }
          const c = { H: 0, I: 0, S: 0, A: 0 };
          hist.forEach(h => { if (c[h[1]] !== undefined) c[h[1]]++; });
          box.innerHTML = head + '<p class="small" style="margin:6px 0"><b>' + esc(PP.nm()) + '</b> · ' + esc(PPAbsen.kelasLabel(kelas)) + '</p>' +
            '<div class="ab-sum"><span class="pill ok">Hadir ' + c.H + '</span><span class="pill">Izin ' + c.I + '</span><span class="pill">Sakit ' + c.S + '</span><span class="pill no">Alpa ' + c.A + '</span></div>' +
            '<div class="ab-list scrollbox ro">' + (hist.length ? hist.map((h, i) => '<div class="ab-row"><span class="ab-n">' + (i + 1) + '</span><span class="ab-name">' + esc(tglId(h[0])) + '</span><span class="ab-ro ab-' + esc(h[1]) + '">' + esc(ST[h[1]] || h[1]) + '</span></div>').join('') : '<p class="small" style="text-align:center">Belum ada catatan absen untukmu.</p>') + '</div>';
        };
        kelas ? load() : pick();
      }
    };
  });

  /* ---------- 4. Rekap Nilai: riwayat nilai siswa sendiri ---------- */
  wrap('rekap', (base, args) => {
    if (isGuru()) return base.apply(null, args);
    return {
      html: '<div class="wrap"><div class="panel fill pad rk"><div class="rk-head"><span class="rk-ic"><img src="assets/lomba/ikon/ikon_rapor.png" alt="" class="px"></span><div><h2 class="h-title" style="margin:0">Riwayat Nilai Saya</h2><p class="small" style="margin:0">Hasil belajarmu dalam game ini.</p></div></div><div class="rk-body" id="rkSw"></div></div></div>',
      mount(root) {
        try { PPRapor.push(true); } catch (e) { }                         // tetap kirim nilai ke guru seperti sebelumnya
        const box = root.querySelector('#rkSw');
        try {
          const r = Object.assign({ id: PPNet.id() }, PPRapor.mine());
          const rows = PPRapor.HEAD.map(c => '<tr><th scope="row">' + esc(c[1]) + '</th><td>' + esc(PPRapor.cell(r, c[0])) + '</td></tr>').join('');
          box.innerHTML = '<div class="rk-scroll"><table class="rk-tbl"><tbody>' + rows + '</tbody></table></div><p class="small ab-note">Data ini hanya milikmu. Rekap seluruh kelas hanya bisa dibuka oleh guru.</p>';
        } catch (e) {
          box.innerHTML = '<p class="small">Riwayat nilai belum bisa ditampilkan. Coba lagi nanti.</p>';
        }
      }
    };
  });
})();
