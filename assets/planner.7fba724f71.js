/* Start a local project (switched off by default): turns four choices into a printable one-page plan.
   Everything happens on this page; nothing is saved or sent. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent), form = document.getElementById('plan-form'), out = document.getElementById('plan');
  if(!form || !D.templates.length) return;
  function el(tag, text){ var e = document.createElement(tag); if(text) e.textContent = text; return e; }
  function list(items){ var ul = el('ul'); items.forEach(function(x){ ul.appendChild(el('li', x)); }); return ul; }
  form.addEventListener('submit', function(){
    var fd = new FormData(form), t = D.templates.filter(function(x){ return x.id === fd.get('issue'); })[0];
    if(!t) return;
    var hours = +fd.get('hours'), team = +fd.get('team'), money = fd.get('budget');
    var weeks = hours >= 6 ? t.weeks.short : hours >= 3 ? t.weeks.medium : t.weeks.long;
    out.innerHTML = '';
    var h = el('h2', 'Your plan: ' + t.title); h.className = 'h2'; out.appendChild(h);
    out.appendChild(el('p', t.goal));
    var s1 = el('section'); s1.appendChild(el('h3', 'In ' + weeks + ' weeks')); s1.appendChild(list(t.steps)); out.appendChild(s1);
    var s2 = el('section'); s2.appendChild(el('h3', team > 1 ? 'Who does what' : 'Doing it alone'));
    s2.appendChild(list(team > 1 ? t.roles : t.solo)); out.appendChild(s2);
    var s3 = el('section'); s3.appendChild(el('h3', 'Costs')); s3.appendChild(list(money === '0' ? t.zero_budget : t.zero_budget.concat(t.small_budget || []))); out.appendChild(s3);
    var s4 = el('section'); s4.appendChild(el('h3', 'Ask permission first')); s4.appendChild(list(t.permissions)); out.appendChild(s4);
    var s5 = el('section'); s5.appendChild(el('h3', 'How you will know it worked')); s5.appendChild(list(t.measures)); out.appendChild(s5);
    var b = el('button', 'Print or save as PDF'); b.type = 'button'; b.className = 'btn solid no-print'; b.style.marginTop = '24px';
    b.addEventListener('click', function(){ window.print(); }); out.appendChild(b);
    h.tabIndex = -1; h.focus();
  });
})();
