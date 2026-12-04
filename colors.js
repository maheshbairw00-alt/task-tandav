/* Task Tandav: सफ़ेद पट्टियों को रंगीन करना (सिर्फ़ दिखावट, कोई डेटा नहीं बदलता)
   बंद करना हो तो index.html से colors.js वाली लाइन हटा दें। */
(function () {
  'use strict';
  try { if (localStorage.getItem('tt_nocolor') === '1') return; } catch (e) {}
  const PAL = [['#7c4dff', '#5b3df0'], ['#2aa8f0', '#1b7fd3'], ['#22a06b', '#16805a'], ['#ff8a3d', '#f06a12'], ['#ec4899', '#c92a7a'], ['#14b8a6', '#0d8f82'], ['#6366f1', '#4338ca']];
  const SKIP = '.nav,.sheet,.toast,.seg,.cell,.capwrap,.gopt,.gbtn,.gtarget,.field,.ad,.fchips,.chips,header,[role=dialog],.rkpop,.rkart,.svq,.svopt,.svtop,.rktop,.top,input,select,textarea,svg';
  function key(el) { const p = el.parentElement; let i = 0; if (p) i = Array.prototype.indexOf.call(p.children, el); let h = 0; const k = (el.tagName + '|' + (el.className || '') + '|' + (p ? (p.className || '') : '') + '|' + i); for (let n = 0; n < k.length; n++) h = (h * 31 + k.charCodeAt(n)) >>> 0; return h; }
  function rgba(s) { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(',').map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; }
  function isWhite(cs) { const c = rgba(cs.backgroundColor); return !!c && c.a >= 0.6 && c.r >= 235 && c.g >= 235 && c.b >= 235; }
  function hasBg(cs) { const c = rgba(cs.backgroundColor); return !!c && c.a > 0.05; }
  function lum(cs) { const c = rgba(cs.color); return c ? (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255 : 0; }
  function paint(el, pal) {
    el.setAttribute('data-tt', '1');
    el.style.setProperty('background', 'linear-gradient(135deg,' + pal[0] + ',' + pal[1] + ')', 'important');
    el.style.setProperty('color', '#fff', 'important');
    el.style.setProperty('border-color', 'transparent', 'important');
    el.style.setProperty('box-shadow', '0 6px 14px rgba(0,0,0,.15)', 'important');
    el.querySelectorAll('*').forEach(d => {
      if (d.closest('svg') && d.tagName.toLowerCase() !== 'svg') return;
      const cs = getComputedStyle(d);
      if (d.tagName.toLowerCase() === 'svg') return;
      if (isWhite(cs)) {
        const r = d.getBoundingClientRect();
        if ((d.tagName === 'BUTTON' || d.classList.contains('btn') || d.classList.contains('pill')) && r.height < 60 && r.width < 200) { d.style.setProperty('color', pal[1], 'important'); }
        else { d.setAttribute('data-ttk', '1'); d.style.setProperty('background', 'rgba(255,255,255,.22)', 'important'); d.style.setProperty('border-color', 'transparent', 'important'); d.style.setProperty('color', '#fff', 'important'); }
        return;
      }
      // रंगीन डिब्बे (आइकन आदि) के अंदर का लिखा हुआ वैसा ही रहे
      let p = d, tinted = false;
      while (p && p !== el) { const pc = getComputedStyle(p); if (hasBg(pc) && !p.hasAttribute('data-ttk')) { tinted = true; break; } p = p.parentElement; }
      if (tinted) return;
      if (lum(cs) < 0.62) d.style.setProperty('color', '#fff', 'important');
    });
  }
  function scan() {
    const root = document.body; if (!root) return;
    const list = root.querySelectorAll('div,section,article,li,button,a,label');
    for (const el of list) {
      if (el.hasAttribute('data-tt') || el.hasAttribute('data-ttx')) continue;
      if (el.closest('[data-tt]') || el.closest(SKIP)) { continue; }
      const r = el.getBoundingClientRect();
      if (r.height < 48 || r.width < 140) continue;
      const cs = getComputedStyle(el);
      if (!isWhite(cs)) continue;
      if (parseFloat(cs.borderTopLeftRadius) < 10) { el.setAttribute('data-ttx', '1'); continue; }
      if ((el.innerText || '').length > 500) { el.setAttribute('data-ttx', '1'); continue; }
      paint(el, PAL[key(el) % PAL.length]);
    }
  }
  let t = null;
  function later() { clearTimeout(t); t = setTimeout(() => { try { scan(); } catch (e) { console.warn('colors', e); } }, 120); }
  function start() { later(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
