/* A listing page: show the deadline in the visitor's own time and keep the status current. */
(function(){
  var el = document.getElementById('page-data'); if(!el) return;
  var D = JSON.parse(el.textContent), DL = window.AltioraDeadline, now = Date.now();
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
