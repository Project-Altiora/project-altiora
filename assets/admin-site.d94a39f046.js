(function(){
  var K = window.AltioraDesk, $ = K.$, el = K.el, form = $('log-form'), list = $('log'), last = null, people = null;
  if(!form) return;
  function tell(text, tone){ K.note($('site-msg'), text, tone || 'ok'); $('site-msg').focus(); }
  function tool(id, o){
    var b = $(id), row = b.parentNode;
    b.addEventListener('click', function(){
      K.ask({title: o.title, text: o.text, yes: o.yes, no: 'Go back', hide: [row], place: function(p){ row.before(p); }, run: function(){ return K.call('POST', o.path, {}); },
        done: function(r){ tell(r.j.message, r.j.ok ? 'ok' : 'bad'); if(o.after) o.after(); load(); }});
    });
  }
  function load(older){
    var f = form.elements, body = {kind: f.kind.value, person: f.person.value, from: f.from.value, to: f.to.value}, err = $('log-err'), go = form.querySelector('[type=submit]'), more = $('log-more');
    if(older && last) body.before = last;
    return K.hold([go, more], K.call('POST', 'manage/log', body)).then(function(r){
      err.hidden = r.code === 200; if(r.code !== 200){ err.textContent = K.said(r); return; }
      if(!older) list.innerHTML = '';
      if(!people){ people = r.j.people; people.forEach(function(p){ var o = el('option', p.name + ' (' + p.id + ')'); o.value = p.id; f.person.appendChild(o); }); }
      r.j.rows.forEach(function(x){
        var li = el('li'), top = el('p', null, 'small muted'), what = el('p'); last = x.id;
        top.appendChild(document.createTextNode(K.when(x.at) + ', ')); top.appendChild(K.own(x.who, 'span'));
        what.appendChild(K.own(x.what, 'span')); li.appendChild(top); li.appendChild(what); if(x.more) li.appendChild(K.own(x.more, 'p')).className = 'small'; list.appendChild(li);
      });
      more.hidden = !r.j.more; $('log-count').textContent = list.children.length ? K.plural(list.children.length, 'entry', 'entries') + ' shown, newest first.' + (r.j.more ? ' There are older ones.' : '') : 'Nothing in the log matches.';
    });
  }
  form.addEventListener('submit', function(e){ e.preventDefault(); load(); });
  $('log-more').addEventListener('click', function(){ var n = list.children.length; load(true).then(function(){ var x = list.children[n]; if(x){ x.tabIndex = -1; x.focus(); } }); });
  window.AltioraSite = {start: function(after){
    $('site').hidden = $('audit').hidden = false;
    tool('rebuild-now', {title: 'Rebuild the site now?', text: 'Every page is made again from the newest records. Visitors keep seeing the site as it is until the new one has passed every check.', yes: 'Rebuild', path: 'manage/site/rebuild', after: after});
    tool('sign-out-all', {title: 'Sign everyone out on every device?', text: 'Every member, editor and admin must sign in again. Only this browser stays signed in. Text somebody is typing now stays on their page.', yes: 'Sign everyone out', path: 'manage/sign-out-everyone'});
    load();
  }};
})();
