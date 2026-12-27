(function(){
  var nav = window.navigation, box = document.querySelector('.pager'), row = document.querySelector('.onward [rel=next]'), all = document.querySelector('.onward [data-all]');
  if(!nav || !nav.currentEntry || !nav.updateCurrentEntry) return;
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
    box.querySelector('.sr-only').textContent = T(total === 1 ? '{} of {} listing' : '{} of {} listings', i + 1, total);
    if(mine){ lead(prev, i - 1); lead(next, i + 1); }
  }
  if(mine){
    show(here);
    var x = list[here + 1], title = row.querySelector('strong'), by = row.querySelector('strong+span');
    row.hidden = !x; all.hidden = !!x;
    all.querySelector('strong+span').textContent = T(total === 1 ? '{} listing' : '{} listings', total);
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
  save({listing: id, keys: false});

  function back(keys){ save({keys: keys}); history.back(); }
  addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('main a[href]'), s = behind();
    pressed = null;
    if(!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if(a.rel === 'next' || a.rel === 'prev') pressed = {url: a.href, keys: !e.detail, by: box.contains(a) ? a.rel : ''};
    else if(s && a.origin === location.origin && a.pathname === s.home){ e.preventDefault(); back(!e.detail); }
  }, true);
  addEventListener('keydown', function(e){
    if(e.key !== 'Escape' || !behind() || document.querySelector('dialog[open],details[open]')) return;
    e.preventDefault();
    if(at === here) back(true);
  }, true);
  nav.addEventListener('navigate', function(e){
    var p = pressed;
    if(!p || e.destination.url !== p.url || e.navigationType !== 'push') return;
    pressed = null;
    save({by: p.by, keys: p.keys});
    if(p.by) show(at + (p.by === 'next' ? 1 : -1));
    if(!e.cancelable || !behind()) return;
    e.preventDefault();
    location.replace(p.url);
  });
  addEventListener('pageshow', function(e){ if(e.persisted){ show(here); save({keys: false}); } });

  var act = nav.activation, was = act && act.navigationType !== 'traverse' && act.from && act.from.getState();
  if(was && was.by && was.keys) (box.querySelector('[href][rel=' + was.by + ']') || box.querySelector('[href]')).focus({preventScroll: true});
})();
