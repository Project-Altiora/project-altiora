/* Start here: one search box across listings, local help and programmes. */
(function(){
  var S = window.AltioraSearch, el = document.getElementById('page-data'); if(!S || !el) return;
  var D = JSON.parse(el.textContent), form = document.getElementById('ask'), input = document.getElementById('ask-q');
  var out = document.getElementById('ask-results'), sug = document.getElementById('ask-suggest');
  var TYPE = {opportunity:'Listing', help:'Local help', programme:'Programme', page:'Page', app:'App'};
  function score(it, w){
    var text = [it.title, it.summary, it.kind, it.words].join(' '), s = 0;
    if(w.rest.length && !S.matches(text, w.rest)) return 0;
    if(w.rest.length) s += S.matches(it.title, w.rest) ? 3 : 1;
    if(w.kinds.length){ if(it.type === 'opportunity' && w.kinds.indexOf(it.kind) > -1) s += 4; else if(!w.rest.length) return 0; }
    if(w.place){ if(it.countries.indexOf(w.place.code) > -1) s += 3; else if(it.type === 'help' && it.countries.length) return 0; }
    if(!w.rest.length && !w.kinds.length && w.place && !s) return 0;
    return s || (w.rest.length ? 1 : 0);
  }
  function render(){
    var q = input.value.trim(); out.innerHTML = ''; sug.innerHTML = '';
    if(q.length < 2) return;
    var w = S.understand(q, D.countries);
    var hits = D.index.map(function(it){ return [score(it, w), it]; }).filter(function(x){ return x[0] > 0; })
      .sort(function(a, b){ return b[0] - a[0]; }).slice(0, 8);
    var go = new URLSearchParams(); if(q) go.set('q', q);
    if(w.kinds.indexOf('volunteering') > -1){
      sug.innerHTML = '<p>Looking to volunteer? <a href="' + D.prefix + 'volunteer/">See volunteering roles and ways to help locally</a>.</p>';
    } else if(w.place){
      var p = document.createElement('p'); p.textContent = 'Showing what we have for ' + w.place.name + '. ';
      var a = document.createElement('a'); a.href = D.prefix + 'help/'; a.textContent = 'Find local help'; p.appendChild(a);
      p.appendChild(document.createTextNode(' lets you choose a country without saving it.')); sug.appendChild(p);
    }
    if(!hits.length){
      var none = document.createElement('p'); none.className = 'notice';
      none.innerHTML = 'Nothing on Altiora matches that yet. Try <a href="' + D.prefix + 'opportunities/">all opportunities</a> or the <a href="' + D.prefix + 'help/#directories">official directories</a>.';
      out.appendChild(none); return;
    }
    hits.forEach(function(x){
      var it = x[1], a = document.createElement('a'); a.className = 'result';
      a.href = it.url.charAt(0) === '#' ? D.prefix + it.url : D.prefix + it.url;
      var s = document.createElement('small'); s.textContent = TYPE[it.type] || ''; a.appendChild(s);
      var t = document.createElement('strong'); t.textContent = it.title; a.appendChild(t);
      var d = document.createElement('span'); d.textContent = it.summary; a.appendChild(d);
      out.appendChild(a);
    });
    var all = document.createElement('a'); all.className = 'btn small'; all.style.marginTop = '12px';
    all.href = D.prefix + 'opportunities/?' + go.toString(); all.textContent = 'See matching opportunities';
    out.appendChild(all);
  }
  var t; input.addEventListener('input', function(){ clearTimeout(t); t = setTimeout(render, 150); });
  form.addEventListener('submit', function(e){
    var w = S.understand(input.value, D.countries);
    if(w.kinds.indexOf('volunteering') > -1 && !w.rest.length){ e.preventDefault(); location.href = D.prefix + 'volunteer/'; }
  });
  if(input.value) render();
})();
