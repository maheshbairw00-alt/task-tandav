/* Task Tandav: रैंक सिस्टम (rank.js)
   शिष्य → योद्धा → वीर → महावीर → सेनापति → तांडवी → तांडव सम्राट (कुल 29 पड़ाव)।
   रैंक से कोई Coin नहीं मिलता, सिर्फ़ बैज और कार्ड की चमक बदलती है। गिनती यूज़र के अपने डेटा (u.rk) में सेव होती है।
   यह फ़ाइल index.html में app2.js के बाद लोड होनी चाहिए। */
(function () {
  'use strict';
  const RANKS = [
    { n: 'शिष्य', s: 'सफ़र की शुरुआत', c1: '#E3A46B', c2: '#B96A2E', ring: '#9c5522', t: 3, g: 'star', glow: '#E3A46B' },
    { n: 'योद्धा', s: 'मैदान में उतरे', c1: '#E4E9F2', c2: '#9AA6C2', ring: '#7f8aa6', t: 4, g: 'star', glow: '#C9D2EA' },
    { n: 'वीर', s: 'डटे रहने वाले', c1: '#FFD66B', c2: '#E09B14', ring: '#b97a0a', t: 4, g: 'star', glow: '#FFC83D' },
    { n: 'महावीर', s: 'अब नाम बनने लगा', c1: '#8DEBD0', c2: '#1FA37A', ring: '#168764', t: 4, g: 'star', glow: '#2FD3A0' },
    { n: 'सेनापति', s: 'टीम के सरदार', c1: '#9CC8FF', c2: '#1E6BE0', ring: '#1456b5', t: 4, g: 'star', glow: '#4D9BFF' },
    { n: 'तांडवी', s: 'ऐप के असली खिलाड़ी', c1: '#D2A8FF', c2: '#7B4DFF', ring: '#5a2fd6', t: 5, g: 'bolt', glow: '#A06BFF' },
    { n: 'तांडव सम्राट', s: 'सबसे ऊँचा रैंक', c1: '#FFC36B', c2: '#E5484D', ring: '#b92a2e', t: 5, g: 'crown', glow: '#FF8A3D' }
  ];
  /* हर पड़ाव की शर्तें: लेख, चेक-इन, सही कैप्चा, गेम के लेवल। पहले 11 पड़ाव में कुल चेक-इन दिन, बाक़ी में लगातार दिन। */
  const READ = [40, 60, 80, 110, 140, 175, 210, 250, 300, 350, 400, 460, 530, 600, 680, 760, 850, 940, 1040, 1150, 1260, 1380, 1500, 1630, 1780, 1940, 2100, 2280, 2500];
  const CK = [3, 7, 15, 20, 28, 36, 45, 60, 80, 100, 120, 7, 12, 16, 21, 30, 40, 50, 60, 90, 105, 120, 135, 150, 200, 240, 280, 320, 365];
  /* कैप्चा = चेक-इन के दिन × 10 (रोज़ के अधिकतम 10 कैप्चा)। */
  /* गेम: ऊपर के तीन गेम (Arrow, Candy, Number) में हर एक में कम से कम g3 लेवल (3 दिन पर 5, यानी दिन × 5/3, अधिकतम 200)।
     11वें पड़ाव (महावीर 1) के बाद तीनों गेम 200-200 हो चुके होते हैं, तब Bandar और Ludo में हर एक में g2 लेवल माँगे जाते हैं। */
  const G3 = ['arrow', 'candy', 'guess'], G2 = ['jump', 'ludo'];
  const GN = { arrow: 'Arrow', candy: 'Candy', guess: 'Number', jump: 'Bandar', ludo: 'Ludo' };
  const TIERS = []; RANKS.forEach((r, ri) => { for (let k = 1; k <= r.t; k++) { const i = TIERS.length;
    const g3 = i < 11 ? Math.min(200, Math.ceil(CK[i] * 5 / 3)) : 200;
    const g2 = i < 11 ? 0 : Math.min(200, Math.round((10 + (i - 11) * (190 / 17)) / 5) * 5);
    const cap = i < 11 ? CK[i] * 10 : Math.max(TIERS[i - 1].cap + 100, CK[i] * 10);
    TIERS.push({ r: ri, k, name: r.n + ' ' + k, read: READ[i], ck: CK[i], streak: i >= 11, cap, g3, g2 }); } });
  const N = TIERS.length;   // 29

  const $$ = (i) => document.getElementById(i);
  const E = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => Number(n).toLocaleString('en-IN');
  const USER = () => { try { return api.currentUser(); } catch (e) { return null; } };
  const SAVE = (u) => { try { api.saveUser(u); } catch (e) {} };

  /* ---------- यूज़र की गिनती ---------- */
  function ensure(u) {
    if (u.rk && u.rk.v === 1) return u.rk;
    const led = u.ledger || [];
    const ck = Math.max(led.filter(x => x && x.type === 'Daily Check-in').length, u.streak | 0);
    const cap = (u.captchaHistory || []).filter(x => x && x.ok).length;
    u.rk = { v: 1, ck, best: u.streak | 0, cap, read: {}, lastCk: u.lastCheckin ? 'ck' + u.lastCheckin : '' };
    return u.rk;
  }
  function perGame(u) { const o = { arrow: 0, candy: 0, guess: 0, jump: 0, ludo: 0 }; Object.keys(u.mastiLv || {}).forEach(k => { const g = String(k).split(':')[0]; if (g in o) o[g]++; }); return o; }
  function counts(u) {
    const rk = ensure(u);
    const old = (u.tasks || []).filter(t => /^rd_/.test(t.tid || '') && t.status === 'Reward Credited').length;
    return { read: Object.keys(rk.read || {}).length + old, ck: rk.ck | 0, best: Math.max(rk.best | 0, u.streak | 0), cap: rk.cap | 0, game: Object.keys(u.mastiLv || {}).length, pg: perGame(u) };
  }
  function tierDone(t, c) { return c.read >= t.read && (t.streak ? c.best >= t.ck : c.ck >= t.ck) && c.cap >= t.cap && G3.every(g => c.pg[g] >= t.g3) && (!t.g2 || G2.every(g => c.pg[g] >= t.g2)); }
  function state(u) {
    const c = counts(u); let p = 0; while (p < N && tierDone(TIERS[p], c)) p++;
    let prog = 1, tasks = [];
    if (p < N) {
      const t = TIERS[p];
      tasks = [
        { l: 'लेख पढ़ें', cur: c.read, req: t.read },
        { l: t.streak ? 'लगातार चेक-इन (दिन)' : 'कुल चेक-इन (दिन)', cur: t.streak ? c.best : c.ck, req: t.ck },
        { l: 'सही कैप्चा', cur: c.cap, req: t.cap },
        { l: 'Arrow, Candy, Number: हर गेम में ' + t.g3 + ' लेवल', cur: G3.reduce((a, g) => a + Math.min(c.pg[g], t.g3), 0), req: 3 * t.g3 }
      ];
      if (t.g2) tasks.push({ l: 'Bandar, Ludo: हर गेम में ' + t.g2 + ' लेवल', cur: G2.reduce((a, g) => a + Math.min(c.pg[g], t.g2), 0), req: 2 * t.g2 });
      prog = tasks.reduce((a, x) => a + Math.min(1, x.cur / x.req), 0) / tasks.length;
    }
    return { p, c, tasks, prog };   // p = पूरे हुए पड़ाव; p=0 यानी अभी "नया सदस्य"
  }
  const curTier = (p) => (p > 0 ? TIERS[p - 1] : null);
  const rankName = (p) => (p > 0 ? TIERS[p - 1].name : 'नया सदस्य');

  /* ---------- बैज की तस्वीर ---------- */
  const GL = { star: '<path d="M50 42l5.5 11.2 12.3 1.8-8.9 8.7 2.1 12.2L50 70l-11 5.9 2.1-12.2-8.9-8.7 12.3-1.8z" fill="#fff" fill-opacity=".92"/>', bolt: '<path d="M54 40L40 62h9l-3 16 15-24h-9z" fill="#fff"/>', crown: '<path d="M34 72l-3-24 12 10 7-14 7 14 12-10-3 24z" fill="#fff"/>' };
  let MID = 0;
  function medal(p, size) {
    const id = 'rkm' + (++MID); const t = curTier(p);
    const r = t ? RANKS[t.r] : { c1: '#DDE1EE', c2: '#A9B0C8', ring: '#8E96B3', g: '' };
    const pip = t ? `<circle cx="78" cy="84" r="13" fill="#fff" stroke="${r.ring}" stroke-width="3"/><text x="78" y="90" font-size="17" font-weight="700" text-anchor="middle" fill="${r.ring}">${t.k}</text>` : '';
    return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r.c1}"/><stop offset="1" stop-color="${r.c2}"/></linearGradient></defs><path d="M30 4h14l8 30H34z" fill="#6C4DF5"/><path d="M56 4h14L58 34H48z" fill="#2F9BFF"/><circle cx="50" cy="60" r="34" fill="url(#${id})" stroke="${r.ring}" stroke-width="4"/><circle cx="50" cy="60" r="25" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>${t ? GL[r.g] : '<text x="50" y="71" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">?</text>'}${pip}</svg>`;
  }
  function majorMedal(ri, size) { const r = RANKS[ri]; const id = 'rkM' + (++MID); return `<svg width="${size}" height="${size}" viewBox="0 0 100 100"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${r.c1}"/><stop offset="1" stop-color="${r.c2}"/></linearGradient></defs><path d="M30 4h14l8 30H34z" fill="#6C4DF5"/><path d="M56 4h14L58 34H48z" fill="#2F9BFF"/><circle cx="50" cy="60" r="34" fill="url(#${id})" stroke="${r.ring}" stroke-width="4"/><circle cx="50" cy="60" r="25" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>${GL[r.g]}</svg>`; }

  /* ---------- चमक (कार्ड और अवतार) ---------- */
  const CSS = `
.rkcard{margin-top:14px}.rkrow{display:flex;align-items:center;gap:12px}.rkinfo{flex:1;min-width:0}.rkinfo small{display:block;color:var(--muted);font-size:12px}.rkinfo b{font-size:19px}
.rkinfo .bar{margin:6px 0 4px}
.rkg{--k:1;--c:#fff;animation:rkpulse 2.6s ease-in-out infinite}
@keyframes rkpulse{0%,100%{box-shadow:0 0 calc(var(--k)*5px) calc(var(--k)*1px) var(--c)}50%{box-shadow:0 0 calc(var(--k)*12px) calc(var(--k)*3px) var(--c)}}
.rkg.rb{animation:rkrb 4s linear infinite}
@keyframes rkrb{0%{box-shadow:0 0 calc(var(--k)*10px) calc(var(--k)*3px) #FFD66B}25%{box-shadow:0 0 calc(var(--k)*12px) calc(var(--k)*3px) #FF6D6D}50%{box-shadow:0 0 calc(var(--k)*10px) calc(var(--k)*3px) #9CC8FF}75%{box-shadow:0 0 calc(var(--k)*12px) calc(var(--k)*3px) #B58CFF}100%{box-shadow:0 0 calc(var(--k)*10px) calc(var(--k)*3px) #FFD66B}}
.rkpage{position:fixed;inset:0;z-index:1200;background:var(--bg,#F1F3FF);overflow:auto;padding:14px 16px 40px;color:var(--text,#1F2440)}
.rkpage .rktop{display:flex;align-items:center;gap:10px;margin-bottom:12px}.rkpage .rktop b{font-size:20px}
.rkhero{text-align:center;background:var(--card,#fff);border-radius:24px;padding:18px 14px;box-shadow:var(--shadow,0 8px 22px rgba(80,70,200,.1))}
.rkhero h2{font-size:26px;margin:4px 0 0}.rkhero small{color:var(--muted,#6B7090)}
.rktask{margin-top:12px;text-align:left}.rktask .l{display:flex;justify-content:space-between;font-size:14px;margin-bottom:4px}.rktask .l span:last-child{color:var(--muted,#6B7090)}
.rkbar{height:10px;border-radius:8px;background:#E6E9F5;overflow:hidden}.rkbar i{display:block;height:100%;border-radius:8px;background:linear-gradient(90deg,#6C4DF5,#2F9BFF)}.rkbar.ok i{background:linear-gradient(90deg,#1FA37A,#3DDBB0)}
.rklad{margin-top:14px;background:var(--card,#fff);border-radius:22px;padding:14px;box-shadow:var(--shadow,0 8px 22px rgba(80,70,200,.1))}
.rklad .h{display:flex;align-items:center;gap:10px}.rklad .h b{font-size:18px}.rklad .h small{display:block;color:var(--muted,#6B7090)}
.rkch{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.rkch button{border:0;border-radius:12px;padding:7px 12px;font:inherit;font-size:13px;font-weight:700;background:#F4F2FF;color:#6C4DF5}
.rkch button.d{background:#DCF7EE;color:#1FA37A}.rkch button.c{background:#6C4DF5;color:#fff}.rkch button.x{opacity:.55}
.rkpop{position:fixed;inset:0;z-index:1300;background:rgba(18,10,51,.8);display:flex;align-items:center;justify-content:center}
.rkpop .b{width:300px;max-width:88vw;background:#fff;border-radius:28px;padding:24px 18px;text-align:center;color:#1F2440;animation:rkin .4s ease}
@keyframes rkin{from{transform:scale(.7);opacity:0}to{transform:none;opacity:1}}
.rkpop h2{font-size:26px;margin:8px 0 2px}.rkpop p{color:#6B7090;font-size:15px}
.rkart{padding:14px;background:var(--card,#fff);border-radius:18px;margin-top:10px;box-shadow:var(--shadow,0 8px 22px rgba(80,70,200,.1))}
.rkart p{line-height:1.6;margin:8px 0}.rkq{margin-top:12px}.rkq label{display:block;padding:9px 12px;border:2px solid #E6E9F5;border-radius:12px;margin-top:6px}.rkq input{margin-right:8px}
.rkmsg{color:#E5484D;font-size:14px;margin-top:8px;min-height:18px}`;
  function css() { if ($$('rkcss')) return; const s = document.createElement('style'); s.id = 'rkcss'; s.textContent = CSS; document.head.appendChild(s); }
  function glow(el, p) {
    if (!el) return; const t = curTier(p); el.classList.remove('rkg', 'rb');
    if (!t || t.r === 0) return;
    el.classList.add('rkg'); el.style.setProperty('--k', String(0.8 + t.k * 0.45)); el.style.setProperty('--c', RANKS[t.r].glow);
    if (t.r >= 5) el.classList.add('rb');
  }

  /* ---------- होम और प्रोफ़ाइल में रैंक ---------- */
  function homeCard() {
    const u = USER(); if (!u) return; css(); ensure(u);
    const st = state(u), w = document.querySelector('.wallet'); if (!w) return;
    if (!$$('rkHome')) {
      const d = document.createElement('div'); d.className = 'card rkcard'; d.id = 'rkHome';
      const nx = st.p < N ? TIERS[st.p].name : '';
      d.innerHTML = `<div class="rkrow">${medal(st.p, 56)}<div class="rkinfo"><small>आपका रैंक</small><b>${E(rankName(st.p))}</b><div class="bar"><i style="width:${Math.round(st.prog * 100)}%"></i></div><small>${st.p < N ? 'अगला: ' + E(nx) + ' · ' + Math.round(st.prog * 100) + '%' : 'सबसे ऊँचा रैंक पा लिया 🎉'}</small></div><button class="pill" id="rkOpen">देखें</button></div>`;
      w.insertAdjacentElement('afterend', d); $$('rkOpen').onclick = openPage;
    }
    glow(w, st.p); check(u, true);
  }
  function profileCard() {
    const u = USER(); if (!u) return; css(); ensure(u); const st = state(u);
    const av = document.querySelector('.pavatar'); glow(av, st.p);
    const menu = document.querySelector('.menu');
    if (menu && !$$('rkPrf')) { const b = document.createElement('button'); b.className = 'mrow'; b.id = 'rkPrf'; b.innerHTML = '<span class="mi">🏅</span>मेरा रैंक: ' + E(rankName(st.p)) + '<span class="ar">›</span>'; menu.insertAdjacentElement('afterbegin', b); b.onclick = openPage; }
    check(u, true);
  }
  function wrap(name, fn) { const o = window[name]; if (typeof o !== 'function') return; window[name] = function () { const r = o.apply(this, arguments); try { fn(); } catch (e) { console.warn('rank', e); } return r; }; }

  /* ---------- रैंक बढ़ने का पॉप-अप ---------- */
  function check(u, popup) {
    const rk = ensure(u), p = state(u).p;
    if (rk.shown === undefined) { rk.shown = p; SAVE(u); return; }
    if (p > rk.shown) { rk.shown = p; SAVE(u); if (popup) showPop(p); }
  }
  function showPop(p) {
    if ($$('rkPop')) return; css(); const t = curTier(p); const major = t.k === 1;
    const d = document.createElement('div'); d.className = 'rkpop'; d.id = 'rkPop';
    d.innerHTML = `<div class="b">${medal(p, 120)}<h2>बधाई हो!</h2><p>${major ? 'नया रैंक मिला' : 'नया पड़ाव मिला'}</p><div style="margin:10px 0 4px;font-size:22px;font-weight:700;color:#6C4DF5">${E(t.name)}</div><p style="font-size:13px">आपके कार्ड की चमक बदल गई है</p><button class="btn primary" id="rkPopOk" style="margin-top:16px">शानदार</button></div>`;
    document.body.appendChild(d); $$('rkPopOk').onclick = () => { d.remove(); const h = location.hash.replace('#', ''); if (h === '' || h === 'home' || h === 'profile') { try { route(); } catch (e) {} } };
  }

  /* ---------- रैंक पेज ---------- */
  function openPage() {
    const u = USER(); if (!u) return; css(); ensure(u);
    const old = $$('rkPage'); if (old) old.remove();
    const st = state(u), c = st.c;
    const w = document.createElement('div'); w.className = 'rkpage'; w.id = 'rkPage';
    const tasks = st.tasks.map(x => { const f = Math.min(1, x.cur / x.req); return `<div class="rktask"><div class="l"><span>${E(x.l)}</span><span>${num(Math.min(x.cur, x.req))} / ${num(x.req)}</span></div><div class="rkbar ${f >= 1 ? 'ok' : ''}"><i style="width:${Math.round(f * 100)}%"></i></div></div>`; }).join('');
    const lad = RANKS.map((r, ri) => { let base = 0; for (let k = 0; k < ri; k++) base += RANKS[k].t; let chips = '';
      for (let k = 1; k <= r.t; k++) { const idx = base + k - 1; const cls = idx < st.p ? 'd' : idx === st.p ? 'c' : 'x'; chips += `<button class="${cls}" data-t="${idx}">${idx < st.p ? '✓ ' : idx === st.p ? '● ' : '🔒 '}${E(TIERS[idx].name)}</button>`; }
      return `<div class="rklad"><div class="h">${majorMedal(ri, 46)}<div><b>${E(r.n)}</b><small>${E(r.s)} · ${r.t} पड़ाव</small></div></div><div class="rkch">${chips}</div></div>`; }).join('');
    w.innerHTML = `<div class="rktop"><button class="ic" id="rkBack">←</button><b>मेरा रैंक</b></div>
    <div class="rkhero" id="rkHero">${medal(st.p, 110)}<h2>${E(rankName(st.p))}</h2><small>${st.p < N ? 'अगला पड़ाव: ' + E(TIERS[st.p].name) : 'आप सबसे ऊँचे रैंक पर हैं 🎉'}</small>
      ${st.p < N ? `<div style="margin-top:12px;text-align:left"><b style="font-size:15px">${E(TIERS[st.p].name)} के लिए ये ${st.tasks.length} काम पूरे करें</b>${tasks}</div>` : ''}
      <button class="btn primary" id="rkRead" style="margin-top:16px">📖 लेख पढ़ें</button>
      <div class="hint" style="margin-top:10px">रैंक से Coins नहीं मिलते। रैंक बढ़ने पर आपके कार्ड की चमक और बैज बदलते हैं।</div></div>
    ${lad}`;
    document.body.appendChild(w); glow($$('rkHero'), st.p);
    $$('rkBack').onclick = () => w.remove(); $$('rkRead').onclick = openArticles;
    w.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = TIERS[b.dataset.t | 0]; toast(t.name + ': ' + num(t.read) + ' लेख · ' + num(t.ck) + (t.streak ? ' दिन लगातार चेक-इन · ' : ' दिन कुल चेक-इन · ') + num(t.cap) + ' कैप्चा · तीन गेम में ' + t.g3 + '-' + t.g3 + ' लेवल' + (t.g2 ? ' · Bandar, Ludo में ' + t.g2 + '-' + t.g2 : '')); });
  }

  /* ---------- पेज बदलने पर एक विज्ञापन ----------
     लेखों के हर पेज बदलने पर सिर्फ़ एक Interstitial चलता है। दो विज्ञापनों के बीच कम से कम 20 सेकंड का अंतर रहता है।
     Admin में 'gads' बंद हो, या ऐप Android का न हो, तो कुछ नहीं चलता (वेबसाइट पर कभी नहीं)। */
  let adLast = 0, adBusy = false;
  async function pageAd() {
    if (adBusy) return;
    try {
      if (typeof feat === 'function' && !feat('gads')) return;
      const A = window.TTAds; if (!A || typeof A.available !== 'function' || !A.available()) return;
      if (Date.now() - adLast < (window.RANK_AD_GAP || 20000)) return;
      adBusy = true; adLast = Date.now();
      await A.showInterstitial();
    } catch (e) { console.warn('rank ad', e); }
    finally { adBusy = false; adLast = Date.now(); }
  }
  /* ---------- रैंक के लेख (बिना Coin), किस्तों में ----------
     लेख 20-20 की किस्तों में हैं (rank_articles_1.js, rank_articles_2.js ...)। यूज़र को वही किस्त दिखती है जो खुली है:
     पहली किस्त हमेशा खुली, अगली तभी जब पिछली के सारे लेख पूरे हों। बंद किस्त की फ़ाइल डाउनलोड भी नहीं होती। */
  window.RANK_BATCHES = window.RANK_BATCHES || {}; const MISSING = {};
  const ARTS = () => Object.keys(window.RANK_BATCHES).reduce((a, k) => a.concat(window.RANK_BATCHES[k] || []), []);
  function loadBatch(n) {
    return new Promise((res) => {
      if (window.RANK_BATCHES[n]) return res(true); if (MISSING[n]) return res(false);
      const s = document.createElement('script'); s.src = 'rank_articles_' + n + '.js?v=' + (window.RANK_VER || '1');
      s.onload = () => res(!!window.RANK_BATCHES[n]); s.onerror = () => { MISSING[n] = 1; res(false); };
      document.head.appendChild(s);
    });
  }
  async function openArticles() {
    const u = USER(); if (!u) return; ensure(u); css();
    const old = $$('rkPage'); if (old) old.remove();
    const w = document.createElement('div'); w.className = 'rkpage'; w.id = 'rkPage';
    w.innerHTML = '<div class="rktop"><button class="ic" id="rkBack">←</button><b>रैंक के लेख</b></div><div class="rkart">लोड हो रहा है…</div>';
    document.body.appendChild(w); $$('rkBack').onclick = openPage;
    await pageAd();
    const rd = u.rk.read || {}; let html = '<div class="hint">इन लेखों से Coins नहीं मिलते, पर रैंक की गिनती बढ़ती है। हर किस्त के सारे लेख पूरे करने पर अगली किस्त खुलती है।</div>', note = '';
    for (let n = 1; n < 500; n++) {
      const ok = await loadBatch(n);
      if (!$$('rkPage') || $$('rkPage') !== w) return;
      if (!ok) { note = 'अगली किस्त जल्द आएगी। थोड़ा इंतज़ार करें।'; break; }
      const list = window.RANK_BATCHES[n], done = list.filter(a => rd[a.id]).length;
      html += `<div class="rklad" style="padding:12px 14px"><div class="h"><div><b>किस्त ${n}</b><small>${done} / ${list.length} लेख पूरे</small></div></div></div>` +
        list.slice().sort((a, b) => (rd[a.id] ? 1 : 0) - (rd[b.id] ? 1 : 0)).map(a => `<div class="rkart"><div class="split"><div><b>${E(a.title)}</b><br><small>लेख + ${a.qs.length} सवाल</small></div><span class="bd ${rd[a.id] ? '' : 'pn'}">${rd[a.id] ? 'पूरा ✓' : 'नया'}</span></div><button class="btn ${rd[a.id] ? 'soft' : 'primary'}" style="margin-top:10px" data-a="${E(a.id)}">${rd[a.id] ? 'फिर पढ़ें' : 'पढ़ना शुरू करें'}</button></div>`).join('');
      if (done < list.length) { note = '🔒 किस्त ' + (n + 1) + ': किस्त ' + n + ' के सारे ' + list.length + ' लेख पूरे करने पर खुलेगी।'; break; }
    }
    if (note) html += `<div class="rkart" style="text-align:center;color:var(--muted,#6B7090)">${note}</div>`;
    w.innerHTML = '<div class="rktop"><button class="ic" id="rkBack">←</button><b>रैंक के लेख</b></div>' + html;
    $$('rkBack').onclick = openPage; w.querySelectorAll('[data-a]').forEach(b => b.onclick = () => readArt(b.dataset.a));
  }
  async function readArt(id) {
    const a = ARTS().find(x => x.id === id); if (!a) return; const sec = (typeof TASKCFG !== 'undefined' && TASKCFG.readSec) || 20;
    const w = $$('rkPage'); w.innerHTML = `<div class="rktop"><button class="ic" id="rkBack">←</button><b>${E(a.title)}</b></div><div class="rkart">${a.text.map(t => '<p>' + E(t) + '</p>').join('')}<div class="hint" id="rkInfo"></div></div><div class="rkart rkq" id="rkQ" hidden></div>`;
    $$('rkBack').onclick = openArticles; await pageAd(); if ($$('rkPage') !== w) return;
    let left = sec; const tick = () => {
      if (!$$('rkInfo')) return clearInterval(tm);
      if (left > 0) { $$('rkInfo').textContent = 'ध्यान से पढ़ें… ' + left + ' सेकंड बाकी'; left--; return; }
      clearInterval(tm); $$('rkInfo').textContent = 'तैयार! अब नीचे के सवाल हल करें।'; showQ(a);
    }; const tm = setInterval(tick, 1000); tick();
  }
  function showQ(a) {
    const q = $$('rkQ'); q.hidden = false;
    q.innerHTML = a.qs.map((x, i) => `<div class="rkq"><b>${i + 1}. ${E(x.q)}</b>${x.o.map((o, k) => `<label><input type="radio" name="rq${i}" value="${k}">${E(o)}</label>`).join('')}</div>`).join('') + '<div class="rkmsg" id="rkMsg"></div><button class="btn primary" id="rkSubmit" style="margin-top:8px">जमा करें</button>';
    $$('rkSubmit').onclick = () => {
      const ok = a.qs.every((x, i) => { const r = q.querySelector('input[name="rq' + i + '"]:checked'); return r && (r.value | 0) === x.a; });
      if (!ok) { $$('rkMsg').textContent = 'कुछ जवाब ग़लत हैं। लेख फिर से पढ़कर दोबारा कोशिश करें।'; setTimeout(() => readArt(a.id), 1500); return; }
      const u = USER(); if (!u) return; const rk = ensure(u); const first = !rk.read[a.id]; rk.read[a.id] = Date.now(); SAVE(u);
      toast(first ? '✓ लेख पूरा हुआ, गिनती बढ़ गई' : '✓ सही जवाब'); check(u, true); openArticles();
    };
  }

  /* ---------- कमाई की घटनाओं से गिनती बढ़ाना ---------- */
  function onEarn(kind, n, ref) {
    if (kind !== 'checkin' && kind !== 'captcha') return;
    setTimeout(() => {       // पुराने कोड का saveUser पूरा होने के बाद, ताकि गिनती खो न जाए
      const u = USER(); if (!u) return; const fresh = !u.rk; const rk = ensure(u);
      if (!fresh) { if (kind === 'checkin') { if (rk.lastCk !== ref) { rk.lastCk = ref; rk.ck++; } } else rk.cap++; }
      rk.best = Math.max(rk.best | 0, u.streak | 0); SAVE(u); check(u, true);
    }, 500);
  }
  if (typeof window.srvEarn === 'function') { const so = window.srvEarn; window.srvEarn = function (kind, n, ref) { try { onEarn(kind, n, ref); } catch (e) {} return so.apply(this, arguments); }; }
  wrap('viewHome', homeCard); wrap('viewProfile', profileCard);
  window.TTRank = { TIERS, RANKS, state, counts, openPage };
  try { if (USER()) setTimeout(() => { const u = USER(); if (u) { ensure(u); check(u, false); } }, 1500); } catch (e) {}
})();
