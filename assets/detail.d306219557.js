/* A listing page: show the deadline in the visitor's own time and keep the status current. */
(function(){
  var el = document.getElementById('page-data'); if(!el) return;
  var D = JSON.parse(el.textContent), DL = window.AltioraDeadline, now = Date.now();
  var pager = document.querySelector('.pager'), onward = document.querySelector('.onward'), list = window.altioraList || [], me = location.pathname.split('/').slice(-2)[0];
  var at = list.findIndex(function(row){ return row[0] === me; });
  if(pager && at > -1){
    [['prev', list[at - 1]], ['next', list[at + 1]]].forEach(function(pair){
      [].forEach.call(document.querySelectorAll('[data-step=' + pair[0] + ']'), function(a){
        if(pair[1]){ a.href = '../' + pair[1][0] + '/'; a.removeAttribute('role'); a.removeAttribute('aria-disabled'); }
        else { a.removeAttribute('href'); a.setAttribute('role', 'link'); a.setAttribute('aria-disabled', 'true'); }
      });
    });
    pager.hidden = list.length < 2;
    pager.querySelector('span').textContent = T('Listing {} of {}', at + 1, list.length);
    if(onward){
      onward.parentNode.hidden = !list[at + 1];
      if(list[at + 1]){ onward.querySelector('strong').textContent = list[at + 1][1]; onward.querySelector('span').textContent = list[at + 1][2]; }
    }
  }
  var st = DL.status(D, now);
  if(D.deadline_utc){
    var t = new Date(D.deadline_utc), local = document.querySelector('[data-local-time]');
    if(local && !isNaN(t)){
      try {
        var s = t.toLocaleString(document.documentElement.lang === 'en' ? undefined : document.documentElement.lang, {weekday:'short', day:'numeric', month:'long', year:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'});
        local.textContent = ' ' + T('That is {} where you are.', s);
      } catch(e) {}
    }
  }
  if(D.deadlines){
    var top = document.querySelector('.detail .opp-top');
    if(top) DL.paint(top, D, now, true);
    if(st !== D.status) [].forEach.call(document.querySelectorAll('[data-status-note]'), function(n){ n.hidden = true; });
  } else if(st === 'closed' && D.status !== 'closed'){
    [].forEach.call(document.querySelectorAll('[data-status-badge]'), function(b){ b.textContent = T('Closed'); b.className = 'badge bad'; });
  }
  if(st === 'closed' && D.status !== 'closed'){
    var first = document.querySelector('.detail > div');
    if(first){ var n = document.createElement('p'); n.className = 'notice bad'; n.setAttribute('role', 'status');
      n.innerHTML = '<b>' + T('This deadline has passed.') + '</b> ' + T('Check the official page for the next round.');
      var badges = first.querySelector('.opp-top'); first.insertBefore(n, badges ? badges.nextSibling : first.firstChild); }
  }
})();
