/* Task Tandav: Cloud Sync (Firestore) - चरण A.
   index.html में यह फ़ाइल auth.js के बाद और app2.js से पहले लोड होनी चाहिए।
   काम: Google लॉगिन वाले यूज़र का डेटा Firestore में सेव करना और नए फ़ोन पर लौटाना।
   ध्यान: Coins की जाँच अब भी ऐप में है (टेस्टिंग चरण), असली जाँच बाद में सर्वर पर आएगी। */
const CL_OK = typeof firebase !== 'undefined' && typeof firebase.firestore === 'function';
let CL_READY = false, CL_TIMER = null, CL_DIRTY = false, CL_BUSY = null, CL_WARNED = false;
const clKey = (uid) => 'g_' + uid;
const clDb = () => firebase.firestore();

function clWarn(e) {
  try { console.warn('cloud', e); } catch (x) {}
  if (CL_WARNED) return; CL_WARNED = true;
  const denied = e && e.code === 'permission-denied';
  toast(denied ? '☁️ क्लाउड ने यह बदलाव नहीं माना (फ़ोन की तारीख़/समय या सीमा जाँचें)। डेटा फ़ोन में सुरक्षित है।' : '☁️ क्लाउड से नहीं जुड़ पाया। डेटा फ़ोन में सुरक्षित है।');
}

/* क्लाउड में जाने वाला रूप: पूरा यूज़र एक टेक्स्ट में, ऊपर से नाम/ईमेल/Coins देखने के लिए अलग।
   Coins, कमाई और निकासी के आँकड़े यहाँ से कभी नहीं बदलते: इन्हें सिर्फ़ सर्वर और Admin बदलते हैं (Rules भी यही मानते हैं),
   इसलिए हम इन्हें क्लाउड वाले पुराने दस्तावेज़ से ज्यों का त्यों वापस भेजते हैं। */
function clPayload(u, old) {
  const o = old || {};
  const c = JSON.parse(JSON.stringify(u));
  let s = JSON.stringify(c);
  if (s.length > 850000) {
    ['ledger', 'diaLog'].forEach((k) => { if (Array.isArray(c[k])) c[k] = c[k].slice(0, 300); });
    s = JSON.stringify(c);
  }
  const p = { data: s, ts: u._ts || Date.now(), name: String(u.name || ''), email: String(u.email || ''),
    coins: Number(o.coins) || 0, earned: Number(o.earned) || 0, wdReq: Number(o.wdReq) || 0, wdBack: Number(o.wdBack) || 0, wdLock: Number(o.wdLock) || 0 };
  if (o.dDay !== undefined) p.dDay = o.dDay;
  if (o.dEarn !== undefined) p.dEarn = o.dEarn;
  if (typeof o.sv === 'string' && o.sv) p.sv = o.sv;
  return p;
}

/* सर्वर का असली Coins-हिसाब यूज़र पर लगाना (कतार में बची कमाई ऊपर से जुड़ती है) */
function clMoney(u, d) {
  const p = typeof srvPending === 'function' ? srvPending() : 0;
  u.coins = (Number(d.coins) || 0) + p; u.earned = (Number(d.earned) || 0) + p; u.wdReq = Number(d.wdReq) || 0; u.wdBack = Number(d.wdBack) || 0;
}
async function clPush(u) {
  if (window.CL_NOPUSH || !CL_OK || !CL_READY || !u || !u.uid || u.mobile !== clKey(u.uid)) return;
  try {
    const ref = clDb().collection('users').doc(u.uid);
    let old = null;
    try { const cs = await ref.get(); if (cs.exists) { old = cs.data(); if (old.data) { const cd = JSON.parse(old.data); if (cd.blocked && !u.blocked) { u.blocked = true; u.blockReason = cd.blockReason || ''; } } } } catch (e) {}
    await ref.set(clPayload(u, old)); CL_DIRTY = false;
  }
  catch (e) { CL_DIRTY = true; clWarn(e); clearTimeout(CL_TIMER); CL_TIMER = setTimeout(clSchedule, 20000); }
}

function clSchedule() {
  if (!CL_OK || window.CL_NOPUSH) return;
  CL_DIRTY = true; clearTimeout(CL_TIMER);
  CL_TIMER = setTimeout(() => { CL_BUSY = clPush(api.currentUser()); }, 1200);
}

/* हर saveUser के बाद क्लाउड में भेजना तय करना */
const clSaveOld = api.saveUser.bind(api);
api.saveUser = function (u) {
  if (u && typeof u === 'object') u._ts = Date.now();
  clSaveOld(u);
  if (u && u.uid && u.mobile === clKey(u.uid)) clSchedule();
};

/* Logout से पहले बचा हुआ डेटा भेज देना (auth.js इसे बुलाता है) */
window.CL_FLUSH = async function (u) {
  clearTimeout(CL_TIMER);
  if (CL_BUSY) { try { await CL_BUSY; } catch (e) {} }
  if (CL_DIRTY && u) await clPush(u);
};

/* लॉगिन के बाद: क्लाउड और फ़ोन का डेटा मिलाना */
async function clSync(fu) {
  if (!CL_OK || !fu) return;
  CL_READY = false;
  const key = clKey(fu.uid);
  try {
    const snap = await clDb().collection('users').doc(fu.uid).get();
    const all = api.users(), local = all[key] || null, lts = (local && local._ts) || 0;
    let changed = false;
    if (snap.exists) {
      const d = snap.data(), cts = d.ts || 0;
      if ((cts >= lts || (local && local._new)) && d.data) {
        const cu = JSON.parse(d.data); cu.mobile = key; cu.uid = fu.uid; cu._ts = cts; clMoney(cu, d);
        all[key] = cu; LS.set('users', all); changed = true; CL_READY = true;
      } else { CL_READY = true; if (local) { delete local._new; clMoney(local, d); } await clPush(local); }
    } else { CL_READY = true; if (local) { delete local._new; await clPush(local); } }
    const s = api.session();
    if (changed && s && s.mobile === key) route();
  } catch (e) { CL_READY = false; clWarn(e); }
}

if (CL_OK && firebase.apps.length) {
  try { firebase.auth().onAuthStateChanged((fu) => { if (fu) { window.CL_NOPUSH = false; clSync(fu); } else CL_READY = false; }); } catch (e) { console.warn(e); }
}

/* ऐप में वापस आने पर: Admin ने कुछ बदला हो (जैसे भुगतान हो गया) तो नया डेटा ले आना */
async function clRefresh() {
  try {
    const fu = firebase.auth().currentUser; if (!CL_OK || !fu || !CL_READY || CL_DIRTY || CL_BUSY && CL_TIMER) return;
    const snap = await clDb().collection('users').doc(fu.uid).get(); if (!snap.exists) return;
    const all = api.users(), key = clKey(fu.uid), local = all[key], d = snap.data();
    if (local && d.data && (d.ts || 0) > (local._ts || 0) && !CL_DIRTY) {
      const cu = JSON.parse(d.data); cu.mobile = key; cu.uid = fu.uid; cu._ts = d.ts; all[key] = cu; LS.set('users', all); route();
    }
  } catch (e) { console.warn('refresh', e); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') clRefresh(); });

/* ---- Admin के संदेश, Maintenance और ब्लॉक की जाँच (चरण 2-10) ---- */
function clOverlay(id, html) {
  let o = document.getElementById(id);
  if (!o) { o = document.createElement('div'); o.id = id; o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(18,20,31,.98);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:inherit;color:#eceefa'; document.body.appendChild(o); }
  o.innerHTML = html;
}
async function clNotice() {
  try {
    const fu = firebase.auth().currentUser; if (!CL_OK || !fu) return;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const cs = await clDb().collection('appSettings').doc('main').get();
    const old = document.getElementById('clMaint');
    if (cs.exists && cs.data().maintenance) { clOverlay('clMaint', '<div><div style="font-size:42px">🛠️</div><h2>अभी Maintenance चल रहा है</h2><p>' + esc(cs.data().msg) + '</p></div>'); return; }
    if (old) old.remove();
    const u = api.users()[clKey(fu.uid)];
    if (u && u.blocked) { clOverlay('clBlock', '<div><div style="font-size:42px">🚫</div><h2>आपका खाता ब्लॉक है</h2><p>' + esc(u.blockReason || '') + '</p><p style="font-size:13px">अपील करने के लिए अपना User ID <b>' + esc(u.id || '') + '</b> और नाम बताकर Admin से संपर्क करें।' + (typeof APP_SUPPORT_EMAIL !== 'undefined' && APP_SUPPORT_EMAIL ? ' ईमेल: <b>' + esc(APP_SUPPORT_EMAIL) + '</b>' : '') + '</p><button id="clBO" style="padding:12px 20px;border:0;border-radius:12px;background:#f5b942;color:#1d1504;font-weight:700">Logout</button></div>'); document.getElementById('clBO').onclick = () => { document.getElementById('clBlock').remove(); api.logout(); }; return; }
    const ob = document.getElementById('clBlock'); if (ob) ob.remove();
  } catch (e) { console.warn('notice', e); }
}
if (CL_OK && firebase.apps.length) { try { firebase.auth().onAuthStateChanged((fu) => { if (fu) setTimeout(clNotice, 2500); }); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(clNotice, 1500); });

/* ---- Admin पैनल से Tasks (Quiz/Reading) जोड़ना, बंद करना ---- */
async function clTasks() {
  try {
    if (typeof QUIZZES === 'undefined' || typeof ARTICLES === 'undefined' || !CL_OK) return;
    const fu = firebase.auth().currentUser; if (!fu) return;
    if (!window.__QZ0) { window.__QZ0 = QUIZZES.slice(); window.__AR0 = ARTICLES.slice(); }
    const d = await clDb().collection('appSettings').doc('tasks').get();
    let items = [], dis = [];
    if (d.exists) { try { items = JSON.parse(d.data().items || '[]'); } catch (e) {} dis = d.data().disabled || []; }
    const okQ = (q) => q && typeof q.q === 'string' && Array.isArray(q.o) && q.o.length === 4 && q.a >= 0 && q.a < 4;
    const qz = window.__QZ0.filter((x) => !dis.includes(x.id)), ar = window.__AR0.filter((x) => !dis.includes(x.id));
    items.forEach((i) => {
      if (!i || !i.active || !i.id || !i.title || !Array.isArray(i.qs) || !i.qs.length || !i.qs.every(okQ)) return;
      const r = Math.max(1, Math.min(20, Number(i.reward) || 1));
      if (i.kind === 'quiz' && i.qs.length === 5) qz.push({ id: i.id, title: i.title, type: i.type || 'General Knowledge', reward: r, qs: i.qs });
      if (i.kind === 'read' && Array.isArray(i.text) && i.text.length) ar.push({ id: i.id, title: i.title, reward: r, text: i.text, qs: i.qs });
    });
    const sig = (a) => a.map((x) => x.id).join(',');
    const changed = sig(qz) !== sig(QUIZZES) || sig(ar) !== sig(ARTICLES);
    if (!changed) return;
    QUIZZES.length = 0; qz.forEach((x) => QUIZZES.push(x)); ARTICLES.length = 0; ar.forEach((x) => ARTICLES.push(x));
    if (!(typeof qzPlay !== 'undefined' && qzPlay) && !(typeof rdPlay !== 'undefined' && rdPlay)) route();
  } catch (e) { console.warn('tasks', e); }
}

/* ---- Referral Code (वैकल्पिक, सिर्फ़ एक बार पूछना) ---- */
function clRef() {
  try {
    const fu = firebase.auth().currentUser; if (!CL_OK || !fu) return;
    const u = api.users()[clKey(fu.uid)]; if (!u || u.refAsked || u.referredBy) return;
    if (document.getElementById('clBlock') || document.getElementById('clMaint') || document.getElementById('clNote')) return;
    clOverlay('clRef', '<div style="background:#1c2030;border:1px solid #2b3048;border-radius:18px;padding:20px;box-shadow:0 8px 30px rgba(0,0,0,.12);max-width:340px;width:100%"><div style="font-size:34px">🤝</div><h3>Referral Code है?</h3><p style="font-size:14px;color:#9aa2c8">किसी दोस्त ने बुलाया हो तो उसका Code डालें। नहीं है तो Skip करें।</p><input id="clRI" maxlength="12" placeholder="जैसे TTAB12CD" style="width:100%;padding:12px;border:1px solid #2b3048;background:#151827;color:#eceefa;border-radius:12px;font-size:16px;text-transform:uppercase"><div id="clRE" style="color:#ff6b70;font-size:13px;min-height:18px;margin:6px 0"></div><button id="clRS" style="padding:11px 18px;border:0;border-radius:12px;background:#f5b942;color:#1d1504;font-weight:700">Save</button> <button id="clRK" style="padding:11px 18px;border:0;border-radius:12px;background:#262a45;color:#f5b942;font-weight:700">Skip</button></div>');
    const done = (code) => { const cu = api.users()[clKey(fu.uid)]; if (cu) { cu.refAsked = true; if (code) cu.referredBy = code; api.saveUser(cu); } document.getElementById('clRef').remove(); };
    document.getElementById('clRK').onclick = () => done('');
    document.getElementById('clRS').onclick = () => {
      const c = document.getElementById('clRI').value.trim().toUpperCase();
      if (!/^TT[A-Z0-9]{6}$/.test(c)) { document.getElementById('clRE').textContent = 'Code TT से शुरू होकर 8 अक्षर का होता है।'; return; }
      if (c === u.refCode) { document.getElementById('clRE').textContent = 'अपना ही Code नहीं डाल सकते।'; return; }
      done(c);
    };
  } catch (e) { console.warn('ref', e); }
}
if (CL_OK && firebase.apps.length) { try { firebase.auth().onAuthStateChanged((fu) => { if (fu) { setTimeout(clTasks, 3000); setTimeout(clRef, 4500); } }); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(clTasks, 2000); });
