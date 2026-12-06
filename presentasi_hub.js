/* Presentasi Kelas: menu fitur di dalam Presentasi Kelas.
   MUAT FILE INI PALING AKHIR (setelah semua skrip lain, termasuk flip.js).
   Layar Presentasi Kelas yang lama TIDAK diubah: ia hanya dipindah namanya menjadi
   'presentasi_kelas' saat file ini jalan, lalu dibuka dari menu ini. */
(function () {
  'use strict';
  PP.screens = PP.screens || {};
  const PDF = 'media/kartu-detektif-pythagoras.pdf';
  const PROYEK = ['lkpd'];   // nama asli layar LKPD Proyek (kartu menu + TITLES di app.js)

  const lama = PP.screens.presentasi;
  if (lama && !lama.__hub && !PP.screens.presentasi_kelas) PP.screens.presentasi_kelas = lama;

  function ubin(go, ikon, judul, ket, warna, pita) {
    return `<button data-go="${go}" style="position:relative;text-align:left;border:0;border-radius:16px;padding:16px 16px 14px;cursor:pointer;color:#fff;background:${warna};border:3px solid rgba(59,35,20,.6);box-shadow:0 4px 0 #3b2314;font-family:Nunito,sans-serif">
      ${pita ? `<span style="position:absolute;top:8px;right:8px;background:#e5484d;color:#fff;border-radius:6px;padding:2px 8px;font:800 10px Nunito,sans-serif">${pita}</span>` : ''}
      <div style="font-size:34px;line-height:1">${ikon}</div>
      <b style="display:block;font-size:16px;margin:6px 0 3px">${judul}</b>
      <span style="font-size:12.5px;opacity:.92;line-height:1.4">${ket}</span></button>`;
  }

  const hub = function () {
    const proyek = PROYEK.find(k => PP.screens[k]);
    const adaLama = !!PP.screens.presentasi_kelas;
    return {
      title: 'Presentasi Kelas',
      html: `<div style="max-width:560px;margin:0 auto;padding:0 10px 100px">
        <div style="background:#fffaf0;border:3px solid #3b2314;border-radius:18px;box-shadow:0 5px 0 #3b2314;padding:16px">
          <h2 style="margin:0 0 4px;font:800 20px Nunito,sans-serif;color:#3b2314">🎤 Presentasi Kelas</h2>
          <p style="margin:0 0 12px;font-size:13px;color:#6b7280">Pilih fitur yang ingin dibuka.</p>
          <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
            ${adaLama ? ubin('presentasi_kelas', '🖼️', 'Presentasi Kelas', 'Tambah foto, video, atau slide, lalu tayangkan bersama di kelas.', 'linear-gradient(135deg,#c98b4d,#8f5a28)') : ''}
            ${ubin('lkpd_detektif', '🔍', 'LKPD Detektif', 'Kerja kelompok dengan kartu fisik, nilai langsung, dan presentasi otomatis.', 'linear-gradient(135deg,#9b6be0,#6d3fc0)', 'BARU')}
            ${proyek ? ubin('proyek', '📁', 'LKPD Proyek', 'Lembar kerja proyek.', 'linear-gradient(135deg,#43b040,#1fa588)') : ''}
          </div>
          <a href="${PDF}" download="Kartu-Detektif-Pythagoras.pdf" style="display:flex;align-items:center;gap:10px;margin-top:14px;padding:10px 14px;border:3px dashed #3b2314;border-radius:12px;background:#fff0c4;color:#3b2314;text-decoration:none;font:800 14px Nunito,sans-serif">
            <span style="font-size:26px">📥</span><span>Media Kartu Detektif (PDF)<br><small style="font-weight:600;color:#475569">Unduh dan cetak kartu fisik untuk LKPD Detektif</small></span></a>
        </div>
        <p style="text-align:center;color:#fff;font-size:11px;margin-top:14px;text-shadow:0 1px 2px #0008">Made by Didit Fakhrullah</p>
      </div>`,
      mount(root) {
        root.querySelectorAll('[data-go]').forEach(b => {
          b.onclick = () => {
            let t = b.dataset.go;
            if (t === 'proyek') t = PROYEK.find(k => PP.screens[k]);
            if (t) PP.go(t);
          };
        });
      }
    };
  };
  hub.__hub = true;
  PP.screens.presentasi = hub;

  PP.screens.lkpd_detektif = function () {
    return {
      title: 'LKPD Detektif',
      html: `<div style="position:relative;width:100%;height:calc(100vh - 150px);height:calc(100dvh - 150px);min-height:520px">
        <button id="ldBack" style="position:absolute;top:6px;right:10px;z-index:2;border-radius:10px;padding:5px 12px;background:#f5a83a;color:#3b2314;border:3px solid #3b2314;font:800 13px Nunito,sans-serif;cursor:pointer">◀ Menu Presentasi</button>
        <iframe src="lkpd-detektif.html" title="LKPD Detektif" allow="fullscreen" allowtransparency="true" style="width:100%;height:100%;border:0;border-radius:14px;background:transparent"></iframe>
      </div>`,
      mount(root) {
        const ht = document.getElementById('hudTitle'); if (ht) ht.textContent = 'LKPD Detektif';   // TITLES di app.js tidak mengenal layar baru
        root.querySelector('#ldBack').onclick = () => PP.go('presentasi');
      }
    };
  };
})();
