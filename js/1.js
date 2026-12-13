/* v138: الأرقام تُكتب بالعربية أو الإنجليزية وتُسجَّل بالإنجليزية فقط (كل الحقول). حقول type=number تتحول إلى نص بلوحة أرقام، لأن المتصفح يرفض الأرقام العربية فيها */
(function () {
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹', SKIP = { checkbox: 1, radio: 1, file: 1, range: 1, color: 1, date: 1, 'datetime-local': 1, time: 1, month: 1, week: 1, button: 1, submit: 1 };
  function conv(v, dec) { var o = '', i, c, k; for (i = 0; i < v.length; i++) { c = v.charAt(i); k = AR.indexOf(c); if (k < 0) k = FA.indexOf(c); o += k >= 0 ? String(k) : (c === '٫' || (dec && (c === '،' || c === ','))) ? '.' : c === '٬' ? '' : c; } return o; }
  function fix(e) {
    var el = e.target; if (!el || e.isComposing || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') || SKIP[el.type]) return;
    var v = el.value; if (!v) return; var num = el.hasAttribute('data-num'), n = conv(v, num); if (num) n = n.replace(/[^0-9.\-]/g, '');
    if (n !== v) { var st = el.selectionStart; el.value = n; try { st = Math.max(0, st - (v.length - n.length)); el.setSelectionRange(st, st); } catch (_) {} }
  }
  addEventListener('input', fix, true); addEventListener('change', fix, true);
  function numify(n) {
    if (n.nodeType !== 1) return; var l = n.matches && n.matches('input[type=number]') ? [n] : []; if (n.querySelectorAll) l = l.concat([].slice.call(n.querySelectorAll('input[type=number]')));
    l.forEach(function (i) { i.setAttribute('data-num', '1'); if (!i.getAttribute('inputmode')) i.setAttribute('inputmode', 'decimal'); i.type = 'text'; });
  }
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(numify); }); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { numify(document.body); });
})();
