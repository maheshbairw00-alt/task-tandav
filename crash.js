/* Task Tandav: क्रैश/गलती की रिपोर्ट (डेवलपर को ईमेल)।
   फ़ोन का मॉडल, Android वर्ज़न, कौन-सा पेज और क्या गलती आई, यह सर्वर को भेजता है। कोई पर्सनल जानकारी नहीं भेजता। */
(function () {
  var API = 'https://tt-coins.maheshbairw00.workers.dev/crash', BUILD = 'u41', sent = 0, seen = {};
  function dev() {
    var ua = navigator.userAgent || '', m = ua.match(/Android\s([\d.]+);\s*([^)]*?)(?:\sBuild|\))/);
    return { android: m ? m[1] : '', model: m ? m[2].trim() : ua.slice(0, 80) };
  }
  function send(msg, src, stack) {
    try {
      msg = String(msg || '').slice(0, 300);
      if (!msg || msg === 'Script error.' || /ResizeObserver/i.test(msg)) return;
      var key = msg + '|' + src; if (seen[key] || sent >= 3) return; seen[key] = 1; sent++;
      var d = dev(), body = JSON.stringify({
        msg: msg, src: String(src || '').slice(0, 120), stack: String(stack || '').slice(0, 900),
        model: d.model, android: d.android, page: String(location.hash || '#home').slice(0, 40),
        lang: (localStorage.getItem('tt_lang') || ''), screen: screen.width + 'x' + screen.height,
        online: navigator.onLine ? 1 : 0, build: BUILD
      });
      if (navigator.sendBeacon) navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' }));
      else fetch(API, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (e) {}
  }
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window) return;
    send(e.message, String(e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno, e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason; send('Promise: ' + (r && r.message ? r.message : r), '', r && r.stack);
  });
})();
