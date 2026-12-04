/* Task Tandav: "Watch YouTube Video" पेज पर 4 सोशल लिंक (links.js)
   यह फ़ाइल index.html में rank.js के बाद लोड होती है। लिंक बदलने हों तो नीचे LINKS में बदलें। */
(function () {
  'use strict';
  const LINKS = [
    { id: 'lkTg', ico: '✈️', name: 'Telegram', hi: 'हमारे चैनल से जुड़ें', en: 'Join our channel', url: 'https://t.me/earnpay97' },
    { id: 'lkIg', ico: '📸', name: 'Instagram', hi: 'हमें फ़ॉलो करें', en: 'Follow us', url: 'https://www.instagram.com/task_tandv_reward_app_2027/' },
    { id: 'lkFb', ico: '👍', name: 'Facebook', hi: 'हमारा पेज फ़ॉलो करें', en: 'Follow our page', url: 'https://www.facebook.com/share/1FbLn7rAUM/' },
    { id: 'lkWa', ico: '💬', name: 'WhatsApp', hi: 'हमारे चैनल से जुड़ें', en: 'Join our channel', url: 'https://whatsapp.com/channel/0029Vb9TEYv4CrfZga20FZ2H' }
  ];
  const HI = /[ऀ-ॿ]/;

  function findRow(root) {
    const rw = root.getBoundingClientRect().width;
    const leaves = [...root.querySelectorAll('*')].filter(el => !el.children.length && /YouTube/i.test(el.textContent || '') && !el.closest('.top, .hi, header, h1, h2, nav, .nav'));
    leaves.sort((a, b) => (/channel|चैनल/i.test(b.textContent) ? 1 : 0) - (/channel|चैनल/i.test(a.textContent) ? 1 : 0));
    for (const el of leaves) {
      let r = el;
      while (r && r !== root) {
        const b = r.getBoundingClientRect();
        if (b.height >= 56 && b.width >= rw * 0.7) return r.querySelectorAll('*').length <= 40 ? r : null;
        r = r.parentElement;
      }
    }
    return null;
  }
  function textNodes(el) {
    const out = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (w.currentNode.nodeValue.trim()) out.push(w.currentNode);
    return out;
  }
  function insert() {
    const root = document.getElementById('root'); if (!root) return false;
    if (document.getElementById('lkTg')) return true;
    const row = findRow(root); if (!row) return false;
    const tn = textNodes(row);
    const ti = tn.findIndex(n => /YouTube/i.test(n.nodeValue));      // शीर्षक वाला टेक्स्ट
    if (ti < 0) return false;
    const sub = tn[ti + 1] && tn[ti + 1].nodeValue.trim().length > 2 ? tn[ti + 1] : null;
    const hindi = sub ? HI.test(sub.nodeValue) : HI.test(tn[ti].nodeValue);
    let anchor = row;
    LINKS.forEach(L => {
      const c = row.cloneNode(true); c.id = L.id; c.style.cursor = 'pointer'; c.style.marginTop = '12px';
      const t = textNodes(c);
      const ct = t[ti], cs = sub ? t[ti + 1] : null;
      if (ct) ct.nodeValue = L.name;
      if (cs) cs.nodeValue = hindi ? L.hi : L.en;
      // आइकन वाला डिब्बा: शीर्षक से पहले का टेक्स्ट या svg
      let box = null;
      if (ti > 0) box = t[0].parentElement; else { const sv = c.querySelector('svg'); if (sv) box = sv.parentElement; }
      if (box && box !== c) { box.textContent = ''; const s = document.createElement('span'); s.textContent = L.ico; s.style.cssText = 'font-size:28px;line-height:1'; box.appendChild(s); }
      c.onclick = (e) => { e.preventDefault(); try { window.open(L.url, '_blank'); } catch (x) { location.href = L.url; } };
      c.querySelectorAll('[onclick]').forEach(n => { n.onclick = null; });
      anchor.insertAdjacentElement('afterend', c); anchor = c;
    });
    return true;
  }
  function run() {
    if (insert()) return;
    const root = document.getElementById('root'); if (!root) return;
    const mo = new MutationObserver(() => { if (insert()) mo.disconnect(); });
    mo.observe(root, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), 5000);
  }
  const o = window.viewWatch;
  if (typeof o === 'function') {
    window.viewWatch = function () { const r = o.apply(this, arguments); try { run(); } catch (e) { console.warn('links', e); } return r; };
  }
})();
