/* Task Tandav: Coins सर्वर से बातचीत।
   Coins का असली हिसाब सर्वर (Cloudflare) के पास है। ऐप में कमाई पहले फ़ोन पर दिखती है, फिर यहाँ की कतार से
   सर्वर को जाती है; सर्वर जो मंज़ूर करे वही असली है और उसी से फ़ोन का हिसाब सुधरता है। */
const SRV_API = 'https://tt-coins.maheshbairw00.workers.dev';
const SRV_Q = 'tt_srvq';
let SRV_BUSY = false, SRV_T = null, SRV_NOTE = 0;
const srvUid = () => { try { const f = firebase.auth().currentUser; return f ? f.uid : ''; } catch (e) { return ''; } };
const srvQ = () => { try { return JSON.parse(localStorage.getItem(SRV_Q) || '[]'); } catch (e) { return []; } };
const srvQSave = (q) => { try { localStorage.setItem(SRV_Q, JSON.stringify(q.slice(-300))); } catch (e) {} };
/* अभी सर्वर तक न पहुँची कमाई (इस यूज़र की) */
const srvPending = () => { const id = srvUid(); return srvQ().filter(e => e.uid === id).reduce((a, e) => a + (e.n | 0), 0); };

/* कमाई दर्ज करना: kind = checkin|captcha|masti|exam|explore|mission|offer|feedback|promote */
function srvEarn(kind, n, ref) {
  const uid = srvUid(); n = Math.floor(Number(n)); if (!uid || !(n > 0)) return;
  const q = srvQ(); q.push({ id: 'E' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), uid, kind, n, ref: String(ref || '') });
  srvQSave(q); clearTimeout(SRV_T); SRV_T = setTimeout(srvFlush, 800);
}
async function srvCall(path, body) {
  const fu = firebase.auth().currentUser; if (!fu) throw new Error('login');
  const tk = await fu.getIdToken();
  const r = await fetch(SRV_API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok && r.status !== 503) throw new Error('http ' + r.status);
  return r.json();
}
/* सर्वर का हिसाब फ़ोन में लगाना (कतार में बची कमाई ऊपर से जोड़ते हैं) */
function srvApply(u, b) {
  if (!u || !b || typeof b.coins !== 'number') return false;
  const p = srvPending();
  u.coins = b.coins + p; u.earned = (b.earned || 0) + p; u.wdReq = b.wdReq || 0; u.wdBack = b.wdBack || 0;
  return true;
}
async function srvFlush() {
  if (SRV_BUSY) return; const uid = srvUid(); if (!uid) return;
  const all = srvQ(), mine = all.filter(e => e.uid === uid).slice(0, 20); if (!mine.length) return;
  SRV_BUSY = true;
  try {
    const j = await srvCall('/earn', { events: mine.map(e => ({ id: e.id, kind: e.kind, n: e.n, ref: e.ref })) });
    if (!j.ok) throw new Error(j.why || 'fail');
    const sent = new Set(mine.map(e => e.id)); srvQSave(srvQ().filter(e => !sent.has(e.id)));
    const u = api.currentUser();
    if (u && u.uid === uid) {
      const before = u.coins; srvApply(u, j); api.saveUser(u);
      if (u.coins < before && Date.now() - SRV_NOTE > 5000) { SRV_NOTE = Date.now(); toast('सर्वर ने कुछ कमाई नहीं मानी (सीमा पूरी या दोबारा)। असली हिसाब दिखा दिया है।'); }
      if (typeof route === 'function' && /^#?(home|wallet|redeem)?$/.test(location.hash)) route();
    }
    if (srvQ().some(e => e.uid === uid)) { clearTimeout(SRV_T); SRV_T = setTimeout(srvFlush, 500); }
  } catch (e) { clearTimeout(SRV_T); SRV_T = setTimeout(srvFlush, 30000); }      // नेट या सर्वर की दिक्कत: कतार बनी रहती है
  finally { SRV_BUSY = false; }
}
/* सर्वर से असली बैलेंस खींचना (Admin के बदलाव, Offerwall वग़ैरह यहीं से आते हैं) */
async function srvMe() {
  const uid = srvUid(); if (!uid || SRV_BUSY) return;
  try {
    const j = await srvCall('/me'); if (!j.ok) return;
    const u = api.currentUser(); if (!u || u.uid !== uid) return;
    const c = u.coins, e = u.earned;
    if (srvApply(u, j) && (u.coins !== c || u.earned !== e)) { api.saveUser(u); if (u.coins > c) toast('🎉 ' + (u.coins - c) + ' Coins जुड़ गए'); if (typeof route === 'function') route(); }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { setTimeout(srvFlush, 1500); setTimeout(srvMe, 3000); } });
setTimeout(srvFlush, 4000); setTimeout(srvMe, 6000);
