(function(){
  if(navigator.globalPrivacyControl === true || navigator.webdriver) return;
  var path = location.pathname, queue = [], timer = null, due = 0, MAX = 60, sent = 0;
  var counted = /^\/account\//.test(path);
  var width = window.innerWidth || document.documentElement.clientWidth || 0;
  var device = width < 600 ? 'phone' : width < 1024 ? 'tablet' : 'desktop';
  var VIEWS = ['health', 'knowledge', 'opportunity', 'explore', 'team', 'start'];
  var NOW = {start_path: 1, apply: 1, outbound: 1, open_listing: 1, help_out: 1, member_link: 1};
  var FORMS = {signin: 'sign-in', setup: 'setup', profile: 'profile-edit', picture: 'picture', listing: 'listing'};

  function refSite(){
    try {
      if(!document.referrer) return '';
      var host = new URL(document.referrer).hostname.toLowerCase();
      return host === location.hostname ? '' : host.replace(/^(www|m)\./, '');
    } catch(e) { return ''; }
  }
  function flush(){
    clearTimeout(timer); timer = null;
    if(!queue.length) return;
    var body = JSON.stringify({events: queue.splice(0, 30)});
    try {
      var blob = new Blob([body], {type: 'application/json'});
      if(!(navigator.sendBeacon && navigator.sendBeacon('/api/stats', blob)))
        fetch('/api/stats', {method: 'POST', body: body, headers: {'Content-Type': 'application/json'}, keepalive: true, credentials: 'same-origin'}).catch(function(){});
    } catch(e) {}
    if(queue.length) flush();
  }
  function send(kind, dims, value){
    if(sent >= MAX) return;
    sent++;
    var e = {kind: kind, page: path, device: device};
    if(dims) e.dims = dims;
    if(typeof value === 'number' && isFinite(value)) e.value = Math.round(value);
    queue.push(e);
    if(NOW[kind]) return flush();
    var wait = kind === 'perf' ? 4000 : kind === 'view' ? 1500 : 1000, at = Date.now() + wait;
    if(timer && due <= at) return;
    clearTimeout(timer); due = at; timer = setTimeout(flush, wait);
  }
  window.AltioraStats = {send: send};

  if(counted){
    send('view');
    addEventListener('pagehide', flush);
    return;
  }
  send('view', {ref: refSite()});
  if(path === '/'){
    var last = '';
    var homeView = function(){
      var v = location.hash.slice(1);
      if(VIEWS.indexOf(v) < 0) v = 'health';
      if(v !== last){ last = v; send('home_view', {view: v}); }
    };
    ['pushState', 'replaceState'].forEach(function(m){
      var orig = history[m];
      history[m] = function(){ var r = orig.apply(this, arguments); setTimeout(homeView, 0); return r; };
    });
    addEventListener('hashchange', homeView); addEventListener('popstate', homeView);
    homeView();
  }
  var searchTimer;
  function search(box, count){
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function(){
      if(!box.value.trim()) return;
      var n = count();
      send('search', {zero: n === 0}, n);
    }, 1500);
  }
  var home = path === '/' && document.querySelector('.ask input');
  if(home) home.addEventListener('input', function(){
    search(home, function(){ return document.querySelectorAll('.results a').length; });
  });
  var ask = document.getElementById('ask-q');
  if(ask) ask.addEventListener('input', function(){
    search(ask, function(){ return document.querySelectorAll('#ask-results a.result').length; });
  });
  var filters = document.getElementById('filters'), cards = document.getElementById('cards');
  if(filters && cards){
    var finderTimer, lastKey = null;
    var finder = function(){
      clearTimeout(finderTimer);
      finderTimer = setTimeout(function(){
        var fd = new FormData(filters), used = [];
        if((fd.get('q') || '').trim()) used.push('q');
        ['live', 'age', 'where'].forEach(function(k){ if(fd.get(k)) used.push(k); });
        if(fd.getAll('type').length) used.push('type');
        if(fd.getAll('cost').length) used.push('cost');
        if(fd.get('open')) used.push('open');
        var sort = document.getElementById('sort');
        if(sort && sort.value) used.push('sort');
        var n = cards.querySelectorAll('.opp:not([hidden])').length;
        var dims = {filters: used, types: fd.getAll('type'), costs: fd.getAll('cost'), live: fd.get('live') || '',
                    where: fd.get('where') || '', zero: n === 0};
        var key = JSON.stringify(dims) + n;
        if(key === lastKey || !used.length) return;
        lastKey = key;
        send('search', dims, n);
      }, 1500);
    };
    filters.addEventListener('input', finder); filters.addEventListener('change', finder);
    var sortEl = document.getElementById('sort');
    if(sortEl) sortEl.addEventListener('change', finder);
  }
  var hc = document.querySelector('[data-help-country]'), hn = document.querySelector('[data-help-need]');
  if(hc) hc.addEventListener('change', function(){ if(hc.value) send('help_country', {country: hc.value}); });
  if(hn) hn.addEventListener('change', function(){ if(hn.value) send('help_need', {need: hn.value}); });
  var formMatch = path.match(/^\/forms\/([a-z0-9-]+)\/$/);
  document.addEventListener('input', function once(e){
    var f = e.target && e.target.form, id = f && (FORMS[f.id] || (formMatch && formMatch[1]));
    if(!id || f.getAttribute('data-stats-started')) return;
    f.setAttribute('data-stats-started', '1');
    send('form', {form: id, step: 'started'});
  }, true);
  if('IntersectionObserver' in window){
    var seen = {}, timers = {};
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        var id = en.target.id;
        if(en.isIntersecting){ if(!seen[id] && !timers[id]) timers[id] = setTimeout(function(){ seen[id] = 1; send('profile_view', {member: id}); }, 1000); }
        else { clearTimeout(timers[id]); delete timers[id]; }
      });
    }, {threshold: 0.5});
    [].forEach.call(document.querySelectorAll('.team article.member[id]'), function(a){ io.observe(a); });
  }
  var detail = path.match(/^\/opportunities\/([a-z0-9-]+)\/$/);
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]');
    if(!a) return;
    var url;
    try { url = new URL(a.href, location.href); } catch(err) { return; }
    var member = a.closest('.member-links') && a.closest('article.member[id]');
    if(member){ send('member_link', {member: member.id, kind: (a.textContent || '').trim().toLowerCase()}); return; }
    if(url.protocol === 'tel:'){ var svc0 = a.closest('.service'); if(svc0) send('help_out', {country: svc0.getAttribute('data-country') || '', need: svc0.getAttribute('data-need') || '', how: 'phone'}); return; }
    if(url.protocol !== 'https:' && url.protocol !== 'http:') return;
    if(url.host !== location.host){
      var svc = a.closest('.service');
      if(svc) send('help_out', {country: svc.getAttribute('data-country') || '', need: svc.getAttribute('data-need') || '', how: 'web'});
      else if(detail && a.matches('.btn.solid')) send('apply', {listing: detail[1]});
      else send('outbound', {site: url.hostname.replace(/^www\./, '')});
      return;
    }
    var opp = url.pathname.match(/^\/opportunities\/([a-z0-9-]+)\/$/);
    if(opp && !detail) send('open_listing', {listing: opp[1]});
    if(a.closest('.tasks')){
      var to = url.pathname;
      if(to !== path) send('start_path', {to: to});
    }
  }, true);
  var errors = 0;
  function where(file, line, col){
    try { file = file ? new URL(file, location.href).pathname : ''; } catch(err) { file = ''; }
    return file + ':' + (line || 0) + ':' + (col || 0);
  }
  addEventListener('error', function(e){
    if(errors++ >= 5 || !e.message) return;
    send('error', {msg: String(e.message).slice(0, 200), where: where(e.filename, e.lineno, e.colno)});
  });
  addEventListener('unhandledrejection', function(e){
    if(errors++ >= 5) return;
    var r = e.reason;
    send('error', {msg: String(r && r.message || r || 'rejected').slice(0, 200), where: ''});
  });
  var perf = {}, inp = 0, cls = 0;
  try {
    new PerformanceObserver(function(l){ l.getEntries().forEach(function(en){ perf.lcp = en.startTime; }); }).observe({type: 'largest-contentful-paint', buffered: true});
    new PerformanceObserver(function(l){ l.getEntries().forEach(function(en){ if(en.name === 'first-contentful-paint') perf.fcp = en.startTime; }); }).observe({type: 'paint', buffered: true});
    new PerformanceObserver(function(l){ l.getEntries().forEach(function(en){ if(en.interactionId && en.duration > inp) inp = en.duration; }); }).observe({type: 'event', buffered: true, durationThreshold: 16});
    new PerformanceObserver(function(l){ l.getEntries().forEach(function(en){ if(!en.hadRecentInput) cls += en.value; }); }).observe({type: 'layout-shift', buffered: true});
  } catch(e) {}
  var perfSent = false;
  function leave(){
    if(!perfSent){
      perfSent = true;
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if(nav){
        if(nav.responseStart > 0) send('perf', {metric: 'ttfb'}, nav.responseStart);
        if(nav.loadEventEnd > 0) send('perf', {metric: 'load'}, nav.loadEventEnd);
      }
      if(perf.fcp) send('perf', {metric: 'fcp'}, perf.fcp);
      if(perf.lcp) send('perf', {metric: 'lcp'}, perf.lcp);
      if(inp) send('perf', {metric: 'inp'}, inp);
      send('perf', {metric: 'cls'}, cls * 1000);
    }
    flush();
  }
  addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') leave(); });
  addEventListener('pagehide', leave);
})();
