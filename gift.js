/* Task Tandav: गिफ्ट 1, गिफ्ट 2 और Super Offer (gift.js)
   - होम पर CAPTCHA के नीचे दो पट्टियाँ: गिफ्ट 1, गिफ्ट 2 (नंबर पहचानने का गेम, हर सही जवाब के बाद Ad, +1 💎, 40 पर गिफ्ट)
   - Super Offer: पुराने Play Game वाले 💎 (u.dia) से, फ़ीस SO_FEE। "Complete" दबाने पर 💎 कटते हैं।
   - हर मिशन के 6 काम। मिशन का पेज Complete / गिफ्ट खोलते ही एक बार खुलता है; उसके बाद सिर्फ़ History में।
   - हर तीनों (गिफ्ट 1, गिफ्ट 2, Super Offer) रोज़ DAY_MAX बार खुल सकते हैं। एक साथ कई मिशन चल सकते हैं।
   - काम 1+2: स्क्रीनशॉट भेजते ही दोनों पूरे, दोनों के Claim आते हैं।
   - काम 3 से 6: खुलने पर Claim आता है; दबाते ही 30 मिनट का टाइमर; इसमें ऐप 5 मिनट चलाकर लौटो, तब काम पूरा और Coins जुड़ते हैं। नहीं तो मिशन फेल।
   - काम 4, 5, 6 काम 3 पूरा होने से 7, 15, 35 घंटे (कुल गिनती) बाद खुलते हैं।
   - स्क्रीनशॉट और पूरे हुए मिशन की सूचना Firestore की `giftClaims` में जाती है।
   💎 (Play Game वाले, गिफ्ट 1, गिफ्ट 2) का असली हिसाब सर्वर (Worker `/dia`) पर है; फ़ोन में सिर्फ़ उसकी कॉपी दिखती है।
   index.html में app2.js के बाद लोड होनी चाहिए। बंद करना हो तो index.html से इसकी लाइन हटा दें। */
(function () {
  'use strict';
  /* ===== यहाँ बदलाव करें ===== */
  const NEED = 40;                    // गिफ्ट 1 / गिफ्ट 2 की पट्टी के 💎
  const SO_FEE = 28;                  // Super Offer की फ़ीस (पुराने Play Game वाले 💎)
  const DAY_MAX = 5;                  // तीनों में से हर एक रोज़ अधिकतम इतनी बार
  const H = 3600000, MIN = 60000;
  const WIN = 30 * MIN;               // Claim दबाने के बाद ऐप 5 मिनट चलाने के लिए इतना समय
  const USE_MS = 5 * MIN;             // ऐप चलाने का समय
  const KEEP = 60;                    // History में अधिकतम इतने मिशन
  const STEPS = [
    { t: 'ऐप इंस्टॉल करो और रजिस्टर करो', d: 'Watch Ad में आए विज्ञापन से ऐप इंस्टॉल करके रजिस्टर करो', c: 30 },
    { t: 'स्क्रीनशॉट प्रूफ भेजो', d: '"इंस्टॉल और रजिस्टर कर लिया" का स्क्रीनशॉट', c: 40 },
    { t: 'ऐप 5 मिनट चलाओ', d: 'Claim दबाने के 30 मिनट में ऐप 5 मिनट चलाकर लौटो, नहीं तो मिशन फेल', c: 80 },
    { t: '7 घंटे बाद, 5 मिनट चलाओ', d: 'काम 3 पूरा होने के 7 घंटे बाद खुलेगा', c: 150, w: 7 * H },
    { t: '15 घंटे बाद, 5 मिनट चलाओ', d: 'काम 3 पूरा होने के 15 घंटे बाद खुलेगा', c: 200, w: 15 * H },
    { t: '35 घंटे बाद, 5 मिनट चलाओ', d: 'काम 3 पूरा होने के 35 घंटे बाद खुलेगा', c: 200, w: 35 * H }];
  const TOTAL = STEPS.reduce((a, s) => a + s.c, 0);
  const MIS = {
    g1: { n: 'गिफ्ट 1', game: true, bg: 'linear-gradient(135deg,#7c4dff,#2F9BFF)', fg: '#5b3df0' },
    g2: { n: 'गिफ्ट 2', game: true, bg: 'linear-gradient(135deg,#ec4899,#c92a7a)', fg: '#c92a7a' },
    so: { n: 'Super Offer', game: false, bg: 'linear-gradient(135deg,#ff8a3d,#f06a12)', fg: '#f06a12' } };
  const WORDS = ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस'];
  const MON = ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'];
  const OPT_BG = ['#7c4dff', '#22a06b', '#ff8a3d', '#ec4899'];
  const IDS = ['g1', 'g2', 'so'];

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
  const dayKey = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);   // भारत की तारीख़

  /* ---------- डेटा ----------
     u.gf[id] = { dia, cnt, day:{d,n}, ms:[मिशन] }
     मिशन = { id, no, st: run|done|fail, i (पूरे हुए काम), at[], use (Claim दबाने का समय), hid (ऐप से बाहर गया), cl[], t0, end, fi, ft } */
  function G(u, id) {
    if (!u.gf || typeof u.gf !== 'object' || Array.isArray(u.gf)) u.gf = {};
    if (u.gfv !== 2) { Object.keys(u.gf).forEach((k) => { if (u.gf[k] && typeof u.gf[k] === 'object') { u.gf[k].ms = []; u.gf[k].cnt = 0; } }); u.gfv = 2; }
    const g = u.gf[id] = (u.gf[id] && typeof u.gf[id] === 'object') ? u.gf[id] : {};
    if (typeof g.dia !== 'number' || g.dia < 0) g.dia = 0;
    if (typeof g.cnt !== 'number') g.cnt = 0;
    if (!g.day || typeof g.day !== 'object') g.day = { d: '', n: 0 };
    if (g.day.d !== dayKey()) g.day = { d: dayKey(), n: 0 };
    if (!Array.isArray(g.ms)) g.ms = [];
    g.ms = g.ms.filter((m) => m && typeof m === 'object' && Array.isArray(m.at));
    g.ms.forEach((m) => { if (!Array.isArray(m.cl)) m.cl = []; });
    return g;
  }
  const leftToday = (g) => Math.max(0, DAY_MAX - g.day.n);
  const runs = (g) => g.ms.filter((m) => m.st === 'run');
  const doneN = (g) => g.ms.filter((m) => m.st === 'done').length;
  function startM(g) {
    g.cnt++; g.day.n++;
    const m = { id: Date.now().toString(36), no: g.cnt, st: 'run', i: 0, at: [], use: 0, hid: 0, cl: [], t0: Date.now(), end: 0, fi: -1, ft: 0 };
    g.ms.push(m); while (g.ms.length > KEEP) g.ms.shift();
    return g.ms.length - 1;
  }
  const opensAt = (m, i) => (i >= 3 && m.at[2] ? m.at[2] + STEPS[i].w : 0);
  const stepDone = (m, i) => m.st === 'done' || i < m.i;
  const earnedOf = (m) => STEPS.reduce((a, s, i) => a + (m.cl[i] ? s.c : 0), 0);
  const pendingOf = (m) => STEPS.reduce((a, s, i) => a + (stepDone(m, i) && !m.cl[i] ? s.c : 0), 0);
  const whyFail = () => 'Claim दबाने के 30 मिनट में ऐप 5 मिनट नहीं चलाया';
  /* Claim के बाद 30 मिनट निकल गए और काम पूरा नहीं हुआ तो मिशन फेल */
  function check(g) {
    let ch = false; const now = Date.now();
    runs(g).forEach((m) => { if (m.i >= 2 && m.use && now > m.use + WIN) { m.st = 'fail'; m.fi = m.i; m.ft = m.use + WIN; m.end = m.ft; m.use = 0; m.hid = 0; ch = true; } });
    return ch;
  }
  function state(u, id) { const g = G(u, id); if (check(g)) SAVE(u); return g; }

  /* ---------- Coins जोड़ना (हर काम एक बार; सर्वर का `offer` रास्ता, ref अलग-अलग) ---------- */
  function credit(u, id, m, i) {
    if (m.cl[i]) return false;
    const c = STEPS[i].c, ref = 'gf:' + id + ':' + m.id + ':' + i;
    m.cl[i] = true;
    u.coins = (u.coins || 0) + c; u.earned = (u.earned || 0) + c;
    try { srvEarn('offer', c, ref); } catch (e) {}
    try { if (!u.ledger) u.ledger = []; u.ledger.unshift({ id: uid('GFT'), type: 'Gift Reward', coins: c, at: new Date().toISOString(), ref: ref }); } catch (e) {}
    return true;
  }
  async function completeStep(u, id, m) {
    const i = m.i; if (m.st !== 'run' || i < 2 || i > 5) return false;
    if (i === 5) { const at = m.at.slice(); at[5] = Date.now(); try { await writeDoc(id, 'done', '', JSON.stringify({ no: m.no, at: at })); } catch (e) {} }
    if (m.st !== 'run' || m.i !== i) return false;
    m.at[i] = Date.now(); m.i = i + 1; m.use = 0; m.hid = 0;
    credit(u, id, m, i);
    if (m.i >= 6) { m.st = 'done'; m.end = m.at[5]; }
    SAVE(u); return true;
  }
  /* ऐप से बाहर जाकर 5 मिनट बाद लौटा तो काम अपने आप पूरा */
  async function resume() {
    const u = USER(); if (!u) return; let any = false;
    for (const id of IDS) {
      const g = state(u, id);
      for (const m of runs(g)) {
        if (!(m.i >= 2 && m.use && m.hid)) continue;
        const now = Date.now();
        if (now - m.hid >= USE_MS && now <= m.use + WIN) { if (await completeStep(u, id, m)) { any = true; TOAST('🎉 काम पूरा हुआ, Coins जुड़ गए'); } }
        else if (now - m.hid < USE_MS) { m.hid = 0; SAVE(u); any = true; TOAST('ऐप 5 मिनट नहीं चलाया। 30 मिनट में फिर जाकर 5 मिनट चलाओ।'); }
      }
    }
    if (any && cur) render(); else ensureHome();
  }
  document.addEventListener('visibilitychange', () => {
    const u = USER(); if (!u) return;
    if (document.hidden) {
      let ch = false;
      IDS.forEach((id) => runs(G(u, id)).forEach((m) => { if (m.i >= 2 && m.use && !m.hid && Date.now() <= m.use + WIN) { m.hid = Date.now(); ch = true; } }));
      if (ch) SAVE(u);
    } else resume();
  });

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
    const g = state(u, id), M = MIS[id], r = runs(g).length;
    const sub = 'नंबर पहचानो · 💎 ' + g.dia + '/' + NEED + (r ? ' · चल रहे मिशन: ' + r : '') + (doneN(g) ? ' · पूरे: ' + doneN(g) : '');
    const btn = g.dia >= NEED ? '🎁 खोलो' : 'खेलो';
    return '<div class="gfst" data-gf="' + id + '" style="background:' + M.bg + ';cursor:pointer"><div class="gfrow"><div><b style="font-size:18px">' + E(M.n) + '</b><div style="font-size:12px;opacity:.92;margin-top:2px">' + E(sub) + '</div></div><button class="gfbtn" style="color:' + M.fg + '">' + btn + '</button></div><div class="gfbar"><i style="width:' + Math.min(100, g.dia / NEED * 100).toFixed(1) + '%"></i></div></div>';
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
    addCss(); state(u, id); dSync();
    cur = { id, view: MIS[id].game ? 'game' : 'unlock', back: [], tab: 'all', sel: -1 };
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
    let h;
    if (cur.view === 'game') h = gameHTML(u, g);
    else if (cur.view === 'unlock') h = soHTML(u, g);
    else if (cur.view === 'hist') h = histHTML(u, g);
    else h = detHTML(u, g);
    p.style.background = cur.view === 'unlock' ? 'linear-gradient(#f06a12,#8a2a0a)' : ''; p.style.color = cur.view === 'unlock' ? '#fff' : '';
    p.innerHTML = h; p.scrollTop = 0;
    $('gfX').onclick = back;
    if ($('gfHist')) $('gfHist').onclick = () => go('hist');
    if ($('gfHist2')) $('gfHist2').onclick = () => go('hist');
    if (cur.view === 'game') bindGame(u, g);
    else if (cur.view === 'unlock') bindSo(u, g);
    else if (cur.view === 'hist') bindHist(u, g);
    else bindDet(u, g);
  }

  /* ----- गेम (गिफ्ट 1 / गिफ्ट 2) ----- */
  function newRound() {
    const pool = []; while (pool.length < 4) { const n = 1 + Math.floor(Math.random() * 20); if (pool.indexOf(n) < 0) pool.push(n); }
    const kind = ['word', 'word', 'big', 'small'][Math.floor(Math.random() * 4)];
    let ans = pool[0];
    if (kind === 'big') ans = Math.max.apply(null, pool); else if (kind === 'small') ans = Math.min.apply(null, pool); else ans = pool[Math.floor(Math.random() * 4)];
    round = { nums: pool, kind, ans };
  }
  const doneCard = (g, dark) => '<div class="gfdone"><div><small>पूरे हुए गिफ्ट मिशन</small><b>🏅 ' + doneN(g) + '</b></div><button class="gfbtn" id="gfHist2" style="color:#fff;background:linear-gradient(135deg,#7c4dff,#5b3df0)">View History</button></div>';
  function gameHTML(u, g) {
    const M = MIS[cur.id], full = g.dia >= NEED;
    if (!round) newRound();
    const bar = '<div class="gfst" style="background:' + M.bg + '"><div class="gfrow"><b style="font-size:15px">' + (full ? 'पट्टी पूरी भर गई!' : 'भरो पट्टी, खोलो इनाम') + '</b><span class="gfbtn" style="color:' + M.fg + ';padding:6px 12px">' + g.dia + '/' + NEED + (full ? ' ✓' : '') + '</span></div><div class="gfbar" style="height:16px"><i style="width:' + Math.min(100, g.dia / NEED * 100).toFixed(1) + '%"></i></div><div style="font-size:11px;text-align:right;margin-top:4px;opacity:.9">← पट्टी दाएँ से बाएँ भरती है</div></div>';
    const right = histBtn + '<div class="gfdia">' + diaSvg + g.dia + '</div>';
    if (full) {
      const lim = leftToday(g) <= 0;
      return top(M.n, right) + bar + '<div class="gfgift"><svg viewBox="0 0 120 120" width="130" height="130"><rect x="14" y="48" width="92" height="62" rx="10" fill="#ff8a3d"/><rect x="8" y="34" width="104" height="22" rx="8" fill="#f06a12"/><rect x="52" y="34" width="16" height="76" fill="#ffd54a"/><path d="M60 34C40 8 18 20 34 34zM60 34C80 8 102 20 86 34z" fill="#ffd54a"/></svg><div style="font-weight:800;font-size:20px;margin:8px 0 14px">बधाई! गिफ्ट तैयार है</div>'
        + (lim ? '<button class="gfbtn" disabled style="background:#c8cce6;color:#fff">आज की ' + DAY_MAX + ' की सीमा पूरी</button><div class="gfnote">कल फिर खोल सकोगे।</div>'
          : '<button class="gfbtn" id="gfOpen">🎁 गिफ्ट खोलो</button><div class="gfnote">गिफ्ट खोलने पर ' + NEED + ' डायमंड खर्च होंगे और 6 कामों का गिफ्ट मिशन शुरू होगा। आज ' + leftToday(g) + ' बार और खुल सकता है।</div>') + '</div>' + doneCard(g);
    }
    let hint = ''; const r = round;
    if (r.kind === 'word') hint = '<small>हिंट: यह नंबर चुनो</small><b>' + WORDS[r.ans] + '</b>';
    else if (r.kind === 'big') hint = '<small>हिंट: इनमें से</small><b>सबसे बड़ा नंबर चुनो</b>';
    else hint = '<small>हिंट: इनमें से</small><b>सबसे छोटा नंबर चुनो</b>';
    return top(M.n, right) + bar + '<div class="gfh">सही नंबर चुनो</div><div class="gfopts">' + r.nums.map((n, i) => '<button class="gfo" data-n="' + n + '" style="background:' + OPT_BG[i] + '">' + n + '</button>').join('') + '</div><div class="gfhint" id="gfHint">' + hint + '</div><div class="gfnote">सही नंबर दबाओ। हर सही जवाब के बाद विज्ञापन चलेगा, खत्म होने पर 1 डायमंड मिलेगा।</div>' + doneCard(g);
  }
  function bindGame(u, g) {
    if ($('gfOpen')) $('gfOpen').onclick = async () => {
      const g2 = G(u, cur.id); if (g2.dia < NEED || leftToday(g2) <= 0 || spending) return;
      const id = cur.id; spending = true; $('gfOpen').disabled = true;
      const ok = await dSpend(id); spending = false;
      if (!ok || !cur || cur.id !== id) { if (cur) render(); return; }
      const uu = USER(); if (!uu) return;
      const gg = G(uu, id); if (leftToday(gg) <= 0) { if (cur) render(); return; }
      const k = startM(gg); SAVE(uu); round = null; go('det', { sel: k });
    };
    document.querySelectorAll('.gfo').forEach((b) => b.onclick = async () => {
      if (busy) return;
      const n = +b.dataset.n;
      if (n !== round.ans) { b.classList.add('gfshake'); TOAST('गलत नंबर, फिर कोशिश करो।'); setTimeout(() => b.classList.remove('gfshake'), 400); return; }
      busy = true;
      const ok = await showAd('अगले सवाल से पहले विज्ञापन');
      if (!cur) { busy = false; return; }
      if (!ok) { busy = false; TOAST('विज्ञापन नहीं आया, 💎 नहीं मिला। फिर कोशिश करो।'); return; }
      const uu = USER(), gg = G(uu, cur.id); if (gg.dia < NEED) { gg.dia++; dEnq(cur.id); } SAVE(uu);
      round = null; busy = false; render();
    });
  }
  /* विज्ञापन। वेब पर (जहाँ Ad नहीं) सीधे आगे बढ़ता है */
  async function showAd(msg) {
    const A = ADS(); if (!A) return true;
    const d = document.createElement('div'); d.id = 'gfBusy'; d.className = 'gfbusy'; d.textContent = msg + '…'; document.body.appendChild(d);
    let ok = false;
    try { ok = await A.showInterstitial(); if (!ok) { await sleep(2500); ok = await A.showInterstitial(); } } catch (e) { ok = false; }
    d.remove(); return !!ok;
  }

  /* ----- Super Offer: पुराने Play Game वाले 💎 (u.dia), फ़ीस SO_FEE ----- */
  const soBal = (u) => (typeof u.dia === 'number' && u.dia > 0 ? u.dia : 0);
  function soHTML(u, g) {
    const bal = soBal(u), ok = bal >= SO_FEE, lim = leftToday(g) <= 0;
    let btn;
    if (lim) btn = '<button class="gfbtn" disabled style="width:100%;margin-top:12px;background:rgba(255,255,255,.3);color:#fff;padding:14px;font-size:16px">आज की ' + DAY_MAX + ' की सीमा पूरी</button><div class="gfnote" style="color:#fff">कल फिर खोल सकोगे।</div>';
    else if (ok) btn = '<button class="gfbtn" id="gfUnlock" style="width:100%;margin-top:12px;background:linear-gradient(135deg,#22a06b,#16805a);color:#fff;padding:14px;font-size:17px;box-shadow:0 0 0 4px rgba(255,255,255,.35)">✅ Complete</button><div class="gfnote" style="color:#fff">दबाने पर 💎 ' + SO_FEE + ' कटेंगे और काम का पेज खुलेगा · आज ' + leftToday(g) + ' बार और</div>';
    else btn = '<button class="gfbtn" disabled style="width:100%;margin-top:12px;background:linear-gradient(135deg,#1a2a6c,#5c1a1a);color:#fff;padding:14px;font-size:16px">🔒 Unlock Offer</button><div class="gfnote" style="color:#fff">💎 ' + (SO_FEE - bal) + ' और चाहिए · Play Game खेलकर 💎 पाओ</div>';
    return '<div class="gftop" style="color:#fff"><button class="gfback" id="gfX">←</button><b>Super Offers</b><div class="gfdia" style="background:rgba(255,255,255,.22);color:#fff;box-shadow:none">' + diaSvg + bal + '</div></div>'
      + '<div style="background:#7a1a08;border-radius:22px;padding:14px;text-align:center"><b style="font-size:16px">Your Statistics</b><div style="background:#f0502a;border-radius:16px;margin-top:10px;padding:12px;display:flex;justify-content:space-around;align-items:center"><div><b style="font-size:24px">🏅 ' + doneN(g) + '</b><div style="font-size:12px;margin:2px 0 8px">पूरे हुए</div><button class="gfbtn" id="gfHist2" style="background:rgba(255,255,255,.22);color:#fff;padding:7px 14px;font-size:12px">📜 View History</button></div></div></div>'
      + '<div style="margin:16px 2px 8px;font-weight:800">✦ Super Offers <span style="background:#7a1a08;padding:2px 8px;font-size:12px">NEW OFFER</span></div>'
      + '<div style="background:rgba(255,255,255,.2);border-radius:20px;padding:14px"><div class="gfrow"><div><b style="font-size:16px">WATCH AD</b><div style="font-size:15px;margin-top:4px">🪙 ' + TOTAL + '</div></div><div style="background:#10204f;border-radius:20px;padding:4px 12px 4px 4px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:13px"><span style="background:#fff;color:#111;border-radius:16px;padding:6px 10px">💎 ' + SO_FEE + '</span>Fees</div></div>' + btn + '</div>';
  }
  function bindSo(u, g) {
    const b = $('gfUnlock'); if (!b) return;
    b.onclick = async () => {
      const so = G(u, 'so'); if (leftToday(so) <= 0 || soBal(u) < SO_FEE || spending) return;
      spending = true; b.disabled = true;
      const ok = await dSpend('so'); spending = false;
      if (!ok || !cur) { if (cur) render(); return; }
      const uu = USER(); if (!uu) return;
      const s2 = G(uu, 'so'); if (leftToday(s2) <= 0) { if (cur) render(); return; }
      try { if (!uu.diaLog) uu.diaLog = []; uu.diaLog.unshift({ id: uid('DM'), type: 'Offer Fee', dia: -SO_FEE, at: new Date().toISOString(), ref: 'so' }); } catch (e) {}
      const k = startM(s2); SAVE(uu); go('det', { sel: k });
    };
  }

  /* ----- मिशन का पेज (6 काम) ----- */
  const fmtHMS = (ms) => { ms = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60; return (h ? h + ' घंटा ' : '') + (h || m ? String(m).padStart(2, '0') + ':' : '') + String(s).padStart(2, '0'); };
  const fmtMS = (ms) => { ms = Math.max(0, Math.floor(ms / 1000)); return String(Math.floor(ms / 60)).padStart(2, '0') + ':' + String(ms % 60).padStart(2, '0'); };
  const adBtn = () => '<button class="gfad" id="gfAd">▶ Watch Ad</button><div class="gfnote">विज्ञापन देखो। उसमें जो ऐप पसंद आए उसे इंस्टॉल करना तुम्हारी मर्ज़ी है। विज्ञापन देखने या उस पर क्लिक करने का कोई इनाम नहीं मिलेगा।</div>';
  /* act=true: चालू मिशन के बटन दिखें; false: सिर्फ़ पढ़ने वाला */
  function listHTML(m, act) {
    const now = Date.now();
    return STEPS.map((s, i) => {
      const ok = stepDone(m, i), failedHere = m.st === 'fail' && i === m.fi, run = m.st === 'run';
      const curr = run && ((i < 2 && m.i < 2 && (i === 0 || i === 1)) || (i >= 2 && i === m.i));
      const cls = ok ? 'ok' : failedHere ? 'bad' : curr ? '' : 'lock';
      let sub = '', right = '<div class="gfc">🪙 ' + s.c + '</div>';
      if (ok) {
        sub = '<div class="gfs ok">पूरा हुआ' + (m.at[i] ? ' · ' + fmt(m.at[i]) : '') + '</div>';
        right = m.cl[i] ? '<div class="gfgot">✓ मिले<br>🪙 ' + s.c + '</div>' : '<button class="gfcl" data-cl="' + i + '">Claim<br>🪙 ' + s.c + '</button>';
      } else if (failedHere) sub = '<div class="gfs bd">30 मिनट में पूरा नहीं हुआ</div>';
      else if (curr && act) {
        if (i === 0) sub = '<div class="gfs">Watch Ad से ऐप इंस्टॉल करके रजिस्टर करो</div>';
        else if (i === 1) sub = '<button class="gfact pk" data-a="shot">स्क्रीनशॉट भेजो</button><input type="file" accept="image/*" hidden id="gfFile">';
        else {
          const op = opensAt(m, i);
          if (now < op) sub = '<div class="gfs lk" data-open="' + op + '">खुलने में: ' + fmtHMS(op - now) + '</div>';
          else if (!m.use) right = '<button class="gfcl" data-a="go">Claim<br>🪙 ' + s.c + '</button>';
          else {
            const dl = m.use + WIN;
            sub = '<div class="gfs bd" data-dead="' + dl + '">इतने में करना है: ' + fmtMS(dl - now) + '</div><div class="gfs" style="margin-top:3px">इंस्टॉल किया ऐप 5 मिनट चलाकर यहाँ लौटो</div>';
            if (now >= m.use + USE_MS) sub += '<button class="gfact" data-a="fin">पूरा करो</button>';
            else sub += '<div class="gfs lk" data-fin="' + (m.use + USE_MS) + '" style="margin-top:3px">पूरा करने का बटन: ' + fmtMS(m.use + USE_MS - now) + ' बाद</div>';
          }
        }
      } else if (m.st === 'fail' && !ok) sub = '<div class="gfs lk">नहीं खुला</div>';
      return '<div class="gfcard ' + cls + '" data-ttx="1"><div class="gfn">' + (ok ? '✓' : failedHere ? '✗' : i + 1) + '</div><div class="gfx"><b>' + E(s.t) + '</b><small>' + E(s.d) + '</small>' + sub + '</div>' + right + '</div>';
    }).join('');
  }
  const BG = { run: 'linear-gradient(135deg,#2aa8f0,#1b7fd3)', done: 'linear-gradient(135deg,#22a06b,#16805a)', fail: 'linear-gradient(135deg,#e5484d,#b4232a)' };
  const BADGE = { run: 'चल रहा ⏳', done: 'पूरा ✓', fail: 'फेल ✗' };
  function detHTML(u, g) {
    const m = g.ms[cur.sel]; if (!m) return top('गिफ्ट मिशन', '') + '<div class="gfempty">मिशन नहीं मिला।</div>';
    let sum = '<div class="gfsum" style="background:' + BG[m.st] + '"><div class="gfrow"><b style="font-size:19px">' + (m.st === 'done' ? '6/6 काम पूरे 🎉' : m.st === 'fail' ? 'मिशन फेल ✗' : Math.min(m.i, 6) + '/6 काम पूरे') + '</b><span class="gfbd">' + BADGE[m.st] + '</span></div>';
    sum += '<div class="gfrow"><span>शुरू</span><b>' + fmt(m.t0) + '</b></div>';
    if (m.st === 'done') sum += '<div class="gfrow"><span>खत्म</span><b>' + fmt(m.end) + '</b></div>';
    if (m.st === 'fail') sum += '<div class="gfrow"><span>फेल हुआ</span><b>' + fmt(m.ft) + '</b></div><div class="gfrow"><span>कारण</span><b style="text-align:right">' + E(whyFail()) + '</b></div>';
    sum += '<div class="gfrow"><span>कमाए / लेने बाकी</span><b>🪙 ' + earnedOf(m) + ' / ' + TOTAL + ' · ' + pendingOf(m) + ' बाकी</b></div></div>';
    return top('गिफ्ट मिशन · ' + m.no, '') + sum + listHTML(m, m.st === 'run') + (m.st === 'run' ? adBtn() : '');
  }
  function bindDet(u, g) {
    const m = g.ms[cur.sel]; if (!m) return;
    document.querySelectorAll('[data-cl]').forEach((b) => b.onclick = () => claim(u, +b.dataset.cl));
    if ($('gfAd')) $('gfAd').onclick = async () => {
      const A = ADS(); if (!A) return TOAST('विज्ञापन अभी उपलब्ध नहीं है।');
      $('gfAd').disabled = true; try { await A.showRewarded(); } catch (e) {} if ($('gfAd')) $('gfAd').disabled = false;
    };
    if (m.st !== 'run') return;
    document.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => act(b, u, b.dataset.a));
    const f = $('gfFile'); if (f) f.onchange = () => { if (f.files && f.files[0]) sendShot(u, f.files[0]); };
    tick = setInterval(() => {
      if (!cur) return; const gg = G(u, cur.id); if (check(gg)) { SAVE(u); return render(); }
      let redo = false; const now = Date.now();
      document.querySelectorAll('[data-open]').forEach((e) => { const l = +e.dataset.open - now; if (l <= 0) redo = true; else e.textContent = 'खुलने में: ' + fmtHMS(l); });
      document.querySelectorAll('[data-dead]').forEach((e) => { const l = +e.dataset.dead - now; if (l <= 0) redo = true; else e.textContent = 'इतने में करना है: ' + fmtMS(l); });
      document.querySelectorAll('[data-fin]').forEach((e) => { const l = +e.dataset.fin - now; if (l <= 0) redo = true; else e.textContent = 'पूरा करने का बटन: ' + fmtMS(l) + ' बाद'; });
      if (redo) render();
    }, 1000);
  }
  /* काम 1 और 2 का Claim (Coins एक बार जुड़ते हैं) */
  function claim(u, i) {
    const g = G(u, cur.id), m = g.ms[cur.sel];
    if (!m || !(i === 0 || i === 1) || !stepDone(m, i) || m.cl[i]) return;
    if (!credit(u, cur.id, m, i)) return;
    SAVE(u); TOAST('🎉 ' + STEPS[i].c + ' Coins मिल गए'); render();
  }
  function act(b, u, a) {
    const g = G(u, cur.id), m = g.ms[cur.sel]; if (!m || m.st !== 'run') return;
    if (a === 'shot') { const f = $('gfFile'); if (f) f.click(); }
    else if (a === 'go') { if (m.i < 2 || m.use || Date.now() < opensAt(m, m.i)) return; m.use = Date.now(); m.hid = 0; SAVE(u); TOAST('30 मिनट का टाइमर चालू। इंस्टॉल किया ऐप 5 मिनट चलाकर लौटो।'); render(); }
    else if (a === 'fin') { if (m.use && Date.now() >= m.use + USE_MS) { b.disabled = true; completeStep(u, cur.id, m).then((ok) => { if (ok) TOAST('🎉 काम पूरा हुआ, Coins जुड़ गए'); if (cur) render(); }); } }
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
  function writeDoc(id, k, p, t) {
    const d = db(), uid0 = fuid(); if (!d || !uid0) return Promise.reject(new Error('login'));
    return d.collection('giftClaims').doc(uid0 + '_' + id + '_' + k + '_' + Date.now()).set({ uid: uid0, mid: id, k: k, at: new Date().toISOString(), p: p || '', t: t || '' });
  }
  async function sendShot(u, file) {
    const b = document.querySelector('[data-a="shot"]'); if (b) { b.disabled = true; b.textContent = 'भेज रहे हैं…'; }
    try {
      const g = G(u, cur.id), m = g.ms[cur.sel]; if (!m || m.st !== 'run' || m.i >= 2) return;
      const p = await shrink(file); await writeDoc(cur.id + ':' + m.id, 'proof', p, 'मिशन ' + m.no);
      if (m.st !== 'run' || m.i >= 2) return;
      m.at[0] = m.at[1] = Date.now(); m.i = 2; SAVE(u);
      TOAST('स्क्रीनशॉट भेज दिया। काम 1 और 2 पूरे हुए, Claim दबाओ।'); render();
    } catch (e) { TOAST('स्क्रीनशॉट नहीं जा सका। इंटरनेट और लॉगिन जाँचकर फिर कोशिश करो।'); if (b) { b.disabled = false; b.textContent = 'स्क्रीनशॉट भेजो'; } }
  }

  /* ----- History ----- */
  function histHTML(u, g) {
    const M = MIS[cur.id];
    const tabs = [['all', 'सब'], ['run', 'चल रहे'], ['done', 'पूरे'], ['fail', 'फेल']];
    let h = top(M.n + ' · History', '') + '<div class="gftabs">' + tabs.map((t) => '<button class="gftab' + (cur.tab === t[0] ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    const list = g.ms.map((m, i) => ({ m, i })).reverse().filter((x) => cur.tab === 'all' || x.m.st === cur.tab);
    if (!list.length) return h + '<div class="gfempty">' + (g.ms.length ? 'इस टैब में कोई मिशन नहीं।' : 'अभी कोई गिफ्ट मिशन नहीं है।') + '</div>';
    return h + list.map((x) => {
      const m = x.m, pend = pendingOf(m);
      const coin = '🪙 ' + earnedOf(m) + ' मिले' + (pend ? ' · ' + pend + ' लेने बाकी' : '');
      return '<div class="gfhc" data-det="' + x.i + '" style="background:' + BG[m.st] + '"><div class="gfrow"><b>गिफ्ट मिशन · ' + m.no + '</b><span class="gfbd">' + BADGE[m.st] + '</span></div><small>शुरू: ' + fmt(m.t0) + '</small><div class="gfrow" style="margin-top:6px"><small style="opacity:1;font-weight:700">' + Math.min(m.i, 6) + '/6 काम</small><small style="opacity:1;font-weight:800">' + coin + '</small></div></div>';
    }).join('');
  }
  function bindHist(u, g) {
    document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { cur.tab = b.dataset.tab; render(); });
    document.querySelectorAll('[data-det]').forEach((b) => b.onclick = () => go('det', { sel: +b.dataset.det }));
  }

  /* ---------- 💎 सर्वर से (Worker `/dia`) ----------
     असली हिसाब सर्वर के `diamonds/{uid}` में है। फ़ोन में सिर्फ़ उसकी कॉपी (u.dia, u.gf.g1.dia, u.gf.g2.dia) दिखती है:
     कमाई पहले फ़ोन पर दिखती है और कतार से सर्वर जाती है; खर्च (28 / 40) सर्वर से पूछे बिना नहीं होता।
     सर्वर जो माने वही असली, उसी से फ़ोन की गिनती सुधरती है। */
  const DT = { so: 'p', g1: 'g1', g2: 'g2' };               // मिशन का नाम → सर्वर का 💎 खाना
  const DQ = 'tt_dq';
  let spending = false, dBusy = false, dNote = 0; const dSid = {};
  const dqGet = () => { try { return JSON.parse(localStorage.getItem(DQ) || '[]'); } catch (e) { return []; } };
  const dqSet = (q) => { try { localStorage.setItem(DQ, JSON.stringify(q.slice(-100))); } catch (e) {} };
  const did = () => 'D' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const dPend = (t) => { const f = fuid(); return dqGet().filter((e) => e.uid === f && e.t === t).length; };
  const dCall = (body) => { if (typeof srvCall !== 'function') return Promise.reject(new Error('srv')); return srvCall('/dia', body); };
  function dApply(u, j) {
    if (!u || !j || typeof j.p !== 'number' || typeof j.g1 !== 'number' || typeof j.g2 !== 'number') return false;
    u.dia = j.p + dPend('p'); G(u, 'g1').dia = j.g1 + dPend('g1'); G(u, 'g2').dia = j.g2 + dPend('g2');
    return true;
  }
  function dRefresh() { if (cur) render(); else ensureHome(); }
  async function dSync() {                                   // सर्वर से असली गिनती खींचना (Admin के बदलाव भी यहीं से आते हैं)
    const f = fuid(); if (!f || dBusy || spending) return;
    try {
      const j = await dCall({ op: 'get' }); const u = USER();
      if (u && fuid() === f && dApply(u, j)) { SAVE(u); dRefresh(); }
    } catch (e) {}
  }
  function dEnq(id) {                                        // एक 💎 की कमाई कतार में
    const f = fuid(); if (!f) return; const t = DT[id]; if (!t) return;
    const q = dqGet(); q.push({ id: did(), uid: f, t }); dqSet(q); setTimeout(dFlush, 600);
  }
  async function dFlush() {
    if (dBusy) return; const f = fuid(); if (!f) return;
    dBusy = true; let moved = false;
    try {
      for (;;) {
        const e = dqGet().find((x) => x.uid === f); if (!e) break;
        let j; try { j = await dCall({ op: 'earn', t: e.t, id: e.id }); } catch (x) { setTimeout(dFlush, 30000); break; }     // नेट की दिक्कत: कतार बनी रहेगी
        if (!j || typeof j.p !== 'number') { setTimeout(dFlush, 8000); break; }                                              // सर्वर व्यस्त
        dqSet(dqGet().filter((x) => x.id !== e.id)); moved = true;
        const u = USER(); if (u && dApply(u, j)) SAVE(u);
        if (j.ok === false && Date.now() - dNote > 5000) { dNote = Date.now(); TOAST(j.why === 'fast' ? 'बहुत तेज़ी से 💎 आ रहे हैं। सर्वर ने कुछ नहीं माने।' : j.why === 'limit' ? 'आज की 💎 की सीमा पूरी हो गई।' : 'सर्वर ने कुछ 💎 नहीं माने। असली गिनती दिख रही है।'); }
      }
    } finally { dBusy = false; }
    if (moved) dRefresh();
  }
  async function dSpend(id) {                                // 💎 खर्च: सर्वर की हाँ के बाद ही true
    const t = DT[id], f = fuid();
    if (!t || !f) { TOAST('पहले लॉगिन करें।'); return false; }
    await dFlush();
    if (!dSid[t]) dSid[t] = did();
    let j; try { j = await dCall({ op: 'spend', t, id: dSid[t] }); } catch (e) { TOAST('इंटरनेट या सर्वर की दिक्कत। थोड़ी देर बाद फिर कोशिश करो।'); return false; }
    if (!j || typeof j.p !== 'number') { TOAST('सर्वर व्यस्त है। थोड़ी देर बाद फिर कोशिश करो।'); return false; }
    dSid[t] = null;
    const u = USER(); if (u && dApply(u, j)) SAVE(u);
    if (!j.ok) { TOAST(j.why === 'low' ? 'सर्वर पर 💎 कम हैं।' : 'अभी नहीं हो पाया, फिर कोशिश करो।'); return false; }
    return true;
  }
  /* Play Game का 💎: पुराना gmCredit (app2.js) फ़ोन में सीधे जोड़ता था; अब कतार से सर्वर के पास जाता है */
  window.gmCredit = function (g) {
    const u = diaUser(), gm = u.games.find((x) => x.id === g.id);
    if (gm && !gm.credited) {
      gm.credited = true; u.dia = (Number(u.dia) || 0) + 1;
      try { u.diaLog.unshift({ id: uid('DM'), type: 'Game Reward', dia: 1, at: new Date().toISOString(), ref: g.id }); } catch (e) {}
      api.saveUser(u); dEnq('so'); g.credited = true; TOAST('+1 💎 मिला');
    }
    if (typeof gmPlay !== 'undefined' && gmPlay === g && typeof gmResult === 'function') gmResult();
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { setTimeout(dFlush, 1200); setTimeout(dSync, 2500); } });

  /* ---------- जोड़ना ---------- */
  document.addEventListener('click', (e) => {
    const s = e.target.closest && e.target.closest('[data-gf]');
    if (s && USER()) { e.preventDefault(); e.stopPropagation(); open(s.dataset.gf); return; }
    const so = e.target.closest && e.target.closest('[data-go="offers"]');
    if (so && USER()) { e.preventDefault(); e.stopPropagation(); open('so'); }
  }, true);
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(ensureHome, 150); };
  function start() { later(); const r = $('root') || document.body; new MutationObserver(later).observe(r, { childList: true, subtree: true }); setTimeout(resume, 1500); setTimeout(dFlush, 3000); setTimeout(dSync, 5000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.TTGift = { open, close, resume };
})();
