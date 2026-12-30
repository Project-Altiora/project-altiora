(function(){
  if(/^(ar|ur)$/.test(document.documentElement.lang)) return;
  var A = '\\u0620-\\u063f\\u0641-\\u064a\\u066e\\u066f\\u0671-\\u06d3\\u06d5\\u06ee\\u06ef\\u06fa-\\u06fc\\u06ff\\u0750-\\u077f\\u08a0-\\u08c7\\ufb50-\\ufbb1\\ufbd3-\\ufdfb\\ufe70-\\ufefc', M = '\\u064b-\\u065f\\u0670';
  var OURS = new RegExp('[' + A + ']'), OTHER = new RegExp('(?![' + A + '])[\\p{L}\\p{Nl}\\p{No}]', 'u'), ELSEWHERE = /[\u0679-\u06a3\u06a5-\u06d3\u06d5\u0750-\u077f]/;
  var RUN = new RegExp('()([' + A + '](?:(?:[^\\p{L}\\p{N}_&"\'<>]|[\\p{Nd}' + A + M + '])*[' + A + M + '])?)', 'gu');
  var PHONE = /(^|[^\p{L}\p{N}_+])(\+?\p{Nd}(?:[ ().-]*\p{Nd}){6,14})(?![\p{L}\p{N}_])/gu;
  function count(re, s){ return (s.match(new RegExp(re.source, 'gu')) || []).length; }
  function whole(s, own){ return count(OURS, s) > count(OTHER, s) && (own || !OTHER.test(s) || s.search(OURS) < s.search(OTHER)); }
  function put(e, s){ e.lang = count(ELSEWHERE, s) * 25 > count(OURS, s) ? 'und-Arab' : 'ar'; e.dir = 'rtl'; return e; }
  function cut(s, re, make){
    var f = document.createDocumentFragment(), at = 0;
    function text(to){ if(to > at) f.append(s.slice(at, to)); }
    s.replace(re, function(all, before, m, i){ text(i + before.length); f.append(make(m)); at = i + all.length; });
    text(s.length); return f;
  }
  function numbers(s){ return cut(s, PHONE, function(m){ var b = document.createElement('bdo'); b.dir = 'ltr'; b.textContent = m; return b; }); }
  function bdi(s){ var b = put(document.createElement('bdi'), s); b.append(numbers(s)); return b; }
  function look(n){
    var p = n.parentElement, s = n.data; if(!OURS.test(s) || !p || p.closest('script, style, textarea, svg, [lang="ar"]:not(html), [lang="und-Arab"]:not(html)')) return;
    var all = whole(s, p.dir === 'auto'), alone = p.childNodes.length === 1 && p.tagName !== 'LI';
    if(all && alone){ p.setAttribute('data-arabic', p.getAttribute('dir') || ''); put(p, s); }
    if(p.tagName !== 'OPTION') n.replaceWith(!all ? cut(s, RUN, bdi) : alone ? numbers(s) : bdi(s));
  }
  function under(n){
    if(n.nodeType === 3) return look(n);
    var w = document.createTreeWalker(n, 4), list = []; while(w.nextNode()) list.push(w.currentNode);
    list.forEach(look);
  }
  function again(e){
    var was = e.getAttribute('data-arabic');
    e.removeAttribute('data-arabic'); e.removeAttribute('lang'); if(was) e.dir = was; else e.removeAttribute('dir');
    under(e);
  }
  if(window.arabicEye) return;
  var eye = window.arabicEye = new MutationObserver(function(all){
    all.forEach(function(r){
      var e = r.type === 'characterData' ? r.target.parentElement : r.target;
      if(e && e.hasAttribute('data-arabic')) again(e); else if(r.type === 'characterData') look(r.target); else r.addedNodes.forEach(under);
    });
    eye.takeRecords();
  });
  eye.observe(document.body, {childList: true, characterData: true, subtree: true});
})();
