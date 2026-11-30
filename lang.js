/* Task Tandav language engine: Hindi / English fully separate. Dictionaries: lang-hi.js, lang-en.js */
(function () {
  'use strict';
  /* [name, code, native name] - add a line here when a lang-xx.js file exists */
  const LIST = [['Hindi', 'hi', 'हिन्दी'], ['English', 'en', 'English'] ,['Marathi', 'mr', 'मराठी'] ,['Gujarati', 'gu', 'ગુજરાતી'] ,['Bengali', 'bn', 'বাংলা'] ,['Punjabi', 'pa', 'ਪੰਜਾਬੀ'] ,['Urdu', 'ur', 'اردو'] ,['Tamil', 'ta', 'தமிழ்'] ,['Telugu', 'te', 'తెలుగు'] ,['Kannada', 'kn', 'ಕನ್ನಡ'] ,['Malayalam', 'ml', 'മലയാളം'] ,['Odia', 'or', 'ଓଡ଼ିଆ'] /*@@MORE@@*/];
  window.TT_LANGS = LIST;
  const byCode = c => LIST.find(x => x[1] === c), byName = n => LIST.find(x => x[0] === n);
  function cur() {
    try { const s = localStorage.getItem('tt_lang'); if (s && byCode(s)) return s; } catch (e) {}
    try { const u = api.currentUser(); const x = u && byName(u.lang); if (x) return x[1]; } catch (e) {}
    return 'hi';
  }
  const L = cur();
  window.TT_L = L;
  if (L !== 'hi' && L !== 'en' && !(window.TT_LANG && window.TT_LANG[L])) {
    try { const x = new XMLHttpRequest(); x.open('GET', 'lang-' + L + '.js', false); x.send(); if (x.status === 200) (0, eval)(x.responseText); } catch (e) {}
  }
  const D = (window.TT_LANG && window.TT_LANG[L]) || { d: {}, p: [] };
  const esc = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const PS = D.p.map(([a, b]) => {
    const re = new RegExp('^' + esc(a).replace(/\{\d\}/g, '(.+?)') + '$');
    return [re, b];
  });
  const GL = (D.g || []).map(([a, b]) => [new RegExp('(?<![A-Za-z])' + esc(a) + '(?![A-Za-z])', 'g'), b]);
  const DEV = L === 'hi' ? /[\u0900-\u097F]/ : /[^\u0000-\u024F\u2000-\u2BFF]/;
  function tr(s) {
    if (!s || typeof s !== 'string') return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/); const core = m[2];
    if (!core) return s;
    let r = D.d[core];
    if (r === undefined) {
      for (const [re, b] of PS) {
        const x = core.match(re);
        if (x) { r = b.replace(/\{(\d)\}/g, (_, i) => { const v = x[+i + 1]; return D.d[v] !== undefined ? D.d[v] : v; }); break; }
      }
    }
    if (r === undefined && GL.length && (DEV.test(core) || /\d\s+Coins?\b/.test(core))) { let x = core; GL.forEach(([re, b]) => { x = x.replace(re, b); }); if (x !== core) r = x; }
    if (r === undefined && L === 'hi' && /^\d{1,2}\/\d{1,2}\/\d{4}, /.test(core)) r = core.replace(/ am$/i, ' पूर्वाह्न').replace(/ pm$/i, ' अपराह्न');
    return r === undefined || r === core ? s : m[1] + r + m[3];
  }
  window.TT_tr = tr;
  const ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
  function skip(n) { const e = n.nodeType === 1 ? n : n.parentElement; return !e || /^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName) || e.closest('[data-notr]'); }
  function doNode(n) {
    if (n.nodeType === 3) {
      if (skip(n)) return; const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t;
    } else if (n.nodeType === 1) {
      if (/^(SCRIPT|STYLE)$/.test(n.tagName) || n.closest('[data-notr]')) return;
      ATTR.forEach(a => { if (n.hasAttribute(a)) { const v = n.getAttribute(a), t = tr(v); if (t !== v) n.setAttribute(a, t); } });
      if (n.tagName === 'INPUT' && /^(button|submit)$/.test(n.type) && n.value) { const t = tr(n.value); if (t !== n.value) n.value = t; }
      n.childNodes.forEach(doNode);
    }
  }
  let q = [], sched = false;
  function flush() { sched = false; const a = q; q = []; a.forEach(n => { if (n.isConnected) doNode(n); }); }
  const mo = new MutationObserver(ms => {
    ms.forEach(m => {
      if (m.type === 'childList') m.addedNodes.forEach(n => q.push(n));
      else if (m.type === 'characterData') q.push(m.target);
      else q.push(m.target);
    });
    if (!sched) { sched = true; (window.requestAnimationFrame || setTimeout)(flush); }
  });
  function start() {
    document.documentElement.lang = L; if (L === 'ur') document.documentElement.dir = 'rtl';
    doNode(document.body); document.title = tr(document.title);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  const _c = window.confirm, _a = window.alert;
  window.confirm = m => _c.call(window, tr(m));
  window.alert = m => _a.call(window, tr(m));
  window.TT_setLang = function (name) { const x = byName(name); if (x) try { localStorage.setItem('tt_lang', x[1]); } catch (e) {} };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
