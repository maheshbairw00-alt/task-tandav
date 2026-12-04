/* Task Tandav: "Watch YouTube Video" पेज पर 4 सोशल लिंक (links.js)
   यह फ़ाइल index.html में rank.js के बाद लोड होती है। लिंक बदलने हों तो नीचे LINKS में बदलें। */
(function () {
  'use strict';
  const LINKS = [
    { id: 'lkTg', svg: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>', ico: '✈️', name: 'Telegram', hi: 'हमारे चैनल से जुड़ें', en: 'Join our channel', url: 'https://t.me/earnpay97' },
    { id: 'lkIg', svg: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/>', ico: '📸', name: 'Instagram', hi: 'हमें फ़ॉलो करें', en: 'Follow us', url: 'https://www.instagram.com/task_tandv_reward_app_2027/' },
    { id: 'lkFb', svg: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>', ico: '👍', name: 'Facebook', hi: 'हमारा पेज फ़ॉलो करें', en: 'Follow our page', url: 'https://www.facebook.com/share/1FbLn7rAUM/' },
    { id: 'lkWa', svg: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l1.9-5.4A8.5 8.5 0 1 1 21 11.5z"/>', ico: '💬', name: 'WhatsApp', hi: 'हमारे चैनल से जुड़ें', en: 'Join our channel', url: 'https://whatsapp.com/channel/0029Vb9TEYv4CrfZga20FZ2H' }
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
      const sv0 = c.querySelector('svg');
      let box = sv0 ? sv0.parentElement : (ti > 0 ? t[0].parentElement : null);
      if (box && box !== c) {
        let col = '#6d4cf0', wd = 30;
        if (sv0) { try { const cs2 = getComputedStyle(sv0); if (cs2.stroke && cs2.stroke !== 'none') col = cs2.stroke; else if (cs2.color) col = cs2.color; const r = sv0.getBoundingClientRect(); if (r.width > 8) wd = Math.round(r.width); } catch (x) {} }
        box.innerHTML = '<svg viewBox="0 0 24 24" width="' + wd + '" height="' + wd + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + L.svg + '</svg>';
      }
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
