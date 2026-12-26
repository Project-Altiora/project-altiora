/* Picture editor for profile photos: choose or drop a picture, place it by dragging, with the buttons or
   with the keyboard, zoom, and see the round result straight away. The browser makes two square copies (512 and 128 pixels), as WebP
   where the browser can write it and JPEG otherwise. Only those copies are sent: never the original
   file, so its location and camera details never leave the device. */
(function(){
  var editors = {};
  var V = 720, MAXFILE = 15 * 1024 * 1024, TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  var WAYS = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]}, MOVE = 48, ZOOM = .2;
  window.AltioraAvatar = { all: function(){ return editors; }, attach: attach };

  function attach(root){
    var name = root.getAttribute('data-avatar');
    var drop = root.querySelector('[data-drop]'), edit = root.querySelector('[data-edit]'), input = drop ? drop.querySelector('input[type=file]') : null;
    var crop = root.querySelector('[data-crop]'), cv = crop.querySelector('canvas'), cx2 = cv.getContext('2d');
    var zoomEl = root.querySelector('[data-zoom]'), status = root.querySelector('[data-status]');
    var big = root.querySelector('.previews .big canvas'), tiny = root.querySelector('.previews .tiny canvas');
    var img = null, url = null, z = 1, ox = 0, oy = 0;
    var api = editors[name] = { error: '', export: function(){ return Promise.resolve(null); }, load: load, view: view };

    var told = root.querySelector('[data-told]');
    function say(t){ status.textContent = t; told.textContent = ''; }
    function tell(t){ told.textContent = t; }
    function base(){ return Math.max(V / img.naturalWidth, V / img.naturalHeight); }
    function room(){ var s = base() * z; return [Math.max(0, (img.naturalWidth * s - V) / 2), Math.max(0, (img.naturalHeight * s - V) / 2)]; }
    function clamp(){ var r = room(); ox = Math.max(-r[0], Math.min(r[0], ox)); oy = Math.max(-r[1], Math.min(r[1], oy)); }
    var moves = [].slice.call(root.querySelectorAll('[data-move]')), zooms = [].slice.call(root.querySelectorAll('[data-by]')), most = +zoomEl.max || 4;
    function way(b){ return WAYS[b.getAttribute('data-move')]; }
    function movable(b){ var w = way(b), r = room(); return w[0] ? r[0] - w[0] * ox > .5 : r[1] - w[1] * oy > .5; }
    function zoomable(b){ return +b.getAttribute('data-by') < 0 ? z > 1 : z < most; }
    function times(){ return z === 1 ? 'Not zoomed' : Math.round(z * 10) / 10 + ' times'; }
    function limits(){
      moves.forEach(function(b){ b.setAttribute('aria-disabled', !movable(b)); }); zooms.forEach(function(b){ b.setAttribute('aria-disabled', !zoomable(b)); });
      zoomEl.setAttribute('aria-valuetext', times());
    }
    function paint(ctx, size){
      var k = size / V, s = base() * z * k, w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, size / 2 + ox * k - w / 2, size / 2 + oy * k - h / 2, w, h);
    }
    var raf = 0;
    function draw(){
      if(raf) return;
      raf = requestAnimationFrame(function(){
        raf = 0; if(!img) return; clamp(); limits();
        paint(cx2, V); paint(big.getContext('2d'), big.width); paint(tiny.getContext('2d'), tiny.width);
      });
    }
    function setZoom(nz){ z = Math.max(1, Math.min(+zoomEl.max || 4, nz)); zoomEl.value = z; draw(); }
    function view(v){
      if(v && img){ ox = +v.x || 0; oy = +v.y || 0; setZoom(+v.zoom || 1); }
      if(img) clamp();
      return {zoom: z, x: ox, y: oy};
    }

    function load(file, done){
      done = done || function(){};
      function fail(t){ api.error = t; say(t); done(t); }
      api.error = '';
      if(!file) return;
      if(TYPES.indexOf(file.type) < 0){
        return fail(/heic|heif/i.test(file.type + file.name) ? 'This is an iPhone HEIC picture, which browsers cannot open. Choose a JPEG, PNG or WebP, or change the camera setting to "Most compatible".'
          : 'Only JPEG, PNG and WebP pictures can be used.');
      }
      if(file.size > MAXFILE) return fail('This picture is larger than 15 MB. Choose a smaller one.');
      say('Opening the picture\u2026');
      if(url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(file);
      var im = new Image();
      im.decoding = 'async';
      im.onload = function(){
        if(Math.min(im.naturalWidth, im.naturalHeight) < 128) return fail('This picture is too small. Choose one at least 128 pixels wide and tall.');
        img = im; z = 1; ox = 0; oy = 0; zoomEl.value = 1;
        if(drop) drop.hidden = true;
        edit.hidden = false;
        say(''); tell('Place the picture inside the circle: press the arrows or drag it. Plus and minus zoom in and out.');
        draw(); crop.focus();
        api.export = exportPics;
        done('');
      };
      im.onerror = function(){ fail('This picture could not be opened. It may be damaged. Try another one.'); };
      im.src = url;
    }

    function blob(size, type, q){
      return new Promise(function(res){
        var c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
        if(c.toBlob) c.toBlob(function(b){ res(b); }, type, q); else res(null);
      });
    }
    function b64(b){
      return new Promise(function(res, rej){ var r = new FileReader(); r.onload = function(){ res(String(r.result).split(',')[1]); }; r.onerror = rej; r.readAsDataURL(b); });
    }
    function encode(size, limit, wanted){
      /* WebP first; a browser that cannot write WebP returns PNG, so fall back to JPEG */
      function attempt(type, q){
        return blob(size, type, q).then(function(b){
          if(!b) throw new Error('This browser cannot prepare the picture.');
          if(type === 'image/webp' && b.type !== 'image/webp') return attempt('image/jpeg', .88);
          if(b.size > wanted && q > .5) return attempt(type, q - .12);
          if(b.size > limit) throw new Error('The picture could not be made small enough.');
          return b;
        });
      }
      return attempt('image/webp', .86).then(b64);
    }
    function exportPics(){
      if(!img) return Promise.resolve(null);
      return Promise.all([encode(512, 380000, 380000), encode(128, 56000, 7000)]).then(function(x){ return {full: x[0], small: x[1]}; });
    }

    /* choose, drop, change, remove */
    var change = root.querySelector('[data-change]'), remove = root.querySelector('[data-remove]');
    if(input) input.addEventListener('change', function(){ load(input.files[0]); input.value = ''; });
    if(drop){
      ['dragenter', 'dragover'].forEach(function(ev){ drop.addEventListener(ev, function(e){ e.preventDefault(); drop.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function(ev){ drop.addEventListener(ev, function(e){ e.preventDefault(); drop.classList.remove('over'); }); });
      drop.addEventListener('drop', function(e){ if(e.dataTransfer && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
    }
    if(change) change.addEventListener('click', function(){ input.click(); });
    if(remove) remove.addEventListener('click', function(){
      img = null; api.export = function(){ return Promise.resolve(null); }; api.error = '';
      edit.hidden = true; drop.hidden = false; say('Picture removed. Your current picture, if you have one, stays as it is.');
      drop.querySelector('label').focus();
    });
    root.querySelector('[data-reset]').addEventListener('click', function(){ z = 1; ox = 0; oy = 0; zoomEl.value = 1; draw(); crop.focus(); });
    zoomEl.addEventListener('input', function(){ setZoom(+zoomEl.value); });
    moves.forEach(function(b){ b.addEventListener('click', function(){
      if(!img) return; clamp();
      if(!movable(b)){ tell('The picture cannot move further that way.' + (z < most ? ' Zoom in to move it more.' : '')); return; }
      ox += way(b)[0] * MOVE; oy += way(b)[1] * MOVE; draw(); tell('Moved ' + b.getAttribute('data-move') + '.');
    }); });
    zooms.forEach(function(b){ b.addEventListener('click', function(){
      if(!img) return;
      var by = +b.getAttribute('data-by');
      if(!zoomable(b)){ tell(by < 0 ? 'The picture already fills the circle. It cannot get smaller.' : 'This is the closest the picture can be zoomed.'); return; }
      setZoom(Math.round((z + by * ZOOM) * 100) / 100); tell('Zoom: ' + times().toLowerCase() + '.');
    }); });

    /* drag with mouse, pen or finger; pinch with two fingers */
    var pts = {}, last = null, pinch = null;
    function scale(){ var r = crop.getBoundingClientRect(); return V / r.width; }
    crop.addEventListener('pointerdown', function(e){ pts[e.pointerId] = {x: e.clientX, y: e.clientY}; crop.setPointerCapture(e.pointerId); last = {x: e.clientX, y: e.clientY}; });
    crop.addEventListener('pointermove', function(e){
      if(!img || !pts[e.pointerId]) return;
      pts[e.pointerId] = {x: e.clientX, y: e.clientY};
      var ids = Object.keys(pts);
      if(ids.length >= 2){
        var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        if(pinch) setZoom(z * d / pinch); pinch = d; return;
      }
      var k = scale(); ox += (e.clientX - last.x) * k; oy += (e.clientY - last.y) * k; last = {x: e.clientX, y: e.clientY}; draw();
    });
    function up(e){ delete pts[e.pointerId]; pinch = null; var ids = Object.keys(pts); last = ids.length ? pts[ids[0]] : null; }
    crop.addEventListener('pointerup', up); crop.addEventListener('pointercancel', up);
    crop.addEventListener('wheel', function(e){ if(!img) return; e.preventDefault(); setZoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, {passive: false});
    crop.addEventListener('keydown', function(e){
      if(!img) return;
      var step = e.shiftKey ? 48 : 12, used = true;
      if(e.key === 'ArrowLeft') ox -= step; else if(e.key === 'ArrowRight') ox += step;
      else if(e.key === 'ArrowUp') oy -= step; else if(e.key === 'ArrowDown') oy += step;
      else if(e.key === '+' || e.key === '=') setZoom(z + .1); else if(e.key === '-' || e.key === '_') setZoom(z - .1);
      else if(e.key === '0') { z = 1; ox = 0; oy = 0; zoomEl.value = 1; }
      else used = false;
      if(used){ e.preventDefault(); draw(); }
    });
    return api;
  }

  [].forEach.call(document.querySelectorAll('[data-avatar]'), function(root){ attach(root); });
})();
