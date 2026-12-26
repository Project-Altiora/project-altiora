/* Start here: one search box across listings, local help and programmes. */
(function(){
  var S = window.AltioraSearch, el = document.getElementById('page-data'); if(!S || !el) return;
  var D = JSON.parse(el.textContent), form = document.getElementById('ask'), input = document.getElementById('ask-q');
  var out = document.getElementById('ask-results'), sug = document.getElementById('ask-suggest'), now = document.getElementById('ask-now'), count = document.getElementById('ask-count'), urgent = false, later;
  var TYPE = {opportunity:T('Listing'), help:T('Local help'), programme:T('Programme'), page:T('Page'), app:T('App')};
  var LISTINGS = ['opportunities/', 'volunteer/'];
  function score(it, w){
    var text = [it.title, it.summary, it.kind, it.words].join(' '), s = 0;
    if(w.rest.length && !S.matches(text, w.rest)) return 0;
    if(it.type === 'opportunity' && !w.costs.every(function(c){ return it.costs.indexOf(c) > -1; })) return 0;
    if(w.rest.length) s += S.matches(it.title, w.rest) ? 3 : 1;
    if(w.kinds.length && it.type === 'page' && it.url === 'volunteer/' && w.kinds.includes('volunteering')) s += 6;
    else if(w.kinds.includes('programme') && it.type==='programme')s+=4;
    else if(w.kinds.length){ if(it.type === 'opportunity' && w.kinds.indexOf(it.kind) > -1) s += 4; else if(!w.rest.length) return 0; }
    if(w.place){ if(it.countries.indexOf(w.place.code) > -1) s += 3; else if(it.type === 'help' && it.countries.length) return 0; }
    if(!w.rest.length && !w.kinds.length && w.place && !s) return 0;
    return s || (w.rest.length || (w.costs.length && !w.kinds.length && it.type === 'opportunity') ? 1 : 0);
  }
  function find(w){
    return D.index.map(function(it){ return [score(it, w), it]; }).filter(function(x){ return x[0] > 0 && !(urgent && (x[1].type === 'opportunity' || LISTINGS.indexOf(x[1].url) > -1)); })
      .sort(function(a, b){ return b[0] - a[0]; }).slice(0, 8);
  }
  function tell(text){ clearTimeout(later); later = setTimeout(function(){ count.textContent = text; }, 500); }
  function render(){
    var q = input.value.trim(); out.innerHTML = ''; sug.innerHTML = '';
    urgent = S.urgent(q);
    if(!q){ S.needNow(now, false); tell(''); return; }
    var w = S.understand(q, D.countries), hits = find(w), costly = false;
    if(!hits.length && w.costs.length){ hits = find(Object.assign({}, w, {costs: []})); costly = hits.some(function(x){ return x[1].type === 'opportunity'; }); }
    var go = new URLSearchParams(); go.set('q', costly ? w.minus.costs : q);
    // Nothing found: a search for nothing but a kind of listing or a cost is told only that. Any other words may be
    // somebody's own for a crisis, so the way to help stays on the screen, below the answer to the search.
    var listing = !w.rest.length && (w.kinds.length || w.costs.length);
    S.needNow(now, urgent || (!hits.length && !listing), w.place);
    if(urgent || hits.length) sug.before(now); else out.after(now);
    var help = now.querySelector('b'), found = !hits.length ? T('No results') : hits.length === 1 ? T('1 result') : T('{} results', hits.length);
    tell(!help ? found : urgent ? help.textContent + ' ' + found : found + '. ' + help.textContent);
    if(urgent || !hits.length) sug.innerHTML = '';
    else if(w.kinds.indexOf('volunteering') > -1){
      sug.innerHTML = '<p>' + T('Looking to volunteer?') + ' <a href="' + D.prefix + 'volunteer/">' + T('See volunteering roles and ways to help locally') + '</a></p>';
    } else if(w.place){
      var p = document.createElement('p'); p.textContent = T('Showing what we have for {}.', w.place.name) + ' ';
      var a = document.createElement('a'); a.href = D.prefix + 'help/'; a.textContent = T('Choose a country in Find local help'); p.appendChild(a);
      sug.appendChild(p);
    }
    if(!hits.length){
      if(!urgent){ var none = document.createElement('p'); none.textContent = T('No page or listing matches those words yet. Try other words.'); out.appendChild(none); }
      return;
    }
    if(costly){ var dear = document.createElement('p'); dear.textContent = T('No listing fits the cost you asked for. These match your other words, and each page shows what it costs.'); out.appendChild(dear); }
    hits.forEach(function(x){
      var it = x[1], a = document.createElement('a'); a.className = 'result';
      a.href = /^https?:\/\//.test(it.url) ? it.url : D.prefix + it.url;
      var s = document.createElement('small'); s.textContent = TYPE[it.type] || ''; a.appendChild(s);
      var t = document.createElement('strong'); t.textContent = it.title; a.appendChild(t);
      var d = document.createElement('span'); d.textContent = it.summary; a.appendChild(d);
      out.appendChild(a);
    });
    if(urgent) return;
    var all = document.createElement('a'); all.className = 'btn small'; all.style.marginTop = '12px';
    all.href = D.prefix + 'opportunities/?' + go.toString(); all.textContent = T('See matching opportunities');
    out.appendChild(all);
  }
  // Keep results as ordinary links. Arrow keys move focus and Enter
  // follows the selected link using the browser's native behaviour.
  var t, last = '';
  function update(){
    clearTimeout(t);
    if(last !== input.value){ render(); last = input.value; }
  }
  input.addEventListener('input', function(){ clearTimeout(t); t = setTimeout(update, 100); });
  function key(e){
    if(e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    if(e.key === 'Escape'){
      e.preventDefault(); input.value = ''; update(); input.focus(); return;
    }
    if(e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    update();
    var links = Array.from(out.querySelectorAll('a.result'));
    if(!links.length) return;
    e.preventDefault();
    var index = links.indexOf(document.activeElement);
    var at = index < 0 ? (e.key === 'ArrowUp' ? links.length-1 : 0) : index + (e.key === 'ArrowDown' ? 1 : -1);
    (links[at] || input).focus();
  }
  input.addEventListener('keydown', key);
  out.addEventListener('keydown', key);
  form.addEventListener('submit', function(e){
    e.preventDefault();
    update();
    var first = urgent ? null : out.querySelector('a.result');
    if(first && first.origin === location.origin) first.click();
    else (first || now.querySelector('a') || input).focus();
  });
  window.addEventListener('pageshow', update);
  input.value = new URLSearchParams(location.search).get('q') || input.value;
  update();
})();
