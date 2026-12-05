/* Task Tandav: गिफ्ट 1, गिफ्ट 2 और Super Offer (gift.js)
   - होम पर CAPTCHA के नीचे दो पट्टियाँ: गिफ्ट 1, गिफ्ट 2 (नंबर पहचानने का गेम, हर सही जवाब के बाद Ad, +1 डायमंड, 40 पर गिफ्ट)
   - गिफ्ट खोलने पर 6 कामों का "गिफ्ट मिशन"। यही पेज Super Offer कार्ड दबाने पर भी खुलता है (वहाँ गेम नहीं, सीधे शुरू)।
   - हर काम पूरा होते ही उसके Coins की जगह "Claim" बटन आता है। Claim पर Coins सर्वर के `offer` रास्ते से जुड़ते हैं (ref अलग-अलग, एक काम एक बार)।
   - History: चल रहे / पूरे / फेल मिशन, और हर मिशन का पूरा हाल।
   - स्क्रीनशॉट और पूरे हुए मिशन की सूचना Firestore की `giftClaims` में जाती है (Admin के देखने के लिए)।
   - ये डायमंड पुराने Play Game वाले डायमंड (u.dia) से अलग हैं और u.gf में रहते हैं।
   index.html में app2.js के बाद लोड होनी चाहिए। बंद करना हो तो index.html से इसकी लाइन हटा दें। */
(function () {
  'use strict';
  /* ===== यहाँ बदलाव करें ===== */
  const NEED = 40;                    // पट्टी भरने के लिए डायमंड
  const H = 3600000, MIN = 60000;
  const WIN3 = 30 * MIN;              // स्क्रीनशॉट के बाद पहला 5 मिनट वाला काम इतने में करना है, नहीं तो मिशन फेल
  const WINH = 2 * H;                 // 7/15/35 घंटे वाले काम खुलने के बाद इतना समय मिलेगा
  const USE_MS = 5 * MIN;             // ऐप चलाने का समय
  const LINK = '';                    // ऑफ़र के ऐप का लिंक (अभी खाली: जब मिले तब यहाँ डालें)
  const LINK_WAIT = 15000;            // लिंक खोलने के बाद "हो गया" बटन इतने मिलीसेकंड बाद चालू
  const KEEP = 40;                    // History में अधिकतम इतने मिशन
  const STEPS = [
    { t: 'ऐप इंस्टॉल करो और रजिस्टर करो', d: 'इंस्टॉल करके अपना खाता बनाओ', c: 30 },
    { t: 'स्क्रीनशॉट प्रूफ भेजो', d: '"इंस्टॉल और रजिस्टर कर लिया" का स्क्रीनशॉट', c: 40 },
    { t: 'ऐप 5 मिनट चलाओ', d: 'स्क्रीनशॉट के 30 मिनट के अंदर करना है, नहीं तो मिशन फेल', c: 80 },
    { t: '7 घंटे बाद, 5 मिनट चलाओ', d: 'पिछले काम के 7 घंटे बाद खुलेगा', c: 150, w: 7 * H },
    { t: '15 घंटे बाद, 5 मिनट चलाओ', d: 'पिछले काम के 15 घंटे बाद खुलेगा', c: 200, w: 15 * H },
    { t: '35 घंटे बाद, 5 मिनट चलाओ', d: 'पिछले काम के 35 घंटे बाद खुलेगा', c: 200, w: 35 * H }];
  const TOTAL = STEPS.reduce((a, s) => a + s.c, 0);
  const MIS = {
    g1: { n: 'गिफ्ट 1', game: true, bg: 'linear-gradient(135deg,#7c4dff,#2F9BFF)', fg: '#5b3df0' },
    g2: { n: 'गिफ्ट 2', game: true, bg: 'linear-gradient(135deg,#ec4899,#c92a7a)', fg: '#c92a7a' },
    so: { n: 'Super Offer', game: false, bg: 'linear-gradient(135deg,#ff8a3d,#f06a12)', fg: '#f06a12' } };
  const WORDS = ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस'];
  const MON = ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
  const OPT_BG = ['#7c4dff', '#22a06b', '#ff8a3d', '#ec4899'];

  const $ = (i) => document.getElementById(i);
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TOAST = (m) => { try { toast(m); } catch (e) {} };
  const USER = () => { try { return api.currentUser(); } catch (e) { return null; } };
  const SAVE = (u) => { try { api.saveUser(u); } catch (e) {} };
  const db = () => (typeof clDb === 'function' ? clDb() : null);
  const fuid = () => { try { return firebase.auth().currentUser ? firebase.auth().currentUser.uid : null; } catch (e) { return null; } };
  const ADS = () => { const A = window.TTAds; return A && typeof A.available === 'function' && A.available() ? A : null; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmt = (ts) => { const d = new Date(ts); return d.getDate() + ' ' + MON[d.getMonth()] + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  /* ---------- डेटा ----------
     u.gf[id] = { dia, ms: [मिशन, ...] }    मिशन = { id, st: run|done|fail, i, at[], use, link, cl[], t0, end, fi, ft } */
  function G(u, id) {
    if (!u.gf || typeof u.gf !== 'object' || Array.isArray(u.gf)) u.gf = {};
    const g = u.gf[id] = (u.gf[id] && typeof u.gf[id] === 'object') ? u.gf[id] : {};
    if (typeof g.dia !== 'number' || g.dia < 0) g.dia = 0;
    if (!Array.isArray(g.ms)) g.ms = [];
    g.ms = g.ms.filter((m) => m && typeof m === 'object' && Array.isArray(m.at));
    g.ms.forEach((m) => { if (!Array.isArray(m.cl)) m.cl = []; });
    return g;
  }
  const newM = () => ({ id: Date.now().toString(36), st: 'run', i: 0, at: [], use: 0, link: 0, cl: [], t0: Date.now(), end: 0, fi: -1, ft: 0 });
  const curM = (g) => { const m = g.ms[g.ms.length - 1]; return m && m.st === 'run' ? m : null; };
  const doneN = (g) => g.ms.filter((m) => m.st === 'done').length;
  const lastDone = (g) => g.ms.some((m) => m.st === 'done');
  function startM(g) { const m = newM(); g.ms.push(m); while (g.ms.length > KEEP) g.ms.shift(); return m; }
  const opensAt = (m, i) => { const s = STEPS[i]; return s.w ? m.at[i - 1] + s.w : (i >= 2 ? m.at[i - 1] : 0); };
  const deadAt = (m, i) => (i === 2 ? m.at[1] + WIN3 : i >= 3 ? opensAt(m, i) + WINH : 0);
  /* समय निकल गया हो तो मिशन फेल */
  function check(g) {
    const m = curM(g); if (!m) return false;
    const d = deadAt(m, m.i);
    if (d && Date.now() > d) { m.st = 'fail'; m.fi = m.i; m.ft = d; m.end = d; m.use = 0; return true; }
    return false;
  }
  function state(u, id) { const g = G(u, id); if (check(g)) SAVE(u); return g; }
  const stepDone = (m, i) => m.st === 'done' || i < m.i;
  const earnedOf = (m) => STEPS.reduce((a, s, i) => a + (m.cl[i] ? s.c : 0), 0);
  const pendingOf = (m) => STEPS.reduce((a, s, i) => a + (stepDone(m, i) && !m.cl[i] ? s.c : 0), 0);
  const whyFail = (m) => (m.fi === 2 ? 'स्क्रीनशॉट के 30 मिनट में ऐप 5 मिनट नहीं चलाया' : m.fi >= 3 ? STEPS[m.fi].t.split(',')[0] + ' वाला काम समय पर नहीं किया' : 'समय पर काम पूरा नहीं हुआ');

  /* ---------- CSS ---------- */
  const CSS = `
.gfpage{position:fixed;inset:0;z-index:1200;background:var(--bg,#F1F3FF);overflow:auto;padding:14px 16px 50px;color:var(--text,#1F2440);font-family:inherit}
.gfpage *{box-sizing:border-box}
.gftop{display:flex;align-items:center;gap:8px;margin-bottom:12px}.gftop b{font-size:19px;flex:1}
.gfback{width:40px;height:40px;border-radius:12px;border:0;background:#fff;box-shadow:0 4px 10px rgba(80,70,200,.18);font-size:20px;flex:none}
.gfdia{display:flex;align-items:center;gap:6px;background:#fff;border-radius:20px;padding:7px 14px;font-weight:800;box-shadow:0 4px 10px rgba(80,70,200,.18)}
.gfhb{border:0;background:#fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:13px;box-shadow:0 4px 10px rgba(80,70,200,.18);color:#5b3df0;white-space:nowrap}
.gfst{border-radius:22px;padding:14px 16px;color:#fff;margin-bottom:12px;box-shadow:0 6px 14px rgba(0,0,0,.15)}
.gfrow{display:flex;justify-content:space-between;align-items:center;gap:10px}
.gfbar{height:14px;border-radius:9px;background:rgba(255,255,255,.35);position:relative;overflow:hidden;margin-top:10px}
.gfbar i{position:absolute;right:0;top:0;bottom:0;border-radius:9px;background:#fff;transition:width .4s}
.gfbtn{border:0;border-radius:14px;padding:10px 18px;font-weight:800;font-size:14px;background:#fff;white-space:nowrap}
.gfbtn:disabled{opacity:.55}
.gfh{font-weight:800;font-size:15px;margin:14px 2px 8px}
.gfopts{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.gfo{border:0;border-radius:20px;color:#fff;padding:20px 0;font-size:32px;font-weight:800;box-shadow:0 6px 12px rgba(0,0,0,.15)}
.gfo:active{transform:scale(.97)}
.gfhint{background:linear-gradient(135deg,#7c4dff,#5b3df0);border-radius:26px;color:#fff;text-align:center;padding:20px 10px;margin-top:18px;box-shadow:0 8px 18px rgba(80,60,220,.3)}
.gfhint small{display:block;font-size:14px;opacity:.92}.gfhint b{display:block;font-size:40px;margin:6px 0}
.gfnote{font-size:12px;color:#5a5f80;text-align:center;margin-top:10px}
.gfshake{animation:gfsh .35s}@keyframes gfsh{25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
.gfcard{display:flex;gap:11px;background:#fff;border-radius:18px;padding:11px 12px;margin-bottom:9px;box-shadow:0 4px 10px rgba(80,70,200,.12);color:#1f2440;align-items:center}
.gfcard.lock{background:rgba(255,255,255,.72)}
.gfn{flex:none;width:34px;height:34px;border-radius:50%;background:#6C4DF5;color:#fff;font-weight:800;display:grid;place-items:center}
.gfcard.ok .gfn{background:#22a06b}.gfcard.lock .gfn{background:#A9B0D8}.gfcard.bad .gfn{background:#e5484d}
.gfx{flex:1;min-width:0}.gfx b{display:block;font-size:14px}.gfx small{display:block;color:#6b7090;margin:2px 0 4px;font-size:12px}
.gfc{font-size:13px;font-weight:800;color:#d98e00;white-space:nowrap;text-align:center}
.gfcl{border:0;border-radius:12px;padding:8px 12px;font-weight:800;font-size:13px;color:#fff;background:linear-gradient(135deg,#ff8a3d,#f06a12);box-shadow:0 0 0 4px rgba(255,170,60,.4),0 6px 12px rgba(240,106,18,.4);white-space:nowrap;text-align:center}
.gfcl:disabled{opacity:.6}
.gfgot{font-size:12px;font-weight:800;color:#22a06b;white-space:nowrap;text-align:center}
.gfs{font-weight:700;font-size:13px;color:#6C4DF5}.gfs.ok{color:#22a06b}.gfs.lk{color:#8A92B8}.gfs.bd{color:#e5484d}
.gfact{border:0;border-radius:12px;padding:8px 14px;font-weight:800;font-size:13px;color:#fff;background:linear-gradient(135deg,#6C4DF5,#2F9BFF);margin-top:4px}
.gfact.pk{background:linear-gradient(135deg,#ec4899,#c92a7a)}.gfact:disabled{opacity:.55}
.gfban{border-radius:18px;padding:14px;margin-bottom:12px;color:#fff;font-weight:700;text-align:center}
.gfban.bad{background:linear-gradient(135deg,#e5484d,#b4232a)}.gfban.good{background:linear-gradient(135deg,#22a06b,#16805a)}
.gfban .gfbtn{margin-top:10px;color:#333}
.gfad{width:100%;border:0;border-radius:18px;padding:14px;font-size:16px;font-weight:800;color:#fff;background:linear-gradient(135deg,#ff8a3d,#f06a12);box-shadow:0 6px 14px rgba(240,106,18,.35);margin-top:4px}
.gfbusy{position:fixed;inset:0;z-index:1300;background:rgba(20,20,40,.8);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;text-align:center;padding:30px}
.gfgift{text-align:center;margin-top:30px}.gfgift .gfbtn{background:linear-gradient(135deg,#ff8a3d,#f06a12);color:#fff;font-size:18px;padding:14px 32px}
.gfdone{background:#fff;border-radius:18px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;margin-top:16px;color:#1f2440}
.gfdone small{color:#6b7090;display:block}.gfdone b{font-size:22px}
.gftabs{margin-bottom:10px;display:flex;gap:6px;flex-wrap:wrap}
.gftab{border:0;border-radius:14px;padding:7px 13px;font-weight:800;font-size:12px;background:#fff;color:#6b7090}
.gftab.on{background:linear-gradient(135deg,#7c4dff,#5b3df0);color:#fff}
.gfhc{border-radius:18px;padding:12px 14px;color:#fff;margin-bottom:10px;box-shadow:0 5px 12px rgba(0,0,0,.15);cursor:pointer}
.gfhc small{display:block;font-size:11px;opacity:.92}.gfhc b{font-size:15px}
.gfbd{background:rgba(255,255,255,.28);border-radius:10px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap}
.gfsum{border-radius:22px;padding:14px 16px;color:#fff;margin-bottom:12px;box-shadow:0 6px 14px rgba(0,0,0,.15)}
.gfsum .gfrow{font-size:12px;margin-top:5px}.gfsum .gfrow span{opacity:.9}
.gfempty{text-align:center;color:#6b7090;padding:30px 10px;font-size:14px}`;
  function addCss() { if ($('gfCss')) return; const s = document.createElement('style'); s.id = 'gfCss'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- होम की पट्टियाँ ---------- */
  function stripHTML(u, id) {
    const g = state(u, id), M = MIS[id], m = curM(g);
    let sub, pct, btn;
    if (m) { sub = 'गिफ्ट मिशन चल रहा · ' + m.i + '/6 काम'; pct = m.i / 6 * 100; btn = 'खोलो'; }
    else if (M.game) { sub = 'नंबर पहचानो · 💎 ' + g.dia + '/' + NEED + (doneN(g) ? ' · पूरे: ' + doneN(g) : ''); pct = g.dia / NEED * 100; btn = g.dia >= NEED ? '🎁 खोलो' : 'खेलो'; }
    else if (lastDone(g)) { sub = 'पूरा ✓ · 🪙 ' + TOTAL + ' Coins'; pct = 100; btn = 'देखो'; }
    else { sub = '6 काम · 🪙 ' + TOTAL + ' Coins (₹7)'; pct = 0; btn = 'शुरू करो'; }
    return '<div class="gfst" data-gf="' + id + '" style="background:' + M.bg + ';cursor:pointer"><div class="gfrow"><div><b style="font-size:18px">' + E(M.n) + '</b><div style="font-size:12px;opacity:.92;margin-top:2px">' + E(sub) + '</div></div><button class="gfbtn" style="color:' + M.fg + '">' + btn + '</button></div><div class="gfbar"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>';
  }
  function ensureHome() {
    try {
      const u = USER(), root = $('root'); if (!u || !root) return;
      const cap = root.querySelector('#startCaptcha'); const old = $('gfHome');
      if (!cap) { if (old) old.remove(); return; }
      const sec = cap.closest('.sec'); if (!sec) return;
      addCss();
      const html = '<h2>गिफ्ट</h2>' + stripHTML(u, 'g1') + stripHTML(u, 'g2');
      if (old && old.previousElementSibling === sec) { if (old.dataset.sig !== html) { old.innerHTML = html; old.dataset.sig = html; } return; }
      if (old) old.remove();
      const w = document.createElement('div'); w.className = 'sec'; w.id = 'gfHome'; w.innerHTML = html; w.dataset.sig = html;
      sec.insertAdjacentElement('afterend', w);
    } catch (e) { console.warn('gift home', e); }
  }

  /* ---------- पेज (overlay) ---------- */
  let cur = null, tick = null, busy = false, round = null;
  function page() { let p = $('gfPage'); if (!p) { p = document.createElement('div'); p.id = 'gfPage'; p.className = 'gfpage'; document.body.appendChild(p); } return p; }
  function close() { clearInterval(tick); tick = null; const p = $('gfPage'); if (p) p.remove(); const b = $('gfBusy'); if (b) b.remove(); cur = null; busy = false; round = null; ensureHome(); }
  function open(id) {
    const u = USER(); if (!u) return TOAST('पहले लॉगिन करें।');
    addCss(); const g = state(u, id), M = MIS[id];
    cur = { id, view: curM(g) ? 'gift' : M.game ? 'game' : 'unlock', back: [], tab: 'all', sel: null };
    render();
  }
  function go(view, extra) { cur.back.push({ view: cur.view, tab: cur.tab, sel: cur.sel }); cur.view = view; if (extra) Object.assign(cur, extra); render(); }
  function back() {
    if (!cur) return;
    if (cur.back.length) { const b = cur.back.pop(); cur.view = b.view; cur.tab = b.tab; cur.sel = b.sel; render(); } else close();
  }
  const top = (title, right) => '<div class="gftop"><button class="gfback" id="gfX">←</button><b>' + E(title) + '</b>' + (right || '') + '</div>';
  const histBtn = '<button class="gfhb" id="gfHist">📜 History</button>';
  const diaSvg = '<svg width="18" height="18" viewBox="0 0 24 24"><path d="M6 3h12l4 6-10 12L2 9z" fill="#38bdf8"/><path d="M2 9h20M9 3l-2 6 5 12 5-12-2-6" stroke="#fff" stroke-width="1.2" fill="none"/></svg>';

  function render() {
    if (!cur) return; const u = USER(); if (!u) return close();
    const p = page(); clearInterval(tick); tick = null;
    const g = state(u, cur.id);
    if ((cur.view === 'game' || cur.view === 'unlock') && curM(g)) cur.view = 'gift';
    if (cur.view === 'gift' && !MIS[cur.id].game && !curM(g)) cur.view = 'unlock';
    let h;
    if (cur.view === 'game') h = gameHTML(u, g);
    else if (cur.view === 'unlock') h = soHTML(u, g);
    else if (cur.view === 'hist') h = histHTML(u, g);
    else if (cur.view === 'det') h = detHTML(u, g);
    else h = giftHTML(u, g);
    p.style.background = ''; p.innerHTML = h; p.scrollTop = 0;
    if (cur.view === 'unlock') { p.style.background = 'linear-gradient(#f06a12,#8a2a0a)'; p.style.color = '#fff'; } else p.style.color = '';
    $('gfX').onclick = back;
    if ($('gfHist')) $('gfHist').onclick = () => go('hist');
    if ($('gfHist2')) $('gfHist2').onclick = () => go('hist');
    if (cur.view === 'game') bindGame(u, g);
    else if (cur.view === 'unlock') bindSo(u, g);
    else if (cur.view === 'hist') bindHist(u, g);
    else bindGift(u, g);
  }

  /* ----- गेम ----- */
  function newRound() {
    const pool = []; while (pool.length < 4) { const n = 1 + Math.floor(Math.random() * 20); if (pool.indexOf(n) < 0) pool.push(n); }
    const kind = ['word', 'word', 'big', 'small'][Math.floor(Math.random() * 4)];
    let ans = pool[0];
    if (kind === 'big') ans = Math.max.apply(null, pool); else if (kind === 'small') ans = Math.min.apply(null, pool); else ans = pool[Math.floor(Math.random() * 4)];
    round = { nums: pool, kind, ans };
  }
  const doneCard = (g) => '<div class="gfdone"><div><small>पूरे हुए गिफ्ट मिशन</small><b>🏅 ' + doneN(g) + '</b></div><button class="gfbtn" id="gfHist2" style="color:#fff;background:linear-gradient(135deg,#7c4dff,#5b3df0)">View History</button></div>';
  function gameHTML(u, g) {
    const M = MIS[cur.id], full = g.dia >= NEED;
    if (!round) newRound();
    const bar = '<div class="gfst" style="background:' + M.bg + '"><div class="gfrow"><b style="font-size:15px">' + (full ? 'पट्टी पूरी भर गई!' : 'भरो पट्टी, खोलो इनाम') + '</b><span class="gfbtn" style="color:' + M.fg + ';padding:6px 12px">' + g.dia + '/' + NEED + (full ? ' ✓' : '') + '</span></div><div class="gfbar" style="height:16px"><i style="width:' + (g.dia / NEED * 100).toFixed(1) + '%"></i></div><div style="font-size:11px;text-align:right;margin-top:4px;opacity:.9">← पट्टी दाएँ से बाएँ भरती है</div></div>';
    const right = histBtn + '<div class="gfdia">' + diaSvg + g.dia + '</div>';
    if (full) {
      return top(M.n, right) + bar + '<div class="gfgift"><svg viewBox="0 0 120 120" width="130" height="130"><rect x="14" y="48" width="92" height="62" rx="10" fill="#ff8a3d"/><rect x="8" y="34" width="104" height="22" rx="8" fill="#f06a12"/><rect x="52" y="34" width="16" height="76" fill="#ffd54a"/><path d="M60 34C40 8 18 20 34 34zM60 34C80 8 102 20 86 34z" fill="#ffd54a"/></svg><div style="font-weight:800;font-size:20px;margin:8px 0 14px">बधाई! गिफ्ट तैयार है</div><button class="gfbtn" id="gfOpen">🎁 गिफ्ट खोलो</button><div class="gfnote">गिफ्ट खोलने पर ' + NEED + ' डायमंड खर्च होंगे और 6 कामों का गिफ्ट मिशन शुरू होगा।</div></div>' + doneCard(g);
    }
    let hint = ''; const r = round;
    if (r.kind === 'word') hint = '<small>हिंट: यह नंबर चुनो</small><b>' + WORDS[r.ans] + '</b>';
    else if (r.kind === 'big') hint = '<small>हिंट: इनमें से</small><b>सबसे बड़ा नंबर चुनो</b>';
    else hint = '<small>हिंट: इनमें से</small><b>सबसे छोटा नंबर चुनो</b>';
    return top(M.n, right) + bar + '<div class="gfh">सही नंबर चुनो</div><div class="gfopts">' + r.nums.map((n, i) => '<button class="gfo" data-n="' + n + '" style="background:' + OPT_BG[i] + '">' + n + '</button>').join('') + '</div><div class="gfhint" id="gfHint">' + hint + '</div><div class="gfnote">सही नंबर दबाओ। हर सही जवाब के बाद विज्ञापन चलेगा, खत्म होने पर 1 डायमंड मिलेगा।</div>' + doneCard(g);
  }
  function bindGame(u, g) {
    if ($('gfOpen')) $('gfOpen').onclick = () => {
      const g2 = G(u, cur.id); if (g2.dia < NEED || curM(g2)) return;
      g2.dia -= NEED; startM(g2); SAVE(u); round = null; cur.view = 'gift'; render();
    };
    document.querySelectorAll('.gfo').forEach((b) => b.onclick = async () => {
      if (busy) return;
      const n = +b.dataset.n;
      if (n !== round.ans) { b.classList.add('gfshake'); TOAST('गलत नंबर, फिर कोशिश करो।'); setTimeout(() => b.classList.remove('gfshake'), 400); return; }
      busy = true;
      const ok = await showAd('अगले सवाल से पहले विज्ञापन');
      if (!cur) { busy = false; return; }
      if (!ok) { busy = false; TOAST('विज्ञापन नहीं आया, 💎 नहीं मिला। फिर कोशिश करो।'); return; }
      const uu = USER(), gg = G(uu, cur.id); if (gg.dia < NEED) gg.dia++; SAVE(uu);
      round = null; busy = false; render();
    });
  }
  /* हर पेज बदलने से पहले विज्ञापन। वेब पर (जहाँ Ad नहीं) सीधे आगे बढ़ता है */
  async function showAd(msg) {
    const A = ADS(); if (!A) return true;
    const d = document.createElement('div'); d.id = 'gfBusy'; d.className = 'gfbusy'; d.textContent = msg + '…'; document.body.appendChild(d);
    let ok = false;
    try { ok = await A.showInterstitial(); if (!ok) { await sleep(2500); ok = await A.showInterstitial(); } } catch (e) { ok = false; }
    d.remove(); return !!ok;
  }


  /* ----- Super Offer: पहले अनलॉक (💎 गिफ्ट 1 + गिफ्ट 2 के मिलाकर) ----- */
  const soBal = (u) => G(u, 'g1').dia + G(u, 'g2').dia;
  function soHTML(u, g) {
    const bal = soBal(u), ok = bal >= NEED, done = lastDone(g), last = g.ms[g.ms.length - 1], failed = last && last.st === 'fail';
    let btn;
    if (done) btn = '<button class="gfbtn" disabled style="width:100%;margin-top:12px;background:#16805a;color:#fff;padding:14px;font-size:16px">✓ पूरा हो चुका</button>';
    else if (ok) btn = '<button class="gfbtn" id="gfUnlock" style="width:100%;margin-top:12px;background:linear-gradient(135deg,#22a06b,#16805a);color:#fff;padding:14px;font-size:17px;box-shadow:0 0 0 4px rgba(255,255,255,.35)">✅ Complete</button><div class="gfnote" style="color:#fff">दबाने पर 💎 ' + NEED + ' कटेंगे और काम का पेज खुलेगा</div>';
    else btn = '<button class="gfbtn" disabled style="width:100%;margin-top:12px;background:linear-gradient(135deg,#1a2a6c,#5c1a1a);color:#fff;padding:14px;font-size:16px">🔒 Unlock Offer</button><div class="gfnote" style="color:#fff">💎 ' + (NEED - bal) + ' और चाहिए · गिफ्ट 1 / गिफ्ट 2 का गेम खेलो</div>';
    const p = $('gfPage'); if (p) p.style.background = 'linear-gradient(#f06a12,#8a2a0a)';
    return '<div class="gftop" style="color:#fff"><button class="gfback" id="gfX">←</button><b>Super Offers</b><div class="gfdia" style="background:rgba(255,255,255,.22);color:#fff;box-shadow:none">' + diaSvg + bal + '</div></div>'
      + (failed ? '<div class="gfban bad">पिछला मिशन फेल ✗<div style="font-weight:500;font-size:13px;margin-top:4px">' + E(whyFail(last)) + '</div></div>' : '')
      + '<div style="background:#7a1a08;border-radius:22px;padding:14px;text-align:center"><b style="font-size:16px">Your Statistics</b><div style="background:#f0502a;border-radius:16px;margin-top:10px;padding:12px;display:flex;justify-content:space-around;align-items:center"><div><b style="font-size:24px">🏅 ' + doneN(g) + '</b><div style="font-size:12px;margin:2px 0 8px">पूरे हुए</div><button class="gfbtn" id="gfHist2" style="background:rgba(255,255,255,.22);color:#fff;padding:7px 14px;font-size:12px">📜 View History</button></div></div></div>'
      + '<div style="margin:16px 2px 8px;font-weight:800">✦ Super Offers <span style="background:#7a1a08;padding:2px 8px;font-size:12px">NEW OFFER</span></div>'
      + '<div style="background:rgba(255,255,255,.2);border-radius:20px;padding:14px"><div class="gfrow"><div><b style="font-size:16px">WATCH AD</b><div style="font-size:15px;margin-top:4px">🪙 ' + TOTAL + '</div></div><div style="background:#10204f;border-radius:20px;padding:4px 12px 4px 4px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:13px"><span style="background:#fff;color:#111;border-radius:16px;padding:6px 10px">💎 ' + NEED + '</span>Fees</div></div>' + btn + '</div>';
  }
  function bindSo(u, g) {
    const b = $('gfUnlock'); if (!b) return;
    b.onclick = () => {
      const g1 = G(u, 'g1'), g2 = G(u, 'g2'), so = G(u, 'so');
      if (curM(so) || lastDone(so) || g1.dia + g2.dia < NEED) return;
      let need = NEED; const a = Math.min(g1.dia, need); g1.dia -= a; need -= a; g2.dia -= need;
      startM(so); SAVE(u); cur.view = 'gift'; render();
    };
  }

  /* ----- गिफ्ट मिशन पेज (6 काम) ----- */
  const fmtHMS = (ms) => { ms = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60; return (h ? h + ' घंटा ' : '') + (h || m ? String(m).padStart(2, '0') + ':' : '') + String(s).padStart(2, '0'); };
  const fmtMS = (ms) => { ms = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(ms / 60)).padStart(2, '0') + ':' + String(ms % 60).padStart(2, '0'); };
  const adBtn = () => '<button class="gfad" id="gfAd">▶ Watch Ad</button><div class="gfnote">विज्ञापन सिर्फ़ देखने के लिए है। उस पर क्लिक या कोई ऐप इंस्टॉल करना तुम्हारी मर्ज़ी है, उसका कोई इनाम नहीं मिलेगा।</div>';
  function giftHTML(u, g) {
    const M = MIS[cur.id], m = curM(g);
    const right = histBtn;
    if (!m) {
      // कोई मिशन नहीं चल रहा (सिर्फ़ Super Offer में पहुँच सकते हैं)
      const done = lastDone(g), failed = g.ms.length && g.ms[g.ms.length - 1].st === 'fail';
      let h = top(M.n, right);
      if (done) h += '<div class="gfban good">पूरा हो चुका ✓<div style="font-weight:500;font-size:13px;margin-top:4px">यह ऑफ़र तुम पूरा कर चुके हो। पूरा हाल History में देखो।</div></div>';
      else {
        if (failed) h += '<div class="gfban bad">पिछला गिफ्ट मिशन फेल ✗<div style="font-weight:500;font-size:13px;margin-top:4px">' + E(whyFail(g.ms[g.ms.length - 1])) + '</div></div>';
        h += '<div class="gfst" style="background:' + M.bg + '"><b style="font-size:18px">' + E(M.n) + '</b><div style="font-size:13px;margin-top:4px">सारे 6 काम पूरे करो। कुल 🪙 ' + TOTAL + ' Coins (₹7)।</div><div style="margin-top:12px"><button class="gfbtn" style="color:' + M.fg + '" id="gfStart">' + (failed ? 'फिर से शुरू करो' : 'शुरू करो') + '</button></div></div>';
      }
      return h + listHTML(null, true) + adBtn();
    }
    return top(M.n, right) + missionHead(g, m) + listHTML(m, true) + adBtn();
  }
  function missionHead(g, m) {
    return '<div style="font-weight:800;font-size:22px;margin:2px">' + m.i + '/6 काम पूरे</div><div style="color:#6b7090;font-size:12px;margin:0 2px 10px">कमाए: 🪙 ' + earnedOf(m) + ' / ' + TOTAL + ' · लेने बाकी: 🪙 ' + pendingOf(m) + '</div>';
  }
  /* act=true: चालू मिशन के काम-बटन दिखें; false: सिर्फ़ पढ़ने वाला (History) */
  function listHTML(m, act) {
    return STEPS.map((s, i) => {
      const ok = m && stepDone(m, i);
      const failedHere = m && m.st === 'fail' && i === m.fi;
      const curr = m && m.st === 'run' && i === m.i;
      const cls = ok ? 'ok' : failedHere ? 'bad' : curr ? '' : 'lock';
      let sub = '';
      if (ok) sub = '<div class="gfs ok">पूरा हुआ' + (m.at[i] ? ' · ' + fmt(m.at[i]) : '') + '</div>';
      else if (failedHere) sub = '<div class="gfs bd">समय निकल गया</div>';
      else if (curr && act) sub = stepAct(m, i);
      else if (m && m.st === 'fail') sub = '<div class="gfs lk">नहीं खुला</div>';
      let right = '<div class="gfc">🪙 ' + s.c + '</div>';
      if (ok) right = m.cl[i] ? '<div class="gfgot">✓ मिले<br>🪙 ' + s.c + '</div>' : '<button class="gfcl" data-cl="' + i + '">Claim<br>🪙 ' + s.c + '</button>';
      return '<div class="gfcard ' + cls + '" data-ttx="1"><div class="gfn">' + (ok ? '✓' : failedHere ? '✗' : i + 1) + '</div><div class="gfx"><b>' + E(s.t) + '</b><small>' + E(s.d) + '</small>' + sub + '</div>' + right + '</div>';
    }).join('');
  }
  function stepAct(m, i) {
    const now = Date.now();
    if (i === 0) {
      if (!m.link) return '<button class="gfact" data-a="link">इंस्टॉल करो</button>';
      const left = m.link + LINK_WAIT - now;
      return left > 0 ? '<div class="gfs" data-wait="' + (m.link + LINK_WAIT) + '">थोड़ा रुको… ' + Math.ceil(left / 1000) + ' सेकंड</div>' : '<button class="gfact" data-a="s0">हो गया: इंस्टॉल और रजिस्टर कर लिया</button>';
    }
    if (i === 1) return '<button class="gfact pk" data-a="shot">स्क्रीनशॉट भेजो</button><input type="file" accept="image/*" hidden id="gfFile">';
    const op = opensAt(m, i), dl = deadAt(m, i);
    if (now < op) return '<div class="gfs lk" data-open="' + op + '">खुलने में: ' + fmtHMS(op - now) + '</div>';
    let h = '<div class="gfs bd" data-dead="' + dl + '">इतने में करना है: ' + fmtMS(dl - now) + '</div>';
    if (!m.use) return h + '<button class="gfact" data-a="use">5 मिनट शुरू करो</button>';
    const left = m.use + USE_MS - now;
    if (left > 0) return h + '<div class="gfs" style="margin-top:4px" data-use="' + (m.use + USE_MS) + '">ऐप चलाते रहो: ' + fmtMS(left) + '</div>';
    return h + '<button class="gfact" data-a="fin">पूरा करो</button>';
  }
  function bindGift(u, g) {
    const M = MIS[cur.id];
    if ($('gfAd')) $('gfAd').onclick = async () => {
      const A = ADS(); if (!A) return TOAST('विज्ञापन अभी उपलब्ध नहीं है।');
      $('gfAd').disabled = true; try { await A.showRewarded(); } catch (e) {} if ($('gfAd')) $('gfAd').disabled = false;
    };
    if ($('gfStart')) $('gfStart').onclick = () => { const gg = G(u, cur.id); if (curM(gg) || (!M.game && lastDone(gg))) return; startM(gg); SAVE(u); render(); };
    document.querySelectorAll('[data-cl]').forEach((b) => b.onclick = () => claim(u, +b.dataset.cl, b));
    const m = curM(g);
    if (cur.view === 'det') { const dm = g.ms[cur.sel]; if (dm && dm === m) bindRun(u, g, m); return; }
    if (m) bindRun(u, g, m);
  }
  function bindRun(u, g, m) {
    document.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => act(b, u, b.dataset.a));
    const f = $('gfFile'); if (f) f.onchange = () => { if (f.files && f.files[0]) sendShot(u, f.files[0]); };
    tick = setInterval(() => {
      if (!cur) return; const gg = G(u, cur.id); if (check(gg)) { SAVE(u); return render(); }
      let redo = false; const now = Date.now();
      document.querySelectorAll('[data-wait]').forEach((e) => { const l = +e.dataset.wait - now; if (l <= 0) redo = true; else e.textContent = 'थोड़ा रुको… ' + Math.ceil(l / 1000) + ' सेकंड'; });
      document.querySelectorAll('[data-open]').forEach((e) => { const l = +e.dataset.open - now; if (l <= 0) redo = true; else e.textContent = 'खुलने में: ' + fmtHMS(l); });
      document.querySelectorAll('[data-dead]').forEach((e) => { const l = +e.dataset.dead - now; if (l <= 0) redo = true; else e.textContent = 'इतने में करना है: ' + fmtMS(l); });
      document.querySelectorAll('[data-use]').forEach((e) => { const l = +e.dataset.use - now; if (l <= 0) redo = true; else e.textContent = 'ऐप चलाते रहो: ' + fmtMS(l); });
      if (redo) render();
    }, 1000);
  }
  /* Claim: उस काम के Coins एक बार जुड़ते हैं (सर्वर का `offer` रास्ता, ref हर काम का अलग) */
  function claim(u, i, btn) {
    const g = G(u, cur.id); const m = cur.view === 'det' ? g.ms[cur.sel] : (curM(g) || g.ms[g.ms.length - 1]);
    if (!m || !(i >= 0 && i < STEPS.length) || !stepDone(m, i) || m.cl[i]) return;
    if (!fuid()) return TOAST('पहले लॉगिन करें।');
    const c = STEPS[i].c, ref = 'gf:' + cur.id + ':' + m.id + ':' + i;
    m.cl[i] = true;
    u.coins = (u.coins || 0) + c; u.earned = (u.earned || 0) + c;
    try { srvEarn('offer', c, ref); } catch (e) {}
    try { if (!u.ledger) u.ledger = []; u.ledger.unshift({ id: uid('GFT'), type: 'Gift Reward', coins: c, at: new Date().toISOString(), ref: ref }); } catch (e) {}
    SAVE(u); TOAST('🎉 ' + c + ' Coins मिल गए'); render();
  }
  function act(b, u, a) {
    const g = G(u, cur.id), m = curM(g); if (!m) return;
    if (a === 'link') { if (LINK) { try { window.open(LINK, '_blank'); } catch (e) { location.href = LINK; } } else TOAST('ऑफ़र का लिंक अभी जुड़ा नहीं है, जल्द चालू होगा।'); m.link = Date.now(); SAVE(u); render(); }
    else if (a === 's0') { m.at[0] = Date.now(); m.i = 1; SAVE(u); render(); }
    else if (a === 'shot') { const f = $('gfFile'); if (f) f.click(); }
    else if (a === 'use') { m.use = Date.now(); SAVE(u); render(); }
    else if (a === 'fin') finish(u, b);
  }
  /* स्क्रीनशॉट छोटा करके Firestore में भेजना */
  function shrink(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        try {
          let w = img.width, h = img.height, mx = 1000; if (w > mx) { h = Math.round(h * mx / w); w = mx; }
          const c = document.createElement('canvas'); let q = 0.7, out = '';
          for (let k = 0; k < 6; k++) { c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); out = c.toDataURL('image/jpeg', q); if (out.length <= 280000) break; q -= 0.1; if (k >= 2) { w = Math.round(w * 0.8); h = Math.round(h * 0.8); } }
          URL.revokeObjectURL(url); out.length <= 380000 ? res(out) : rej(new Error('big'));
        } catch (e) { rej(e); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  function writeDoc(mid, k, p, t) {
    const d = db(), id = fuid(); if (!d || !id) return Promise.reject(new Error('login'));
    return d.collection('giftClaims').doc(id + '_' + mid + '_' + k + '_' + Date.now()).set({ uid: id, mid: mid, k: k, at: new Date().toISOString(), p: p || '', t: t || '' });
  }
  async function sendShot(u, file) {
    const b = document.querySelector('[data-a="shot"]'); if (b) { b.disabled = true; b.textContent = 'भेज रहे हैं…'; }
    try {
      const p = await shrink(file); await writeDoc(cur.id, 'proof', p, '');
      const m = curM(G(u, cur.id)); if (!m || m.i !== 1) return;
      m.at[1] = Date.now(); m.i = 2; SAVE(u); TOAST('स्क्रीनशॉट भेज दिया। अब 30 मिनट में ऐप 5 मिनट चलाओ।'); render();
    } catch (e) { TOAST('स्क्रीनशॉट नहीं जा सका। इंटरनेट और लॉगिन जाँचकर फिर कोशिश करो।'); if (b) { b.disabled = false; b.textContent = 'स्क्रीनशॉट भेजो'; } }
  }
  async function finish(u, b) {
    const m = curM(G(u, cur.id)); if (!m || m.i < 2) return;
    if (Date.now() < m.use + USE_MS) return;
    if (m.i === 5) {
      if (b) { b.disabled = true; b.textContent = 'जमा हो रहा है…'; }
      const at = m.at.slice(); at[5] = Date.now();
      try { await writeDoc(cur.id, 'done', '', JSON.stringify(at)); }
      catch (e) { TOAST('अभी जमा नहीं हो सका। इंटरनेट और लॉगिन जाँचकर फिर कोशिश करो।'); if (b) { b.disabled = false; b.textContent = 'पूरा करो'; } return; }
      m.at[5] = at[5]; m.i = 6; m.st = 'done'; m.end = at[5]; m.use = 0; SAVE(u); TOAST('🎉 गिफ्ट मिशन पूरा हुआ!'); render(); return;
    }
    m.at[m.i] = Date.now(); m.i++; m.use = 0; SAVE(u); TOAST('काम पूरा हुआ ✓'); render();
  }

  /* ----- History ----- */
  const BG = { run: 'linear-gradient(135deg,#2aa8f0,#1b7fd3)', done: 'linear-gradient(135deg,#22a06b,#16805a)', fail: 'linear-gradient(135deg,#e5484d,#b4232a)' };
  const BADGE = { run: 'चल रहा ⏳', done: 'पूरा ✓', fail: 'फेल ✗' };
  function histHTML(u, g) {
    const M = MIS[cur.id];
    const tabs = [['all', 'सब'], ['run', 'चल रहे'], ['done', 'पूरे'], ['fail', 'फेल']];
    let h = top(M.n + ' · History', '') + '<div class="gftabs">' + tabs.map((t) => '<button class="gftab' + (cur.tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    const list = g.ms.map((m, i) => ({ m, i })).reverse().filter((x) => cur.tab === 'all' || x.m.st === cur.tab);
    if (!list.length) return h + '<div class="gfempty">' + (g.ms.length ? 'इस टैब में कोई मिशन नहीं।' : 'अभी कोई गिफ्ट मिशन नहीं है।') + '</div>';
    return h + list.map((x) => {
      const m = x.m, pend = pendingOf(m);
      const coin = m.st === 'run' ? '🪙 ' + earnedOf(m) + (pend ? ' · लेने बाकी ' + pend : '') : '🪙 ' + earnedOf(m) + ' मिले' + (pend ? ' · ' + pend + ' लेने बाकी' : '');
      return '<div class="gfhc" data-det="' + x.i + '" style="background:' + BG[m.st] + '"><div class="gfrow"><b>गिफ्ट मिशन · ' + (x.i + 1) + '</b><span class="gfbd">' + BADGE[m.st] + '</span></div><small>शुरू: ' + fmt(m.t0) + '</small><div class="gfrow" style="margin-top:6px"><small style="opacity:1;font-weight:700">' + Math.min(m.i, 6) + '/6 काम</small><small style="opacity:1;font-weight:800">' + coin + '</small></div></div>';
    }).join('');
  }
  function bindHist(u, g) {
    document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { cur.tab = b.dataset.tab; render(); });
    document.querySelectorAll('[data-det]').forEach((b) => b.onclick = () => { const i = +b.dataset.det, m = g.ms[i]; if (!m) return; if (m.st === 'run') { cur.back = cur.back.filter(() => true); go('gift'); } else go('det', { sel: i }); });
  }
  function detHTML(u, g) {
    const m = g.ms[cur.sel]; if (!m) return top('गिफ्ट मिशन', '') + '<div class="gfempty">मिशन नहीं मिला।</div>';
    const n = cur.sel + 1, bg = BG[m.st];
    let sum = '<div class="gfsum" style="background:' + bg + '"><div class="gfrow"><b style="font-size:19px">' + (m.st === 'done' ? '6/6 काम पूरे 🎉' : m.st === 'fail' ? 'मिशन फेल ✗' : m.i + '/6 काम पूरे') + '</b><span class="gfbd">' + BADGE[m.st] + '</span></div>';
    sum += '<div class="gfrow"><span>शुरू</span><b>' + fmt(m.t0) + '</b></div>';
    if (m.st === 'done') sum += '<div class="gfrow"><span>खत्म</span><b>' + fmt(m.end) + '</b></div>';
    if (m.st === 'fail') sum += '<div class="gfrow"><span>फेल हुआ</span><b>' + fmt(m.ft) + '</b></div><div class="gfrow"><span>कारण</span><b style="text-align:right">' + E(whyFail(m)) + '</b></div>';
    sum += '<div class="gfrow"><span>Coins</span><b>🪙 ' + earnedOf(m) + ' मिले · ' + pendingOf(m) + ' लेने बाकी</b></div></div>';
    return top('गिफ्ट मिशन · ' + n, '') + sum + listHTML(m, false);
  }

  /* ---------- जोड़ना ---------- */
  document.addEventListener('click', (e) => {
    const s = e.target.closest && e.target.closest('[data-gf]');
    if (s && USER()) { e.preventDefault(); e.stopPropagation(); open(s.dataset.gf); return; }
    const so = e.target.closest && e.target.closest('[data-go="offers"]');
    if (so && USER()) { e.preventDefault(); e.stopPropagation(); open('so'); }
  }, true);
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(ensureHome, 150); };
  function start() { later(); const r = $('root') || document.body; new MutationObserver(later).observe(r, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.TTGift = { open, close };
})();
