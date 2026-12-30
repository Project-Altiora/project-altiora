/* Find opportunities and Volunteer.
   The cards are already in the page, so the list works without this script.
   This script filters, sorts, explains why each card shows, keeps the filters in the address
   (never the age or the country), and keeps a shortlist in this browser only. */
(function(){
  var S = window.AltioraSearch, DL = window.AltioraDeadline, plate = document.querySelector('.chart'), chart = plate && plate.stars, D = JSON.parse(document.getElementById('page-data').textContent);
  var form = document.getElementById('filters'), cardsBox = document.getElementById('cards');
  if(!form || !cardsBox) return;
  var byId = {}; D.opps.forEach(function(o){
    var card = document.getElementById('o-' + o.id), said = function(s){ return card.querySelector(s).textContent; }, facts = card.querySelectorAll('.facts-row>span');
    byId[o.id] = o;
    o.title = said('h3'); o.provider = said('.by'); o.summary = said('.sum');
    ['who', 'age', 'where', 'cost', 'deadline'].forEach(function(k, i){ o[k] = facts[i].textContent.slice(facts[i].querySelector('b').textContent.length).trim(); });
    o.interests = o.interests || []; o.location = o.location || [];
  });
  D.countries = [].slice.call(form.live.options, 1).map(function(c){ return {code:c.value, name:c.textContent, aliases:D.aliases[c.value] || []}; });
  var bar = document.querySelector('.bar'), was = scrollY;
  if(window.ResizeObserver) (function(){
    var at = null, tray = document.getElementById('tray');
    function top(){ return Math.round(bar.getBoundingClientRect().bottom) + 24; }
    function floor(){ return (tray.hidden ? innerHeight : tray.getBoundingClientRect().top) - 16; }
    function shift(by){
      var high = top(), low = Math.min(high, floor() - form.offsetHeight), next = Math.max(low, Math.min(high, (at === null ? high : at) + by));
      if(next !== at) form.style.top = (at = next) + 'px';
    }
    function place(){ var by = was - scrollY; was = scrollY; shift(by); }
    form.addEventListener('focusin', function(e){
      var r = e.target.getBoundingClientRect(), over = top() - r.top, under = r.bottom - floor();
      if(getComputedStyle(form).position === 'sticky' && (over > 0 || under > 0)) shift(over > 0 ? over : -under);
    });
    new ResizeObserver(place).observe(form);
    hear(window, 'scroll', place, {passive:true});
    hear(window, 'resize', place);
  })();
  var cards = [].slice.call(cardsBox.querySelectorAll('.opp'));
  var $ = function(id){ return document.getElementById(id); };
  var echo = $('echo'), countEl = $('count'), emptyEl = $('empty'), suggestEl = $('suggest'), sortEl = $('sort');
  var countryName = {}; D.countries.forEach(function(c){ countryName[c.code] = c.name; });
  var STATUS_LABEL = {open:'Open now', rolling:'Open all year', upcoming:'Opens soon', closed:'Closed', unconfirmed:'Dates not announced'};
  var STATUS_TONE = {open:'ok', rolling:'ok', upcoming:'warn', closed:'bad', unconfirmed:'warn'};
  var ORDER = {open:0, rolling:1, upcoming:2, unconfirmed:3, closed:4};

  /* ---- storage that never breaks the page ---- */
  var store = (function(){
    /* nothing is written until the visitor presses Save (the cookies page says so) */
    var mem = {}, me = {
      ok: true,
      get: function(k){ var s = mem[k]; try { if(s === undefined) s = localStorage.getItem(k); } catch(e) { me.ok = false; } try { return JSON.parse(s || 'null'); } catch(e) { return null; } },
      set: function(k, v){ var s = JSON.stringify(v); try { localStorage.setItem(k, s); delete mem[k]; me.ok = true; } catch(e) { me.ok = false; mem[k] = s; } },
      del: function(k){ delete mem[k]; try { localStorage.removeItem(k); } catch(e) {} }
    };
    return me;
  })();
  var KEY = 'altiora-saved';
  var saved = (store.get(KEY) || []).filter(function(id){ return byId[id]; });
  var compare = [];
  var showOnly = null; /* 'saved' when the visitor asks to see only saved listings */

  /* ---- status worked out again in the browser, so a page built days ago stays right ---- */
  var now = Date.now();
  function facts(o){ return {deadline_utc: o.derived.deadline_utc, opens_utc: o.derived.opens_utc, rolling: o.rolling, opens: o.opens}; }
  D.opps.forEach(function(o){ o.status = DL.status(facts(o), now); var c = D.deadlines && DL.countdown(facts(o), now); o.soon = !!(c && c.soon); });
  cards.forEach(function(card){
    var o = byId[card.getAttribute('data-id')], b = card.querySelector('[data-status-badge]');
    if(!o) return;
    if(D.deadlines){ DL.paint(card.querySelector('.opp-top'), facts(o), now, true); return; }
    if(b && o.status !== o.derived.status){ b.textContent = T(STATUS_LABEL[o.status]); b.className = 'badge ' + STATUS_TONE[o.status]; }
  });

  if(chart) [].forEach.call(document.querySelectorAll('.star'), function(star){
    var o = byId[star.getAttribute('data-star')];
    if(o && o.status !== o.derived.status) star.querySelector('[data-star-status]').textContent = T(STATUS_LABEL[o.status]);
  });

  /* ---- read and write the filters ---- */
  function whole(v){ return parseInt(String(v || '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function(c){ return c.charCodeAt(0) & 15; }), 10) || null; }
  function read(){
    var fd = new FormData(form);
    return { q: (fd.get('q') || '').trim(), live: fd.get('live') || '', age: whole(fd.get('age')),
      where: fd.get('where') || '', language: fd.get('language') || '', type: fd.getAll('type'), cost: fd.getAll('cost'), open: !!fd.get('open'),
      sort: sortEl ? sortEl.value : '' };
  }
  var field = $('q');
  function write(st){
    field.value = st.q || ''; form.live.value = st.live || ''; form.age.value = st.age || '';
    [].forEach.call(form.querySelectorAll('[name=where]'), function(r){ r.checked = r.value === (st.where || ''); });
    [].forEach.call(form.querySelectorAll('[name=type]'), function(c){ c.checked = st.type.indexOf(c.value) > -1; });
    [].forEach.call(form.querySelectorAll('[name=cost]'), function(c){ c.checked = st.cost.indexOf(c.value) > -1; });
    if(D.languages) form.elements.language.value = st.language || '';
    form.elements.open.checked = !!st.open; if(sortEl) sortEl.value = st.sort || '';
  }
  function fromUrl(){
    var p = new URLSearchParams(location.search), own = new URLSearchParams(location.hash.slice(1)), had = read();
    var st = { q: p.get('q') || '', live: p.get('live') || own.get('live') || had.live, age: whole(p.get('age') || own.get('age')) || had.age, where: p.get('where') || '',
      language: D.languages && D.languages[p.get('language')] ? p.get('language') : '',
      type: p.getAll('type'), cost: p.getAll('cost'), open: p.get('open') === '1', sort: p.get('sort') || '' };
    if(D.mode === 'volunteer') st.type = ['volunteering'];
    if(st.live && !countryName[st.live]) st.live = '';
    return st;
  }
  function address(st, own){
    var p = new URLSearchParams(location.search), hash = /[#&](live|age)=/.test(location.hash) ? '' : location.hash, mine = new URLSearchParams();
    ['q','live','age','where','language','type','cost','open','sort'].forEach(function(k){p.delete(k)});
    if(st.q) p.set('q', st.q);
    if(own){ if(st.live) mine.set('live', st.live); if(st.age) mine.set('age', st.age); hash = '#' + mine; }
    if(st.where) p.set('where', st.where); if(st.language) p.set('language', st.language); st.type.forEach(function(t){ p.append('type', t); });
    st.cost.forEach(function(c){ p.append('cost', c); }); if(st.open) p.set('open', '1'); if(st.sort) p.set('sort', st.sort);
    var s = p.toString();
    return location.pathname + (s ? '?' + s : '') + hash;
  }
  var own = location.pathname;
  function toUrl(st){
    if(location.pathname === own) try { history.replaceState(history.state, '', address(st)); } catch(e) {}
    $('own-link').hidden = !(st.age || st.live); $('own-text').hidden = true; $('own-said').textContent = '';
    if(st.age || st.live) $('own-copy').textContent = st.age && st.live ? T('Copy a link with your age and country') : st.age ? T('Copy a link with your age') : T('Copy a link with your country');
  }
  $('own-copy').addEventListener('click', function(){
    var url = location.origin + address(read(), true), box = $('own-text');
    function done(ok){
      box.hidden = ok; $('own-said').textContent = ok ? T('Copied') : T('Select the text and copy it');
      if(!ok){ box.value = url; box.focus(); box.select(); }
    }
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function(){ done(true); }, function(){ done(false); }); else done(false);
  });

  /* ---- one listing against the filters: a yes or no, the reasons it fits, and what stopped it ---- */
  function test(o, st, words){
    var why = [], fail = [];
    if(words.rest.length){
      var text = [o.title, o.provider, o.summary, o.type, o.interests.join(' '), o.where, o.who, o.search].join(' ');
      if(S.matches(text, words.rest)) why.push(T('matches {}', '\u201c' + words.rest.join(' ') + '\u201d')); else fail.push('q');
    }
    if(st.type.length){ if(st.type.indexOf(o.type) > -1) why.push(o.type === 'volunteering' ? T('a volunteering role') : T('the kind you chose')); else fail.push('type'); }
    if(st.age){
      var lo = o.age_min, hi = o.age_max;
      if((lo && st.age < lo) || (hi && st.age > hi)) fail.push('age');
      else if(lo || hi) why.push(T('fits age {}', st.age));
      else why.push(T('no age limit stated, so check the official page'));
    }
    if(st.live){
      var r = o.residence || {};
      if(r.mode === 'list' && r.countries.indexOf(st.live) < 0) fail.push('live');
      else if(r.mode === 'list') why.push(T('open to people living in {}', countryName[st.live]));
      else if(r.mode === 'any') why.push(T('open to people living anywhere'));
      else why.push(T('where you must live is not stated, so check'));
    }
    if(st.where === 'online'){ if(o.format === 'online') why.push(T('online')); else fail.push('where'); }
    if(st.where === 'near'){
      if(!st.live) {} else if(o.location.indexOf(st.live) > -1 || o.format === 'online') why.push(o.format === 'online' ? T('online, so you can join from {}', countryName[st.live]) : T('takes place in {}', countryName[st.live]));
      else fail.push('where');
    }
    if(st.language){ if(o.languages.indexOf(st.language) > -1) why.push(T('run in {}', D.languages[st.language])); else fail.push('language'); }
    var d = o.derived;
    st.cost.forEach(function(c){
      if(c === 'free'){ if(d.no_required_spending) why.push(T('no costs')); else fail.push('cost'); }
      if(c === 'noappfee'){ if(d.no_application_fee) why.push(T('free to apply')); else fail.push('cost'); }
      if(c === 'waiver'){ if(['yes','conditional'].indexOf(d.fee_waiver) > -1) why.push(T('offers a fee waiver')); else fail.push('cost'); }
      if(c === 'funded'){ if(d.fully_funded) why.push(T('fully funded')); else fail.push('cost'); }
    });
    if(st.open){ if(o.status === 'open' || o.status === 'rolling') why.push(o.status === 'rolling' ? T('open all year') : T('open now')); else fail.push('open'); }
    if(showOnly === 'saved' && saved.indexOf(o.id) < 0) fail.push('saved');
    return { ok: !fail.length, why: why, fail: fail };
  }

  var lastState = null, laid = cards.map(function(c){ return c.getAttribute('data-id'); }).join(), placed = laid, said = '';
  var rules = $('reader'), wave = $('tide'), owed = false;
  var UNSAID = {kinds: [], costs: [], place: null, rest: [], minus: {costs: '', kinds: ''}, unread: false};
  function understood(q){ return q ? S && S.understand(q, D.countries) : UNSAID; }
  function sift(){
    var st = read(); lastState = st;
    var words = understood(st.q);
    if(!words) return null;
    if(S) S.needNow($('now'), !!st.q && S.urgent(st.q), words.place);
    /* words that name a kind or a cost act like the boxes, without ticking them */
    var eff = JSON.parse(JSON.stringify(st));
    words.kinds.forEach(function(k){ if(eff.type.indexOf(k) < 0) eff.type.push(k); });
    words.costs.forEach(function(c){ if(eff.cost.indexOf(c) < 0) eff.cost.push(c); });
    if(words.kinds.length && st.type.length) eff.type = st.type.concat(words.kinds);
    var failCounts = {};
    D.opps.forEach(function(o){
      var r = test(o, eff, words); o._r = r;
      if(!r.ok) r.fail.forEach(function(f){ failCounts[f] = (failCounts[f] || 0) + 1; });
    });
    /* in volunteer mode, only volunteering cards are in the page */
    var inPage = {}; cards.forEach(function(c){ inPage[c.getAttribute('data-id')] = c; });
    var sort = st.sort, all = D.opps.filter(function(o){ return inPage[o.id]; });
    all.sort(function(a, b){
      if(sort === 'az') return a.title.localeCompare(b.title);
      if(sort === 'deadline'){
        var x = a.derived.deadline_utc && a.status !== 'closed' ? Date.parse(a.derived.deadline_utc) : Infinity;
        var y = b.derived.deadline_utc && b.status !== 'closed' ? Date.parse(b.derived.deadline_utc) : Infinity;
        return x - y || a.title.localeCompare(b.title);
      }
      if(D.deadlines && a.status === b.status){
        var key = a.status === 'open' ? 'deadline_utc' : a.status === 'upcoming' ? 'opens_utc' : null;
        if(key && a.derived[key] && b.derived[key]) return Date.parse(a.derived[key]) - Date.parse(b.derived[key]) || a.title.localeCompare(b.title);
      }
      return ORDER[a.status] - ORDER[b.status] || a.title.localeCompare(b.title);
    });
    var total = cards.length, shown = all.filter(function(o){ return o._r.ok; });
    countEl.textContent = shown.length === total ? T(total === 1 ? '{} listing' : '{} listings', total)
      : T(total === 1 ? '{} of {} listing' : '{} of {} listings', shown.length, total);
    if(chart){
      var sought = shown.length < total || st.q || st.live || st.age || st.where || st.language || st.type.length || st.cost.length || st.open;
      chart.show(sought ? new Set(shown.map(function(o){ return o.id; })) : null, total);
      echo.hidden = !sought; echo.firstChild.textContent = countEl.textContent;
    }
    return {st: st, words: words, all: all, shown: shown, inPage: inPage, fails: failCounts, total: total};
  }

  function ids(list){ return list.map(function(o){ return o.id; }).join(); }
  function lay(f, still){
    var order = ids(f.shown), rank = ids(f.all), whys = f.shown.map(function(o){ return o._r.why.length ? T('Shown because it is {}.', o._r.why.join(T(', '))) : ''; });
    var fresh = order + '|' + whys.join('|');
    function turn(){
      if(rank !== placed) f.all.forEach(function(o){ cardsBox.appendChild(f.inPage[o.id]); });
      if(order !== laid) f.all.forEach(function(o){ var c = f.inPage[o.id]; if(c.hidden === o._r.ok) c.hidden = !o._r.ok; });
      f.shown.forEach(function(o, i){
        var w = f.inPage[o.id].querySelector('[data-why]');
        if(w.textContent !== whys[i]) w.textContent = whys[i];
      });
      placed = rank; laid = order; said = fresh;
      if(D.languages) silent(f.st, f.inPage);
      place(f.words, f.st);
      empty(f.shown.length, f.fails, f.st, f.total, f.words.unread);
    }
    if(still) turn();
    else if(fresh === said || !cardsBox.tide) steady(turn);
    else cardsBox.tide.sift(function(){ steady(turn); });
    if(D.mode !== 'volunteer') window.altioraList = f.shown.map(function(o){ return [o.id, o.title, o.provider]; });
    toUrl(f.st);
    syncButtons();
  }
  function apply(still){
    clearTimeout(timer);
    var f = sift();
    owed = !f;
    if(f) return lay(f, still === true);
    learn(still === true);
    toUrl(lastState);
    syncButtons();
  }
  function bring(box, done){
    var left = [].map.call(box.content.querySelectorAll('script'), function(s){ return s.getAttribute('src'); });
    if(box.asked || Date.now() - (box.last || 0) < 1000) return;
    box.asked = true; box.last = Date.now();
    (function next(){
      if(!left.length) return done && done();
      var s = document.createElement('script');
      s.onload = next;
      s.onerror = function(){
        s.remove(); box.asked = false; box.lost = (box.lost || 0) + 1;
        if(done && box.lost < 4) setTimeout(function(){ bring(box, done); }, 1200);
      };
      s.src = left.shift();
      document.body.appendChild(s);
    })();
  }
  function learn(still){
    if(!S) bring(rules, function(){ S = window.AltioraSearch; if(rules.isConnected && read().q) apply(still); });
  }
  hear(document, 'page', function(){ if(owed) apply(true); });

  function steady(change){
    var wide = !narrow(), row = wide ? sheet.parentNode : $('found'), under = Math.max(0, bar.getBoundingClientRect().bottom) + 24, place = wide ? form.getBoundingClientRect().top : under;
    change(); size();
    if(wide && under - place > .5) sheet.parentNode.style.setProperty('--spare', under - place + 'px'); else sheet.parentNode.style.removeProperty('--spare');
    var by = row.getBoundingClientRect().top - place;
    if(by < -.5) scrollBy({top: by, behavior: 'instant'});
    was = scrollY;
  }

  function silent(st, inPage){
    var n = D.opps.filter(function(o){ return st.language && inPage[o.id] && !o.languages.length && o._r.fail.length === 1; }).length, note = $('language-note');
    note.hidden = !n;
    note.textContent = n === 1 ? T('1 more listing fits but does not say which language it runs in.') : n ? T('{} more listings fit but do not say which language they run in.', n) : '';
  }

  /* ---- a place typed into the search box: offer it as where they live, never assume ---- */
  function place(words, st){
    suggestEl.innerHTML = ''; suggestEl.hidden = true;
    if(words.place && st.live !== words.place.code){
      var p = document.createElement('p'); p.className = 'notice';
      p.appendChild(document.createTextNode(T('Do you live in {}?', words.place.name) + ' '));
      var b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn';
      b.textContent = T('Yes, show what I can apply for from {}', words.place.name);
      b.addEventListener('click', function(){
        form.live.value = words.place.code;
        field.value = words.without; apply(); form.live.focus();
      });
      p.appendChild(b);
      var small = document.createElement('span'); small.className = 'small muted';
      small.textContent = ' ' + T('Listings in or about {} are still shown. We never treat where you live as your citizenship.', words.place.name);
      p.appendChild(small);
      suggestEl.appendChild(p); suggestEl.hidden = false;
    }
  }

  /* ---- nothing matched: say which filter emptied the list and offer one-tap ways out ---- */
  var LABEL = { q: T('Remove your search words'), type: T('Remove the kind of listing'), age: T('Remove your age'), live: T('Remove where you live'), where: T('Remove where it happens'), language: T('Remove the language'), cost: T('Remove the cost filters'), open: T('Remove \u201copen now\u201d'), saved: T('Remove saved only') };
  function empty(n, failCounts, st, total, unread){
    emptyEl.innerHTML = ''; emptyEl.hidden = n > 0;
    if(n > 0 || !total){ emptyEl.hidden = true; return; }
    var h = document.createElement('h3');
    h.textContent = total ? T('Nothing matches all of those.') : T('No listings are published yet.');
    emptyEl.appendChild(h);
    var p = document.createElement('p');
    p.textContent = T('Try removing one filter. These would bring listings back:'); emptyEl.appendChild(p);
    if(unread || (st.q && document.documentElement.lang !== 'en')){
      var ar = document.createElement('p'); ar.className = 'notice';
      ar.textContent = T('Listings are written in English for now, so search in English, for example "scholarship", "volunteering" or "Egypt".');
      emptyEl.insertBefore(ar, p);
    }
    var row = document.createElement('div'); row.className = 'btns';
    ['q','cost','open','where','language','type','age','live','saved'].forEach(function(k){
      if(!failCounts[k]) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn small';
      b.textContent = LABEL[k];
      b.addEventListener('click', function(){ relax(k); });
      row.appendChild(b);
    });
    var all = document.createElement('button'); all.type = 'button'; all.className = 'btn small dark'; all.textContent = T('Show everything');
    all.addEventListener('click', function(){ showOnly = null; write({q:'',live:'',age:null,where:'',type:D.mode==='volunteer'?['volunteering']:[],cost:[],open:false,sort:''}); apply(); countEl.focus({preventScroll:true}); });
    row.appendChild(all); emptyEl.appendChild(row);
    if(D.directories){
      var more = document.createElement('p'); more.className = 'small';
      more.innerHTML = '<a href="' + D.prefix + 'help/#directories">' + T('See the official directories') + '</a>';
      emptyEl.appendChild(more);
    }
  }
  function relax(k){
    var st = read(), left = (understood(st.q) || UNSAID).minus;
    if(k === 'q') st.q = ''; if(k === 'cost'){ st.cost = []; st.q = left.costs; } if(k === 'open') st.open = false; if(k === 'where') st.where = ''; if(k === 'language') st.language = '';
    if(k === 'type'){ st.type = []; st.q = left.kinds; } if(k === 'age') st.age = null; if(k === 'live') st.live = ''; if(k === 'saved') showOnly = null;
    write(st); apply(); countEl.focus({preventScroll:true});
  }

  /* ---- save and compare ---- */
  function press(b, on, words){
    if(!b || b.getAttribute('aria-pressed') === String(on)) return;
    b.setAttribute('aria-pressed', on); b.textContent = words[+on];
  }
  function syncButtons(){
    cards.forEach(function(c){
      var id = c.getAttribute('data-id');
      press(c.querySelector('[data-save]'), saved.indexOf(id) > -1, [T('Save'), T('Saved')]);
      press(c.querySelector('[data-compare]'), compare.indexOf(id) > -1, [T('Compare'), T('In compare')]);
    });
    var t = $('tray-text');
    var bits = [], ahead = savedAhead();
    if(saved.length) bits.push(T('{} saved', saved.length));
    if(D.deadlines && saved.length){
      var soon = ahead.filter(function(o){ return o.soon; }).length;
      bits.push(soon === 1 ? T('1 closes within {} days', DL.SOON_DAYS) : T('{} close within {} days', soon, DL.SOON_DAYS));
    }
    if(compare.length) bits.push(T(compare.length < 2 ? '{} to compare (pick one more)' : '{} to compare', compare.length));
    tray.inert = !bits.length;
    raise(bits.length > 0);
    if(!bits.length) return;
    t.textContent = bits.join(' \u00b7 ') + (store.ok ? '' : ' ' + T('(this browser blocks saving, so the list goes when you leave)'));
    $('show-saved').hidden = !saved.length; $('clear-saved').hidden = !saved.length;
    $('show-saved').textContent = showOnly === 'saved' ? T('Show all') : T('Show saved');
    $('show-compare').hidden = compare.length < 2;
    if(D.deadlines) $('saved-ics').hidden = !ahead.length;
  }
  var tray = $('tray'), glass = null, up = false;
  function pane(){
    var b = tray.getBoundingClientRect(), full = {x:0, y:0, w:b.width, h:b.height};
    return {full:full, parts:[full], from:{x:b.width/2 - 34, y:b.height/2 - 17, w:68, h:34}};
  }
  function lens(from){
    if(!window.altioraGlass || !up) return;
    if(!glass) glass = altioraGlass(tray, {lazy:true, plan:pane, words:[$('tray-text')].concat([].slice.call(tray.querySelectorAll('button'))), step:function(){
      tray.style.setProperty('--shown', Math.max(0, glass.shown*1.6 - .6).toFixed(3));
    }});
    glass.set(from); glass.begin(); glass.form(true);
  }
  function raise(on){
    if(on === up) return;
    up = on;
    if(on){
      if(tray.hidden){ tray.hidden = false; lens(0); }
      else glass.form(true);
    } else if(glass && glass.lens) glass.form(false, function(){ tray.hidden = true; glass.rest(); });
    else tray.hidden = true;
  }
  ['glass', 'page'].forEach(function(n){ hear(document, n, function(){ lens(1); }); });
  hear(document, 'leave', function(){ if(glass) glass.rest(); });
  if(leaf.signal) leaf.signal.addEventListener('abort', function(){ if(glass) glass.end(); });
  function savedAhead(){
    return saved.map(function(id){ return byId[id]; }).filter(function(o){ return o && o.derived.deadline_utc && (o.status === 'open' || o.status === 'upcoming'); });
  }
  if(D.deadlines) $('saved-ics').addEventListener('click', function(){
    var list = savedAhead().map(function(o){ return {id: o.id, title: o.title, apply_url: o.apply_url, deadline_utc: o.derived.deadline_utc}; });
    DL.download(DL.calendar(list, Date.now()), 'altiora-saved-deadlines.ics');
  });
  cardsBox.addEventListener('click', function(e){
    var s = e.target.closest('[data-save]'), m = e.target.closest('[data-compare]');
    if(s){ var id = s.getAttribute('data-save'), i = saved.indexOf(id); if(i > -1) saved.splice(i, 1); else saved.push(id); store.set(KEY, saved); syncButtons(); }
    if(m){ var id2 = m.getAttribute('data-compare'), j = compare.indexOf(id2);
      if(j > -1) compare.splice(j, 1); else { if(compare.length >= 3) compare.shift(); compare.push(id2); }
      syncButtons(); }
  });
  $('show-saved').addEventListener('click', function(){ showOnly = showOnly === 'saved' ? null : 'saved'; apply(); });
  $('clear-saved').addEventListener('click', function(){ saved = []; store.del(KEY); showOnly = null; apply(); });
  $('forget').addEventListener('click', function(){
    saved = []; compare = []; store.del(KEY); showOnly = null; apply();
    this.textContent = T('Deleted. Nothing from this site is stored in this browser now.');
  });
  var box = $('compare-box');
  $('show-compare').addEventListener('click', function(){
    var rows = [[T('Kind'), function(o){ return T(o.type.charAt(0).toUpperCase() + o.type.slice(1)); }], [T('Status'), function(o){ return T(STATUS_LABEL[o.status]); }],
      [T('Deadline'), function(o){ return o.deadline; }], [T('Who'), function(o){ return o.who; }], [T('Age'), function(o){ return o.age; }],
      [T('Where'), function(o){ return o.where; }], [T('Cost'), function(o){ return o.cost; }],
      [T('Funding'), function(o){ return T(o.derived.fully_funded ? 'Fully funded' : (o.funding ? o.funding.charAt(0).toUpperCase() + o.funding.slice(1) : 'Not stated')); }]];
    var list = compare.map(function(id){ return byId[id]; });
    var t = document.createElement('table'), thead = t.createTHead().insertRow(), th0 = document.createElement('th');
    th0.scope = 'col'; th0.textContent = ''; thead.appendChild(th0);
    list.forEach(function(o){ var th = document.createElement('th'); th.scope = 'col'; var a = document.createElement('a'); a.href = D.prefix + 'opportunities/' + o.id + '/'; a.textContent = o.title; th.appendChild(a); thead.appendChild(th); });
    var tb = t.createTBody();
    rows.forEach(function(r){ var tr = tb.insertRow(), th = document.createElement('th'); th.scope = 'row'; th.textContent = r[0]; tr.appendChild(th);
      list.forEach(function(o){ tr.insertCell().textContent = r[1](o); }); });
    var wrap = $('compare-table'); wrap.innerHTML = ''; wrap.appendChild(t);
    if(box.showModal) box.showModal(); else box.setAttribute('open', '');
    $('compare-close').focus();
  });
  $('compare-close').addEventListener('click', function(){ if(box.close) box.close(); else box.removeAttribute('open'); $('show-compare').focus(); });

  var tog = $('filters-toggle'), sheet = tog.closest('.finder>div');
  function narrow(){ return window.matchMedia('(max-width:960px)').matches; }
  function size(){
    var high = sheet.offsetHeight + 'px', peek = Math.max(tog.offsetTop + tog.offsetHeight, countEl.offsetTop + countEl.offsetHeight) + 12 + 'px';
    sheet.parentNode.style.setProperty('--high', high); sheet.style.setProperty('--high', high); sheet.style.setProperty('--peek', peek);
  }
  if(narrow()) form.classList.add('closed');
  if(window.ResizeObserver) new ResizeObserver(size).observe(sheet);
  sheet.addEventListener('focusin', function(e){
    var under = e.target.getBoundingClientRect().bottom - innerHeight + 84, f = form.getBoundingClientRect();
    if(narrow() && !form.classList.contains('closed') && !tog.contains(e.target) && under > 0) scrollBy({top: Math.max(0, f.bottom - sheet.getBoundingClientRect().top) + under, behavior: 'instant'});
  });
  tog.addEventListener('click', function(e){
    var open = form.classList.contains('closed'), place = open ? 24 : Math.max(24, form.getBoundingClientRect().top);
    function turn(){
      form.classList.toggle('closed', !open);
      tog.setAttribute('aria-expanded', open); tog.textContent = open ? T('Hide filters') : T('More filters');
      size();
      scrollBy({top: (form.offsetHeight ? form : $('found')).getBoundingClientRect().top - place, behavior: 'instant'});
    }
    if(cardsBox.tide) cardsBox.tide.sift(turn, open); else turn();
    if(open) form.live.focus({preventScroll:true, focusVisible:!e.detail});
  });

  /* ---- events ---- */
  var timer;
  function soon(e){
    if(!/^(q|age)$/.test(e.target.name)) return;
    var f = sift();
    clearTimeout(timer);
    owed = !f;
    if(f) timer = setTimeout(function(){ lay(f); }, 180); else learn();
  }
  ['pointerover', 'focusin'].forEach(function(n){ field.addEventListener(n, function(){ learn(); }); });
  form.addEventListener('input', soon);
  if(!form.contains(field)) field.addEventListener('input', soon);
  form.addEventListener('change', function(e){ if(e.target.type === 'search' || e.target.type === 'text') return; apply(); });
  function reach(){
    sheet.style.position = 'static';
    $('found').scrollIntoView();
    sheet.style.position = '';
    countEl.focus({preventScroll:true});
  }
  form.addEventListener('submit', function(e){ e.preventDefault(); clearTimeout(timer); apply(); if(chart) reach(); });
  if(echo) echo.addEventListener('click', function(e){ if(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); reach(); });
  form.addEventListener('reset', function(e){
    e.preventDefault(); showOnly = null;
    write({q:'', live:'', age:null, where:'', type: D.mode === 'volunteer' ? ['volunteering'] : [], cost:[], open:false, sort:''}); apply();
  });
  if(sortEl) sortEl.addEventListener('change', function(){ apply(); });
  function restore(){
    clearTimeout(timer);
    write(fromUrl());
    apply(true);
  }
  hear(window, 'popstate', restore);
  hear(window, 'pageshow', function(e){
    var st = read();
    if(e.persisted) restore(); else if(st.live !== lastState.live || st.age !== lastState.age) apply();
  });
  restore();

  var near = false;
  function ready(){ if(window.altioraHand && near && wave.isConnected) bring(wave); }
  function close(){ near = true; ready(); }
  hear(document, 'hand', ready);
  field.addEventListener('focusin', close);
  ['pointerover', 'focusin'].forEach(function(n){ sheet.parentNode.addEventListener(n, close); });
  if(window.IntersectionObserver && !window.matchMedia('(hover:hover)').matches) new IntersectionObserver(function(seen){ if(seen.some(function(e){ return e.isIntersecting; })) close(); }, {rootMargin: '0px 0px 40% 0px'}).observe($('found'));
})();
