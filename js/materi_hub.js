/* =========================================================
   MATERI HUB — Halaman utama materi Teorema Pythagoras
   Menampilkan 6 bab + 3 cerita sebagai kartu bergambar yang jelas.
   PP.screens.materi_hub  →  masuk dari menu "Materi Pembelajaran"
   Made by Didit Fakhrullah
   ========================================================= */
(function () {
  'use strict';

  const BAB = [
    {
      id: 'bab1', label: 'BAB 1', title: 'Mengenal Segitiga Siku-Siku',
      desc: 'Sudut 90°, sisi tegak, alas, dan hipotenusa.',
      icon: '📐', color: '#3b82f6', lessons: ['1', '2'],
      btn: 'Pelajari Bab 1', route: 'materi/1'
    },
    {
      id: 'bab2', label: 'BAB 2', title: 'Rumus Teorema Pythagoras',
      desc: 'c² = a² + b². Simulasi persegi pada setiap sisi segitiga.',
      icon: '🔢', color: '#8b5cf6', lessons: ['3', '3b'],
      btn: 'Pelajari Bab 2', route: 'materi/3'
    },
    {
      id: 'bab3', label: 'BAB 3', title: 'Contoh Perhitungan',
      desc: 'Latihan mencari sisi yang belum diketahui. Tabel segitiga Pythagoras.',
      icon: '✏️', color: '#10b981', lessons: ['4'],
      btn: 'Pelajari Bab 3', route: 'materi/4'
    },
    {
      id: 'bab4', label: 'BAB 4', title: 'Penerapan & Soal Cerita',
      desc: 'Tali tiang, diagonal, trapesium, layang-layang, jembatan.',
      icon: '🏗️', color: '#f59e0b', lessons: ['5'],
      btn: 'Pelajari Bab 4', route: 'materi/5'
    },
    {
      id: 'bab5', label: 'BAB 5', title: 'Kebalikan Teorema Pythagoras',
      desc: 'Periksa apakah tiga sisi membentuk segitiga siku-siku.',
      icon: '🔄', color: '#ef4444', lessons: ['6'],
      btn: 'Pelajari Bab 5', route: 'materi/6'
    },
    {
      id: 'bab6', label: 'BONUS', title: 'Rangka Atap 3D Interaktif',
      desc: 'Model 3D miniatur rangka atap. Seret untuk memutar, zoom untuk memperbesar.',
      icon: '🏗', color: '#06b6d4', lessons: [],
      btn: 'Buka Model 3D', route: 'rangka3d'
    }
  ];

  const KELOMPOK = [
    {
      id: 'kd', label: 'Kelompok Dasar',
      title: 'Pembuktian Persegi Satuan',
      desc: 'a=3, b=4, c=5 → tempelkan tiga persegi. LKPD ukuran a=6, b=8, c=10.',
      icon: '🟩', color: '#16a34a', route: 'materi/3'
    },
    {
      id: 'ks', label: 'Kelompok Sedang',
      title: 'Miniatur Rangka Atap',
      desc: 'a=5, b=12, c=13 → hitung kayu miring. LKPD ukuran a=8, b=15, c=17.',
      icon: '🏠', color: '#d97706', route: 'rangka3d'
    },
    {
      id: 'km', label: 'Kelompok Mahir',
      title: 'Jalur Landai (Ramp)',
      desc: 'a=12, b=16, c=20 → prisma segitiga ramah disabilitas.',
      icon: '♿', color: '#7c3aed', route: 'materi/6'
    }
  ];

  /* ── Gaya halaman (disuntikkan sekali) ── */
  const CSS = `
  .mh-page{max-width:1040px!important;overflow-y:auto;overflow-x:hidden;min-height:0;padding-bottom:18px}
  .mh-page>*{flex:none}
  .mh-hero{position:relative;overflow:hidden;display:flex;align-items:center;gap:16px;padding:16px 20px;border:4px solid #3b2314;border-radius:20px;background:linear-gradient(135deg,#ffe38a,#f5b83d 55%,#e89a22);box-shadow:inset 0 0 0 3px #fff2bd,0 5px 0 #3b2314}
  .mh-hero::after{content:"";position:absolute;right:-40px;top:-50px;width:190px;height:190px;border-radius:50%;background:rgba(255,255,255,.22)}
  .mh-hico{flex:0 0 auto;width:64px;height:64px;display:grid;place-items:center;font-size:36px;border-radius:18px;background:#fffaf0;border:3px solid #3b2314;box-shadow:0 3px 0 #3b2314;animation:mhFloat 3s ease-in-out infinite}
  .mh-hero h2{margin:0;font-family:var(--display,inherit);font-size:clamp(1.2rem,3.4vw,1.8rem);color:#3b2314;line-height:1.15}
  .mh-hero p{margin:4px 0 0;font-size:clamp(.78rem,1.7vw,.95rem);color:#5a3a1b;font-weight:700}
  .mh-hdeco{margin-left:auto;display:flex;gap:6px;position:relative;z-index:1}
  .mh-hdeco i{font-style:normal;font:800 15px Nunito,sans-serif;color:#3b2314;background:#fffaf0;border:2px solid #3b2314;border-radius:10px;padding:5px 9px;box-shadow:0 2px 0 #3b2314}
  .mh-hdeco i:nth-child(1){transform:rotate(-6deg)}.mh-hdeco i:nth-child(3){transform:rotate(6deg)}
  .mh-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:14px}
  .mh-card{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:6px;text-align:left;cursor:pointer;color:#fff;font-family:Nunito,sans-serif;min-height:200px;padding:16px 14px 14px;border:3px solid rgba(0,0,0,.3);border-radius:20px;background:var(--c);box-shadow:0 5px 0 rgba(0,0,0,.32),0 10px 18px rgba(0,0,0,.14);transition:transform .16s,box-shadow .16s;animation:mhPop .45s both;animation-delay:calc(var(--i,0)*.06s)}
  .mh-card::before{content:"";position:absolute;inset:0;background:linear-gradient(160deg,rgba(255,255,255,.30),rgba(255,255,255,0) 45%,rgba(0,0,0,.18));pointer-events:none}
  .mh-card::after{content:"";position:absolute;right:-34px;bottom:-44px;width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.14);pointer-events:none}
  .mh-card:hover{transform:translateY(-4px) rotate(-.4deg);box-shadow:0 9px 0 rgba(0,0,0,.32),0 16px 24px rgba(0,0,0,.18)}
  .mh-card:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.32)}
  .mh-card>*{position:relative;z-index:1}
  .mh-ico{width:60px;height:60px;display:grid;place-items:center;font-size:34px;line-height:1;border-radius:18px;background:rgba(255,255,255,.26);border:3px solid rgba(255,255,255,.65);box-shadow:inset 0 -4px 0 rgba(0,0,0,.14),0 3px 0 rgba(0,0,0,.2)}
  .mh-card:hover .mh-ico{animation:mhWig .5s}
  .mh-lab{align-self:flex-start;font-weight:800;font-size:11px;letter-spacing:.08em;background:rgba(0,0,0,.25);border-radius:999px;padding:2px 10px}
  .mh-card b{font-size:16px;line-height:1.25;text-shadow:0 1px 0 rgba(0,0,0,.25)}
  .mh-d{font-size:12.5px;line-height:1.4;opacity:.95}
  .mh-foot{margin-top:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .mh-go{background:#fff;color:#3b2314;border-radius:999px;padding:3px 12px;font-weight:800;font-size:12px;box-shadow:0 2px 0 rgba(0,0,0,.25)}
  .mh-pg{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:800;background:rgba(0,0,0,.25);border-radius:999px;padding:3px 10px}
  .mh-pg i{display:block;width:46px;height:7px;border-radius:9px;background:rgba(255,255,255,.35);overflow:hidden}.mh-pg i b{display:block;height:100%;background:#fff;border-radius:9px;text-shadow:none}
  .mh-card.sm{min-height:150px;padding:12px;gap:4px}.mh-card.sm .mh-ico{width:44px;height:44px;font-size:24px;border-radius:14px}.mh-card.sm b{font-size:14px}.mh-card.sm .mh-d{font-size:11.5px}
  .mh-sec{position:relative;border:4px solid #3b2314;border-radius:20px;background:linear-gradient(#fcedc0,#f3d994);box-shadow:inset 0 0 0 3px #fff4d2,0 5px 0 rgba(36,20,8,.5);padding:14px 16px 16px}
  .mh-sec>h3{display:flex;align-items:center;gap:10px;margin:0 0 4px;font-size:1.1rem;color:#3b2314}
  .mh-sec>h3 em{font-style:normal;display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:#fffaf0;border:3px solid #3b2314;font-size:18px;box-shadow:0 2px 0 #3b2314}
  .mh-sec>p{margin:0 0 12px;font-size:.85rem;color:#5a3a1b}
  .mh-row{display:flex;flex-wrap:wrap;gap:10px}
  .mh-row .btn{flex:1 1 180px}
  .mh-grid.k{grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:12px}
  .mh-by{text-align:right;color:#fff;font-size:11px;text-shadow:0 1px 2px #0008}
  @keyframes mhPop{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
  @keyframes mhFloat{50%{transform:translateY(-4px) rotate(-3deg)}}
  @keyframes mhWig{25%{transform:rotate(-10deg) scale(1.08)}75%{transform:rotate(10deg) scale(1.08)}}
  @media (max-width:560px){.mh-hdeco{display:none}.mh-hero{padding:12px}.mh-hico{width:50px;height:50px;font-size:28px}}
  @media (prefers-reduced-motion:reduce){.mh-card,.mh-hico{animation:none!important}}`;

  /* ── Progres per bab: bar kecil + persen ── */
  function progress(lessons) {
    if (!lessons || !lessons.length) return '';
    const S = window.PPStore;
    if (!S) return '';
    const done = lessons.filter(l => S.data.materiSeen && S.data.materiSeen[l]).length;
    if (!done) return '';
    const pct = Math.round(done / lessons.length * 100);
    return `<span class="mh-pg" title="Progres bab"><i><b style="width:${pct}%"></b></i>✓ ${pct}%</span>`;
  }

  const card = (b, i, kecil) => `
    <button class="mh-card ${kecil ? 'sm' : ''}" data-mh="${b.route}" style="--c:${b.color};--i:${i}">
      <span class="mh-ico" aria-hidden="true">${b.icon}</span>
      <span class="mh-lab">${b.label}</span>
      <b>${b.title}</b>
      <span class="mh-d">${b.desc}</span>
      <span class="mh-foot">
        <span class="mh-go">${b.btn || 'Buka'} ➜</span>
        <span class="mh-progwrap" data-lessons="${(b.lessons || []).join(',')}"></span>
      </span>
    </button>`;

  PP.screens = PP.screens || {};

  PP.screens.materi_hub = function () {
    return {
      html: `<style>${CSS}</style>
      <div class="wrap mh-page">
        <div class="mh-hero">
          <span class="mh-hico" aria-hidden="true">📚</span>
          <div><h2>Materi Teorema Pythagoras</h2><p>Kelas VIII — SMP/MTs. Pilih bab yang ingin kamu pelajari.</p></div>
          <div class="mh-hdeco" aria-hidden="true"><i>a²</i><i>+</i><i>b²</i><i>=</i><i>c²</i></div>
        </div>

        <div class="mh-grid">${BAB.map((b, i) => card(b, i)).join('')}</div>

        <div class="mh-sec">
          <h3><em>🔍</em>Eksplorasi Interaktif</h3>
          <p>Geser slider a dan b — lihat bagaimana segitiga dan luas persegi berubah secara otomatis.</p>
          <div class="mh-row">
            <button class="btn green" data-mh="eksplorasiSlider">▶ Buka Eksplorasi Slider</button>
            <button class="btn blue" data-mh="eksplorasi">🌐 Eksplorasi 3D & QR</button>
          </div>
        </div>

        <div class="mh-sec">
          <h3><em>👥</em>Panduan Per Kelompok</h3>
          <p>Pilih panduan sesuai level kelompokmu.</p>
          <div class="mh-grid k">${KELOMPOK.map((k, i) => card({ route: k.route, color: k.color, icon: k.icon, label: k.label, title: k.title, desc: k.desc, btn: 'Buka', lessons: [] }, i, true)).join('')}</div>
        </div>

        <div class="mh-sec">
          <h3><em>🎮</em>Latihan & Evaluasi</h3>
          <div class="mh-row">
            <button class="btn purple" data-mh="kuis">📝 Kuis Interaktif</button>
            <button class="btn gold" data-mh="games">🎯 Game & Tantangan</button>
            <button class="btn" data-mh="jelajah">🗺 Jelajah Dunia</button>
            <button class="btn" data-mh="lkpd">📋 LKPD Proyek</button>
          </div>
        </div>

        <div class="mh-by">Made by Didit Fakhrullah</div>
      </div>`,

      mount(root) {
        /* Navigasi semua tombol kartu */
        root.querySelectorAll('[data-mh]').forEach(btn => {
          btn.addEventListener('click', () => {
            const r = btn.dataset.mh;
            if (r.startsWith('materi/')) {
              PP.go('materi-' + r.split('/')[1]);
            } else {
              PP.go(r);
            }
          });
        });

        /* Render progres per kartu */
        root.querySelectorAll('[data-lessons]').forEach(el => {
          const ls = el.dataset.lessons ? el.dataset.lessons.split(',').filter(Boolean) : [];
          el.innerHTML = progress(ls);
        });
      }
    };
  };

  /* Daftarkan ke TITLES */
  if (window.PP && PP.TITLES) PP.TITLES.materi_hub = 'Materi Pembelajaran';
  document.addEventListener('pp-ready', () => {
    if (window.PP && PP.TITLES) PP.TITLES.materi_hub = 'Materi Pembelajaran';
  });

})();
