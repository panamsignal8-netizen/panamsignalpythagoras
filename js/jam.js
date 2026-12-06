/* =====================================================================
   JAM + PENGINGAT ISTIRAHAT
   - Jam real-time (sesuai perangkat) di bilah atas (HUD). Berada di dalam alur flex HUD,
     jadi tidak pernah menimpa judul, avatar, level, bintang, atau tombol lain.
   - Pengingat otomatis tiap 30 menit pemakaian aktif (tab terlihat): jaga kesehatan mata dan badan.
   ===================================================================== */
(function () {
  'use strict';
  const PP = window.PP; if (!PP) return;
  const LIMIT = 30 * 60;                 // detik antar pengingat
  const KEY = 'pp_use_v1';

  /* ---------- jam ---------- */
  function mountClock() {
    const hud = document.getElementById('hud'); if (!hud || document.getElementById('hudClock')) return !!document.getElementById('hudClock');
    const el = document.createElement('span');
    el.id = 'hudClock'; el.className = 'hud-clock'; el.setAttribute('role', 'timer'); el.setAttribute('aria-label', 'Jam sekarang');
    el.innerHTML = '<span class="hc-ic" aria-hidden="true">🕒</span><b class="hc-t">--.--</b><span class="hc-d"></span>';
    const player = document.getElementById('hudPlayer');
    hud.insertBefore(el, player || hud.querySelector('.hud-lv') || null);
    return true;
  }
  function tick() {
    const el = document.getElementById('hudClock'); if (!el) return;
    const d = new Date();
    const hm = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.');
    const t = el.querySelector('.hc-t'); if (t.textContent !== hm) t.textContent = hm;
    const ds = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
    const dd = el.querySelector('.hc-d'); if (dd.textContent !== ds) dd.textContent = ds;
    el.title = d.toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'medium' });
  }

  /* ---------- pemakaian aktif ---------- */
  let st = { sec: 0, warned: 0 };
  try { const j = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (j && typeof j.sec === 'number') st = j; } catch (e) { }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } };
  let last = Date.now(), pending = false;

  function menit() { return Math.round(st.warned * LIMIT / 60); }
  function showBreak() {
    const mnt = Math.round(st.sec / 60 / 30) * 30 || 30;
    const modalEl = document.getElementById('modal');
    if (modalEl && !modalEl.hidden) { pending = true; return; }            // jangan menimpa dialog lain; coba lagi sebentar
    pending = false;
    try { window.PPAudio && PPAudio.sfx('mission'); } catch (e) { }
    PP.ui.modal(`<div class="brk" role="alertdialog" aria-labelledby="brkT" aria-describedby="brkD">
      <div class="brk-ic" aria-hidden="true">⏰</div>
      <h3 id="brkT">Sudah ${mnt} menit di depan layar!</h3>
      <p class="modal-text" id="brkD">Kamu sudah menggunakan aplikasi ini selama <b>${mnt} menit</b>. <b>Tolong jaga kesehatan</b> ya.</p>
      <ul class="brk-tips"><li>👀 Lihat benda yang jauh selama 20 detik</li><li>💧 Minum air putih</li><li>🧍 Berdiri dan regangkan badan</li><li>🪑 Duduk tegak, jarak mata dan layar cukup jauh</li></ul>
      <div class="brk-rest" id="brkRest" hidden><div class="brk-bar"><i id="brkBar"></i></div><p class="small" id="brkTxt">Istirahatkan matamu…</p></div>
      <div class="row end"><button class="btn green" id="brkEye" type="button">👀 Istirahat mata 20 detik</button><button class="btn" id="brkGo" type="button">Lanjut belajar</button></div></div>`);
    const eye = document.getElementById('brkEye'), go = document.getElementById('brkGo');
    go && (go.onclick = () => PP.ui.close());
    eye && (eye.onclick = () => {
      eye.disabled = true; document.getElementById('brkRest').hidden = false;
      let n = 20; const bar = document.getElementById('brkBar'), tx = document.getElementById('brkTxt');
      const iv = setInterval(() => {
        n--; if (bar) bar.style.width = ((20 - n) / 20 * 100) + '%';
        if (!document.getElementById('brkTxt')) { clearInterval(iv); return; }
        if (n <= 0) { clearInterval(iv); tx.textContent = '✅ Bagus! Matamu sudah beristirahat. Kamu boleh lanjut.'; eye.textContent = 'Selesai'; }
        else tx.textContent = 'Lihat jauh keluar layar… ' + n + ' detik';
      }, 1000);
    });
  }
  function loop() {
    const now = Date.now(), dt = Math.min(5, (now - last) / 1000); last = now;
    tick();
    if (!document.hidden) st.sec += dt;                                     // hanya hitung saat tab terlihat
    if (Math.floor(st.sec) % 5 === 0) save();
    if (pending || Math.floor(st.sec / LIMIT) > st.warned) {
      if (!pending) st.warned = Math.floor(st.sec / LIMIT);
      save(); showBreak();
    }
  }
  function start() {
    mountClock(); tick();
    setInterval(() => { if (!document.getElementById('hudClock')) mountClock(); loop(); }, 1000);
    document.addEventListener('visibilitychange', () => { last = Date.now(); });
  }
  PP.useTimer = { get seconds() { return st.sec; }, force: showBreak, reset() { st = { sec: 0, warned: 0 }; save(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
