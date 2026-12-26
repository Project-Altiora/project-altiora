(function(){
  var K = window.AltioraDesk, el = K.el, button = K.button;
  function blobOf(b64){
    var t = atob(b64), u = new Uint8Array(t.length);
    for(var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i);
    return new Blob([u], {type: t.slice(0, 4) === 'RIFF' ? 'image/webp' : 'image/jpeg'});
  }
  function shown(im, blob){ if(im.src) URL.revokeObjectURL(im.src); if(blob) im.src = URL.createObjectURL(blob); else im.removeAttribute('src'); }
  var coming = null;
  function tool(){
    if(window.AltioraAvatar) return Promise.resolve();
    return coming = coming || new Promise(function(done, failed){
      var s = el('script'); s.src = K.data.picture_tool; s.onload = done;
      s.onerror = function(){ coming = null; s.remove(); failed(new Error('The picture tool could not be loaded. Check the connection and try again.')); };
      document.head.appendChild(s);
    });
  }
  function get(path){ return K.call('GET', path).then(function(r){ if(r.blob) return r.blob; throw new Error(K.said(r)); }); }

  function picture(o){
    var full = el('img', null, 'answer-pic'), small = el('img', null, 'answer-pic small-copy'), copies = el('div', null, 'small muted'), sent = {}, st = {pending: null, editing: false};
    small.alt = ''; full.alt = 'Picture sent with this profile'; full.width = full.height = 128; small.width = small.height = 72;
    copies.appendChild(small); copies.appendChild(document.createTextNode(' As on the team page'));
    o.left.appendChild(full); o.left.appendChild(copies);
    if(o.kept) o.left.appendChild(el('p', 'As the member sent it. The team page shows the edited picture. This copy is deleted with these answers.', 'small'));
    var noteP = null, open = null, panel = null, ed = null, use = null;
    function show(){
      var p = st.pending;
      shown(full, p ? blobOf(p.full) : sent.full); shown(small, p ? blobOf(p.small) : sent.small);
      copies.hidden = o.kept || !(p || sent.small);
      full.alt = p ? 'The edited picture, as it will be published' : 'Picture sent with this profile';
      if(noteP){ noteP.textContent = p ? 'Edited. This is the picture that will be published.' : 'As the member sent it.'; noteP.className = 'small' + (p ? ' notice warn' : ''); open.textContent = p ? 'Edit again' : 'Edit picture'; }
    }
    var ready = Promise.all([get(o.path + 'photo_full'), o.files.photo_small ? get(o.path + 'photo_small') : null]).then(function(x){
      sent.full = x[0]; sent.small = x[1]; show(); return x[0];
    });
    ready.catch(function(e){ o.say(e.message, true); });
    var tpl = K.$('picture-editor');
    if(!o.waiting || !tpl) return null;
    noteP = el('p', 'As the member sent it.', 'small'); open = button('Edit picture', function(){
      if(!panel) return tool().then(function(){ st.editing = true; build(); }, function(e){ o.say(e.message, true); });
      st.editing = true;
      panel.hidden = false; ed.view(st.pending ? st.pending.view : {zoom: 1, x: 0, y: 0}); panel.querySelector('[data-crop]').focus();
    }, '', o.about);
    o.left.appendChild(noteP); o.left.appendChild(open);
    function close(){ panel.hidden = true; st.editing = false; show(); open.focus(); }
    function build(){
      panel = el('div', null, 'form-card picture-edit'); panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Edit the picture');
      panel.appendChild(el('h4', 'Edit the picture'));
      panel.appendChild(el('p', 'Press the arrows, drag the picture or use the arrow keys to move it inside the circle. Zoom goes up to 2 times, so the picture stays sharp. Back to the sent picture puts it back exactly as the member sent it. Nothing is saved until you approve.', 'small muted'));
      var frag = tpl.content.cloneNode(true), root = frag.querySelector('[data-avatar]'), zoom = root.querySelector('[data-zoom]');
      root.setAttribute('data-avatar', 'review-' + o.id); zoom.id = 'zoom-' + o.id; root.querySelector('.zoom label').htmlFor = zoom.id;
      if(o.about) [].forEach.call(root.querySelectorAll('button, input, [data-crop]'), function(e){ e.setAttribute('aria-describedby', o.about); });
      panel.appendChild(frag);
      var btns = el('div', null, 'btns'), cancel = button('Cancel', close);
      use = button('Use this picture', function(){
        var v = ed.view();
        if(v.zoom === 1 && v.x === 0 && v.y === 0){ st.pending = null; close(); o.say('The picture will be published as the member sent it.'); return null; }
        panel.inert = true; o.say('Preparing the picture\u2026');
        return ed.export().then(function(p){
          if(!p) throw new Error('The picture is not ready yet. Try again in a moment.');
          st.pending = {full: p.full, small: p.small, view: v}; panel.inert = false; close(); o.say('Picture edited. Check it, then approve when you are ready.');
        }).catch(function(e){ panel.inert = false; o.say(e.message || 'The picture could not be prepared.', true); });
      }, 'solid');
      use.disabled = true; btns.appendChild(use); btns.appendChild(cancel); panel.appendChild(btns);
      o.box.appendChild(panel);
      ed = window.AltioraAvatar.attach(root);
      ready.then(function(b){ ed.load(b, function(err){ if(!err){ use.disabled = false; if(st.pending) ed.view(st.pending.view); } }); }, function(){});
      panel.querySelector('[data-crop]').focus();
    }
    return {editing: function(){ return st.editing; }, pending: function(){ return st.pending ? {full: st.pending.full, small: st.pending.small} : null; }, focus: function(){ (use || open).focus(); }};
  }
  window.AltioraPicture = picture;
})();
