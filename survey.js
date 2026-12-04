/* Task Tandav: सर्वे (survey.js)
   8 सर्वे, कोई Coin नहीं। हर सर्वे एक यूज़र सिर्फ़ एक बार भर सकता है।
   जवाब Firestore की `surveyAnswers` में जमा होते हैं (दस्तावेज़ का नाम: uid_सर्वे-आईडी, सिर्फ़ बनाना संभव, बदलना नहीं)।
   यह फ़ाइल index.html में app2.js के बाद लोड होनी चाहिए। */
(function () {
  'use strict';
  const STAR = 'star', ONE = 'one', MULTI = 'multi', TEXT = 'text';
  const FEATS = ['नए गेम', 'ज़्यादा लेख', 'रोज़ के नए टास्क', 'दोस्तों से मुक़ाबला'];
  const GAMES = ['Arrow', 'Candy', 'Number', 'Bandar', 'Ludo'];
  const SURVEYS = [
    { id: 's1', ico: '📝', t: 'ऐप आपको कैसा लगा?', q: [
      { k: STAR, q: 'ऐप को आप कितने तारे देंगे?' },
      { k: ONE, q: 'सबसे अच्छा क्या लगा?', o: ['गेम', 'रोज़ का चेक-इन', 'लेख और रैंक', 'रिडीम'] },
      { k: ONE, q: 'सबसे कमज़ोर क्या लगा?', o: ['गेम', 'रोज़ का चेक-इन', 'लेख और रैंक', 'रिडीम'] },
      { k: ONE, q: 'क्या आप दोस्तों को ऐप बताएँगे?', o: ['हाँ', 'शायद', 'नहीं'] } ] },
    { id: 's2', ico: '🗳️', t: 'अगला नया फ़ीचर कौन-सा हो?', q: [
      { k: ONE, q: 'आपको सबसे पहले कौन-सा फ़ीचर चाहिए?', o: FEATS },
      { k: ONE, q: 'दूसरा पसंदीदा फ़ीचर कौन-सा है?', o: FEATS },
      { k: ONE, q: 'कौन-सा फ़ीचर आपको बिल्कुल नहीं चाहिए?', o: FEATS.concat(['कोई नहीं']) },
      { k: ONE, q: 'ऐप का रंग और डिज़ाइन कैसा चाहिए?', o: ['वैसा ही रहे', 'थोड़ा बदला हुआ', 'पूरा नया'] } ] },
    { id: 's3', ico: '🎮', t: 'गेम के बारे में आपकी राय', q: [
      { k: ONE, q: 'आपको कौन-सा गेम सबसे ज़्यादा पसंद है?', o: GAMES },
      { k: ONE, q: 'कौन-सा गेम सबसे कम पसंद है?', o: GAMES },
      { k: ONE, q: 'गेम के लेवल कैसे लगते हैं?', o: ['आसान', 'ठीक', 'मुश्किल'] },
      { k: ONE, q: 'रोज़ कितनी देर गेम खेलते हैं?', o: ['10 मिनट तक', '10 से 30 मिनट', '30 मिनट से ज़्यादा'] },
      { k: ONE, q: 'कौन-सा नया गेम चाहिए?', o: ['पहेली', 'रेसिंग', 'शब्दों वाला', 'क्विज़'] } ] },
    { id: 's4', ico: '📖', t: 'आप कौन-से लेख पढ़ना चाहते हैं?', q: [
      { k: MULTI, q: 'किन विषयों के लेख चाहिए? (कई चुन सकते हैं)', o: ['विज्ञान', 'पढ़ाई के तरीके', 'तकनीक', 'अच्छी आदतें', 'प्रकृति'] },
      { k: ONE, q: 'लेख की लंबाई कैसी लगी?', o: ['छोटा', 'ठीक', 'लंबा'] },
      { k: ONE, q: 'लेख के सवाल कैसे लगे?', o: ['आसान', 'ठीक', 'कठिन'] },
      { k: ONE, q: 'रोज़ कितने लेख पढ़ना चाहेंगे?', o: ['1 से 2', '3 से 5', '5 से ज़्यादा'] } ] },
    { id: 's5', ico: '🎁', t: 'रिवॉर्ड और रिडीम', q: [
      { k: ONE, q: 'Coins मिलने की रफ़्तार कैसी लगी?', o: ['ठीक', 'धीमी', 'बहुत धीमी'] },
      { k: ONE, q: 'रिडीम में आपको क्या चाहिए?', o: ['मोबाइल रिचार्ज', 'गिफ़्ट कार्ड', 'UPI'] },
      { k: ONE, q: 'कितने Coins पर रिडीम ठीक रहेगा?', o: ['कम', 'मध्यम', 'ज़्यादा'] },
      { k: ONE, q: 'क्या रिडीम का तरीका आसान लगा?', o: ['हाँ', 'थोड़ा मुश्किल', 'बहुत मुश्किल'] } ] },
    { id: 's6', ico: '📺', t: 'विज्ञापन के बारे में राय', q: [
      { k: ONE, q: 'ऐप में विज्ञापन आपको कैसे लगते हैं?', o: ['बहुत ज़्यादा', 'ठीक-ठाक', 'कम हैं'] },
      { k: ONE, q: 'किस जगह विज्ञापन परेशान करते हैं?', o: ['लेख', 'गेम', 'होम', 'कहीं नहीं'] },
      { k: ONE, q: 'क्या इनाम वाले विज्ञापन देखना पसंद है?', o: ['हाँ', 'नहीं'] } ] },
    { id: 's7', ico: '👤', t: 'आपके बारे में (नाम-नंबर नहीं)', q: [
      { k: ONE, q: 'आपकी उम्र कितनी है?', o: ['18 से कम', '18 से 25', '26 से 35', '36 से ज़्यादा'] },
      { k: ONE, q: 'आप ऐप दिन में कितनी बार खोलते हैं?', o: ['1 बार', '2 से 3 बार', '4 से 6 बार', '7 या ज़्यादा बार'] },
      { k: ONE, q: 'ऐप खोलने का आपका समय क्या रहता है?', o: ['सुबह', 'दोपहर', 'शाम', 'रात'] } ] },
    { id: 's8', ico: '💬', t: 'एक बदलाव जो आप चाहेंगे', q: [
      { k: TEXT, q: 'अपने शब्दों में लिखें: ऐप में एक बदलाव क्या चाहिए?' } ] }
  ];
  const TEXT_MAX = 200, TEXT_MIN = 3;
  const $$ = (i) => document.getElementById(i);
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TOAST = (m) => { try { toast(m); } catch (e) {} };
  const USER = () => { try { return api.currentUser(); } catch (e) { return null; } };
  const db = () => (typeof clDb === 'function' ? clDb() : null);
  const fuid = () => { try { return firebase.auth().currentUser ? firebase.auth().currentUser.uid : null; } catch (e) { return null; } };

  const CSS = `
.svpage{position:fixed;inset:0;z-index:1200;background:var(--bg,#F1F3FF);overflow:auto;padding:14px 16px 40px;color:var(--text,#1F2440)}
.svpage .svtop{display:flex;align-items:center;gap:10px;margin-bottom:12px}.svpage .svtop b{font-size:20px}
.svcard{background:var(--card,#fff);border-radius:22px;padding:14px 16px;margin-bottom:12px;box-shadow:var(--shadow,0 8px 22px rgba(80,70,200,.1))}
.svcard .svh{display:flex;align-items:center;gap:10px;justify-content:space-between}
.svcard small{color:var(--muted,#6B7090);font-size:12px;display:block}.svcard b{font-size:16px}
.svbar{height:8px;border-radius:8px;background:#E6E9F5;margin:10px 0 16px;overflow:hidden}.svbar i{display:block;height:100%;background:linear-gradient(90deg,#6C4DF5,#2F9BFF)}
.svq{font-size:19px;font-weight:700;margin:6px 0 14px;line-height:1.4}
.svopt{display:block;width:100%;text-align:left;border:2px solid #E6E9F5;border-radius:14px;padding:12px 14px;margin-top:10px;font:inherit;font-size:15px;background:var(--card,#fff);color:inherit}
.svopt.on{border-color:#6C4DF5;background:#F1EDFF;font-weight:700}
.svstars{display:flex;gap:8px;justify-content:center;font-size:42px;margin:18px 0}.svstars button{border:0;background:none;font-size:42px;color:#D5D8EA;padding:0 2px}.svstars button.on{color:#F5A623}
.svtx{width:100%;min-height:110px;border:2px solid #E6E9F5;border-radius:14px;padding:12px;font:inherit;font-size:15px;box-sizing:border-box;background:var(--card,#fff);color:inherit}
.svmsg{color:#E5484D;font-size:13px;margin-top:10px;min-height:16px}
.svdone{text-align:center;margin-top:90px}.svdone .b{font-size:80px}.svdone h2{margin:8px 0}.svdone p{color:var(--muted,#6B7090);line-height:1.6}`;
  function css() { if ($$('svcss')) return; const s = document.createElement('style'); s.id = 'svcss'; s.textContent = CSS; document.head.appendChild(s); }

  let doneMap = {};        // { s1: true, ... }
  let cur = null;          // { s, i, a: [] }

  async function loadDone() {
    const map = {}; const u = USER();
    if (u && u.svDone && typeof u.svDone === 'object') Object.keys(u.svDone).forEach((k) => { map[k] = true; });
    try {
      const d = db(), id = fuid();
      if (d && id) { const q = await d.collection('surveyAnswers').where('uid', '==', id).get(); q.forEach((x) => { const s = x.data() && x.data().sid; if (s) map[s] = true; }); }
    } catch (e) { console.warn('survey load', e); }
    doneMap = map;
  }
  function page() { let w = $$('svPage'); if (!w) { w = document.createElement('div'); w.className = 'svpage'; w.id = 'svPage'; document.body.appendChild(w); } return w; }
  function close() { const w = $$('svPage'); if (w) w.remove(); cur = null; }

  async function openList() {
    css(); const u = USER(); if (!u) return;
    const w = page();
    w.innerHTML = '<div class="svtop"><button class="ic" id="svBack">←</button><b>सर्वे</b></div><div class="svcard">लोड हो रहा है…</div>';
    $$('svBack').onclick = close;
    await loadDone();
    if (!$$('svPage')) return;
    w.innerHTML = '<div class="svtop"><button class="ic" id="svBack">←</button><b>सर्वे</b></div>' +
      '<div class="svcard"><small>आपकी राय से ऐप बेहतर बनता है। इन सर्वे के बदले Coins नहीं मिलते। हर सर्वे एक बार भरा जा सकता है।</small></div>' +
      SURVEYS.map((s, i) => `<div class="svcard"><div class="svh"><div><b>${s.ico} ${E(s.t)}</b><small>${s.q.length} सवाल · 1 मिनट</small></div>` +
        (doneMap[s.id] ? '<span style="color:#1FA37A;font-weight:700;font-size:13px">✓ भर दिया</span>' : `<button class="pill" data-sv="${i}">शुरू करें</button>`) + '</div></div>').join('');
    $$('svBack').onclick = close;
    w.querySelectorAll('[data-sv]').forEach((b) => { b.onclick = () => start(Number(b.dataset.sv)); });
  }
  function start(i) { cur = { s: SURVEYS[i], i: 0, a: [] }; renderQ(); }

  function renderQ() {
    const { s, i } = cur, q = s.q[i], w = page(), last = i === s.q.length - 1;
    let body = '';
    const a = cur.a[i];
    if (q.k === STAR) body = '<div class="svstars">' + [1, 2, 3, 4, 5].map((n) => `<button data-st="${n}" class="${a >= n ? 'on' : ''}">★</button>`).join('') + '</div>';
    else if (q.k === TEXT) body = `<textarea class="svtx" id="svTx" maxlength="${TEXT_MAX}" placeholder="यहाँ लिखें… (अधिकतम ${TEXT_MAX} अक्षर)">${E(a || '')}</textarea>`;
    else body = q.o.map((o, k) => { const on = q.k === MULTI ? (a || []).includes(o) : a === o; return `<button class="svopt ${on ? 'on' : ''}" data-op="${k}">${on ? '✔ ' : ''}${E(o)}</button>`; }).join('');
    w.innerHTML = `<div class="svtop"><button class="ic" id="svBack">←</button><b>${E(s.t)}</b></div>
      <small style="color:var(--muted,#6B7090)">सवाल ${i + 1} / ${s.q.length}</small><div class="svbar"><i style="width:${Math.round((i + 1) / s.q.length * 100)}%"></i></div>
      <div class="svq">${E(q.q)}</div>${body}<div class="svmsg" id="svMsg"></div>
      <button class="btn primary" id="svNext" style="margin-top:10px">${last ? 'जमा करें' : 'अगला →'}</button>`;
    $$('svBack').onclick = () => { if (i > 0) { saveText(); cur.i--; renderQ(); } else openList(); };
    w.querySelectorAll('[data-st]').forEach((b) => { b.onclick = () => { cur.a[i] = Number(b.dataset.st); renderQ(); }; });
    w.querySelectorAll('[data-op]').forEach((b) => {
      b.onclick = () => {
        const o = q.o[Number(b.dataset.op)];
        if (q.k === MULTI) { const arr = cur.a[i] || []; cur.a[i] = arr.includes(o) ? arr.filter((x) => x !== o) : arr.concat(o); } else cur.a[i] = o;
        renderQ();
      };
    });
    $$('svNext').onclick = next;
  }
  function saveText() { const t = $$('svTx'); if (t) cur.a[cur.i] = t.value; }
  function valid() {
    saveText(); const q = cur.s.q[cur.i], a = cur.a[cur.i];
    if (q.k === STAR) return a >= 1 ? '' : 'तारे चुनें।';
    if (q.k === MULTI) return a && a.length ? '' : 'कम से कम एक विकल्प चुनें।';
    if (q.k === TEXT) return (a || '').trim().length >= TEXT_MIN ? '' : 'कम से कम ' + TEXT_MIN + ' अक्षर लिखें।';
    return a ? '' : 'एक विकल्प चुनें।';
  }
  async function next() {
    const m = valid(); if (m) { $$('svMsg').textContent = m; return; }
    if (cur.i < cur.s.q.length - 1) { cur.i++; renderQ(); return; }
    await submit();
  }
  async function submit() {
    const btn = $$('svNext'); btn.disabled = true; btn.textContent = 'जमा हो रहा है…';
    const s = cur.s;
    try {
      const d = db(), id = fuid();
      if (!d || !id) throw new Error('offline');
      const ans = s.q.map((q, i) => (q.k === TEXT ? String(cur.a[i] || '').trim().slice(0, TEXT_MAX) : cur.a[i]));
      await d.collection('surveyAnswers').doc(id + '_' + s.id).set({ uid: id, sid: s.id, a: JSON.stringify(ans), at: new Date().toISOString() });
      const u = USER(); if (u) { u.svDone = (u.svDone && typeof u.svDone === 'object') ? u.svDone : {}; u.svDone[s.id] = Date.now(); try { api.saveUser(u); } catch (e) {} }
      doneMap[s.id] = true;
      page().innerHTML = '<div class="svdone"><div class="b">🙏</div><h2>धन्यवाद!</h2><p>आपकी राय हमें मिल गई।<br>इसी से अगला अपडेट तय होगा।</p><button class="btn primary" id="svList" style="margin-top:20px">सर्वे सूची पर जाएँ</button></div>';
      $$('svList').onclick = openList;
    } catch (e) {
      console.warn('survey submit', e);
      btn.disabled = false; btn.textContent = 'जमा करें';
      $$('svMsg').textContent = 'अभी जमा नहीं हो सका। इंटरनेट और लॉगिन जाँचकर फिर कोशिश करें।';
    }
  }

  // होम पर Survey टाइल: पुराना "अभी उपलब्ध नहीं" वाला क्लिक रोककर सर्वे खोलना
  document.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('[data-soon="Survey Tasks"]') : null;
    if (!b || !USER()) return;
    e.preventDefault(); e.stopPropagation(); openList();
  }, true);
  window.TTSurvey = { open: openList, SURVEYS };
})();
