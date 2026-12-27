(function (root, hero) {
  if (!root.classList.contains('unlit')) return;
  var box = document.createElement('div'), hour = self.dawn = { sky: true, sea: true }, bar = document.querySelector('.bar');
  var ends = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'focusin', 'scroll'];
  function low() {
    var b = bar.querySelector('.hold').getBoundingClientRect();
    return b.height && (b.top + b.bottom) / 2;
  }
  function light(part, last) {
    if (!hour[part]) return;
    hour[part] = false;
    if (part === 'sky') delete root.dataset.top;
    if (last && !root.classList.contains('poured')) delete root.dataset.tone;
    dispatchEvent(new Event('dawn'));
  }
  function end(e) {
    if (hour.over) return;
    hour.over = true;
    ends.forEach(function (n) { removeEventListener(n, end, true); });
    root.classList.remove('unlit');
    box.classList.add('off');
    setTimeout(function () { box.remove(); }, e && e.type ? 140 : 0);
    light('sky');
    light('sea', true);
    dispatchEvent(new Event('dawn'));
  }
  function watch() {
    if (hour.over) return;
    var name = bar.querySelector('.brand').getBoundingClientRect(), pill = low();
    if (box.querySelector('.ink').getBoundingClientRect().bottom < (name.top + name.bottom) / 2 + (pill ? 0 : .15 * innerHeight)) light('sky', !pill);
    if (box.querySelector('.sea .veil').getBoundingClientRect().top > (pill || innerHeight) - .08 * innerHeight) light('sea', pill);
    requestAnimationFrame(watch);
  }
  function start() {
    if (hour.over || box.classList.contains('on')) return;
    box.classList.add('on');
    setTimeout(end, 1500);
    watch();
  }
  function soon() {
    requestAnimationFrame(function () { requestAnimationFrame(start); });
  }
  try {
    box.className = 'dawn';
    box.setAttribute('aria-hidden', 'true');
    box.innerHTML = '<div class="sky"><div class="veil"><i></i></div><b></b></div><div class="sea"><div class="veil"><i></i></div><b></b></div><div class="glow"></div><div class="ink"><div></div></div><div class="ink day"><div></div></div><div class="onward"></div>';
    box.querySelectorAll('.ink>div').forEach(function (e) {
      e.append(hero.querySelector('.words').cloneNode(true));
      e.querySelector('h1').removeAttribute('id');
    });
    box.lastChild.append(hero.querySelector('.onward svg').cloneNode(true));
    hero.append(box);
    box.querySelector('.ink').addEventListener('animationend', function (e) { if (e.target === e.currentTarget) end(); });
    ends.forEach(function (n) { addEventListener(n, end, { capture: true, passive: true }); });
    hero.querySelector('.still img').decode().then(soon, soon);
    setTimeout(soon, 1200);
  } catch (e) {
    end();
  }
})(document.documentElement, document.currentScript.parentNode);
