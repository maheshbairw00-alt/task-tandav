/* ---------- Offerwall (PubScale): Games और App Install Offers ---------- */
const OW_APP_ID = '47143270';
function viewOfferwall() {
  const u = api.currentUser(); if (!u) return go('login');
  const uid = u.uid || u.mobile;
  const src = 'https://wow.pubscale.com?app_id=' + encodeURIComponent(OW_APP_ID) + '&user_id=' + encodeURIComponent(uid);
  $('root').innerHTML = `<div class="page" style="padding-top:12px;padding-bottom:0">
    <div class="top"><button class="ic" id="back">←</button><div class="hi"><small>Task Tandav</small><b>Games & App Offers</b></div><span style="width:40px"></span></div>
    <iframe src="${src}" style="width:100%;height:calc(100vh - 150px);border:0;border-radius:14px;background:#fff" allow="clipboard-write"></iframe>
    <a class="exrow" href="${src}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit;margin-top:8px"><div style="flex:1"><b>Offers नहीं दिख रहे?</b><small>नई विंडो में खोलें</small></div><span class="ar">›</span></a>
    </div>${navHTML('home')}`;
  bindNav(); $('back').onclick = () => go('home');
}

/* ---------- Offerwall के coins: Cloudflare Worker से लेना ---------- */
const OW_API = 'https://tt-coins.maheshbairw00.workers.dev';
let owBusy = false, owDrained = false;
/* Offerwall के Coins अब सर्वर सीधे खाते में जोड़ता है; ऐप सिर्फ़ असली बैलेंस खींचता है */
async function owClaim() {
  if (!OW_API || owBusy) return; owBusy = true;
  try {
    const fu = firebase.auth().currentUser; if (!fu) return;
    if (!owDrained) { const tk = await fu.getIdToken(); const r = await fetch(OW_API + '/pending', { headers: { Authorization: 'Bearer ' + tk } }); if (r.ok) owDrained = true; }   // पुराने बचे Coins एक बार सर्वर में जमा
    if (typeof srvMe === 'function') await srvMe();
  } catch (e) { console.warn('owClaim', e); } finally { owBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(owClaim, 1200); });
setTimeout(owClaim, 5000);

/* ---------- Welcome Bonus: ₹4 (400 Coins), पहली बार लॉगिन पर, हर खाते को एक बार (Worker से पक्का) ---------- */
let wbBusy = false;
async function owWelcome() {
  if (!OW_API || wbBusy) return; wbBusy = true;
  try {
    const fu = firebase.auth().currentUser, u = api.currentUser(); if (!fu || !u || u.welcomeDone) return;
    const tk = await fu.getIdToken();
    const r = await fetch(OW_API + '/welcome', { method: 'POST', headers: { Authorization: 'Bearer ' + tk } }); if (!r.ok) return;
    const j = await r.json();
    if (j.retry) return;                       // सर्वर तक खाता अभी नहीं पहुँचा: बाद में फिर कोशिश
    if (j.granted && !u.ledger.some(l => l.ref === 'welcome')) {
      const c = Math.floor(Number(j.bonus)) || 0;
      if (c > 0) { srvApply(u, j); u.ledger.unshift({ id: uid('TXN'), type: 'Welcome Bonus', coins: c, at: new Date().toISOString(), ref: 'welcome' }); toast('🎁 Welcome Bonus: ' + c + ' Coins (₹' + (c / 100) + ') मिले!'); }
    } else if (typeof j.coins === 'number') srvApply(u, j);
    u.welcomeDone = true; api.saveUser(u);
    if (j.granted && typeof route === 'function') route();
  } catch (e) { console.warn('owWelcome', e); } finally { wbBusy = false; }
}
setTimeout(owWelcome, 4000); setInterval(owWelcome, 45000);
