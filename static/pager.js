(function(){
  var nav = window.navigation, box = document.querySelector('.pager'), row = document.querySelector('.onward [rel=next]'), all = document.querySelector('.onward [data-all]');
  if(!nav || !nav.currentEntry || !nav.updateCurrentEntry) return;
  var act = nav.activation, was = act && act.navigationType !== 'traverse' && act.from && act.from.getState(), stepped = !!was && !!was.by, clicks = stepped && was.clicks || 0, held = false, aim = '', paused = false, turning = false, wait;
  var id = location.pathname.replace(/index\.html$/, '').split('/').slice(-2)[0], pressed = null;
  var count = box.querySelector('span>[aria-hidden]'), told = count.textContent.split(' / '), prev = box.querySelector('[rel=prev]'), next = box.querySelector('[rel=next]');

  function behind(){
    var e = nav.entries()[nav.currentEntry.index - 1], s = e && e.getState();
    return s && s.list ? s : null;
  }
  function save(more){ try { nav.updateCurrentEntry({state: Object.assign({}, nav.currentEntry.getState(), more)}); } catch(e) {} }

  var from = behind(), list = from ? from.list : [], here = list.map(function(x){ return x[0]; }).indexOf(id), mine = here > -1;
  if(!mine) here = told[0] - 1;
  var total = mine ? list.length : +told[1], at = here;

  function lead(a, i){
    var on = i >= 0 && i < total;
    if(on){ if(mine) a.href = '../' + list[i][0] + '/'; a.removeAttribute('role'); a.removeAttribute('aria-disabled'); }
    else { a.removeAttribute('href'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true'); }
  }
  function show(i){
    at = i;
    count.textContent = (i + 1) + ' / ' + total;
    box.querySelector('.sr-only').textContent = T('Listing {} of {}', i + 1, total);
    if(mine){ lead(prev, i - 1); lead(next, i + 1); }
  }
  if(mine){
    show(here);
    box.hidden = total < 2;
    var x = list[here + 1], title = row.querySelector('strong'), by = row.querySelector('strong+span');
    row.hidden = !x; all.hidden = !!x;
    all.querySelector('strong+span').textContent = T(total === 1 ? '{} listing' : '{} listings', total);
    if(all.pathname !== from.home){ all.href = from.home; all.querySelector('strong').textContent = from.name; }
    if(x){
      row.href = '../' + x[0] + '/';
      [[title, x[1]], [by, x[2]]].forEach(function(p){
        var s = document.createElement('span');
        s.textContent = p[1];
        if(x[3]){ s.lang = x[3]; s.dir = 'ltr'; }
        p[0].replaceChildren(s);
      });
    }
  }
  save({listing: id, by: '', keys: false});

  function back(keys){ save({keys: keys}); history.back(); }
  function stay(){ clearTimeout(wait); window.stop(); paused = false; show(here); }
  function resume(){ if(paused) location[behind() ? 'replace' : 'assign'](aim); paused = false; }
  addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('main a[href]'), s = behind();
    pressed = null;
    if(!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if(box.contains(a)){
      var torn = mine && clicks && e.detail > clicks + 1 ? e.detail - clicks - 1 : 0, to = Math.max(0, Math.min(total - 1, at + (a === next ? 1 : -1) * (1 + torn)));
      clicks = e.detail;
      if(to === here){ e.preventDefault(); stay(); return; }
      a.dataset.way = to > here ? 'next' : 'prev';
      if(torn) a.href = '../' + list[to][0] + '/';
      pressed = {url: a.href, keys: !e.detail, by: a.rel, to: to};
    } else if(a === row) pressed = {url: a.href, keys: !e.detail, by: '', to: here};
    else if(s && a.origin === location.origin && a.pathname + a.search + a.hash === s.home){ e.preventDefault(); back(!e.detail); }
  }, true);
  addEventListener('keydown', function(e){
    if(e.key !== 'Escape' || document.querySelector('dialog[open],details[open]')) return;
    if(at !== here) stay();
    else if(behind()){ e.preventDefault(); back(true); }
  }, true);
  nav.addEventListener('navigate', function(e){
    var p = pressed;
    if(!p || e.destination.url !== p.url || e.navigationType !== 'push') return;
    pressed = null;
    save({by: p.by, keys: p.keys, clicks: clicks});
    show(p.to);
    clearTimeout(wait);
    aim = p.url; paused = false;
    if(!e.cancelable || !behind()) return;
    e.preventDefault();
    turning = true;
    location.replace(p.url);
    turning = false;
  });
  nav.addEventListener('navigateerror', function(){ if(!turning && !paused) show(here); });
  addEventListener('pageshow', function(e){ if(e.persisted){ show(here); save({by: '', keys: false}); } });
  addEventListener('pointerdown', function(e){
    held = true;
    clearTimeout(wait);
    if(at !== here && box.contains(e.target)){ paused = true; window.stop(); }
  }, true);
  addEventListener('pointercancel', resume, true);
  addEventListener('pointerup', function(e){
    if(paused) wait = setTimeout(resume, 60);
    if(held || !stepped) return;
    held = true;
    var x = e.clientX, y = e.clientY, arrow = [prev, next].filter(function(a){ var b = a.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; })[0], hit = document.elementFromPoint(x, y);
    if(arrow) (arrow.contains(hit) ? arrow : document.documentElement).dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, view:window, detail:clicks + 1, clientX:x, clientY:y}));
  }, true);

  if(!stepped) return;
  var on = was.by === 'next' ? next : prev;
  if(was.keys) (on.href ? on : box.querySelector('[href]')).focus({preventScroll: true});
  if(!on.href || document.documentElement.hasAttribute('data-light') || !HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
  var ahead = document.createElement('script');
  ahead.type = 'speculationrules';
  ahead.textContent = JSON.stringify({prefetch: [{urls: [on.href], eagerness: 'immediate'}]});
  document.head.appendChild(ahead);
})();
