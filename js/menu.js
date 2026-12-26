/* The mark in the corner is the menu. Near the pointer it wakes like any other mark. Pressed, it
   opens along its visor: the top of the head stays where it is, the bottom drops, and four rows sit
   between the two. The page also tells the mark which ground it is over, so it changes colour with it. */
(function () {
  'use strict';
  var nav = document.getElementById('nav');
  if (!nav) return;
  var btn = nav.querySelector('button'), ul = nav.querySelector('ul'), svg = nav.querySelector('svg');
  var seal = new K.Seal(svg), mind = new K.Mind(), open = false, k = 0, rows = 0, openedAt = 0;

  function measure() {
    var tall = 0;
    [].forEach.call(ul.children, function (li) { tall += li.offsetHeight; });   // a row that is switched off has no height
    rows = tall ? tall + 12 : 0;
    nav.style.setProperty('--h', rows + 'px');
  }
  function set(on) {
    if (on) measure();
    open = on;
    nav.classList.toggle('open', on);
    document.body.classList.toggle('menu-open', on);
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    openedAt = window.scrollY;
    K.cue('tick', { rate: on ? 1 : 0.8 });
    aside();
  }
  btn.addEventListener('click', function () { set(!open); });
  ul.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { set(false); btn.focus(); } });
  window.addEventListener('pointerdown', function (e) { if (open && !nav.contains(e.target)) set(false); });
  nav.addEventListener('focusout', function (e) { if (e.relatedTarget && !nav.contains(e.relatedTarget)) set(false); });
  window.addEventListener('resize', measure);
  K.onLang(measure);

  function ease(from, to, rate, dt) { return Math.abs(to - from) < 0.001 ? to : from + (to - from) * Math.min(1, dt * rate); }
  K.frame(nav, function (t, dt) {
    var calm = K.calm(), r = svg.getBoundingClientRect(), w = Math.max(1, r.width), x = r.left + w / 2, y = r.top + w / 2;
    var sees = open || (!calm && K.sees(x, y, Math.max(260, w * 6), nav));
    mind.step(dt, sees, K.mouse.here ? (K.mouse.x - x) / w : 0, open || !K.mouse.here ? 0 : (K.mouse.y - y) / w);
    if (calm) mind.turn = open ? 1 : 0;
    // it opens once it is a head, and shuts faster than it opens
    var want = open && mind.turn > 0.85 ? 1 : 0;
    k = calm ? want : ease(k, want, want ? 11 : 17, dt);
    nav.style.setProperty('--k', k.toFixed(4));
    nav.classList.toggle('shown', k > 0.01);
    seal.turn = mind.turn; seal.look = mind.look; seal.blink = mind.blink;
    seal.pitch = mind.pitch * (1 - k); seal.tilt = mind.tilt * (1 - k);
    seal.split = k * rows * 240 / w;
    seal.live(mind.live);
    seal.draw();
  });

  // The mark and the two words opposite it stay put while the page moves under them. Whatever passes
  // beneath one of them, a heading, a picture or a row of the poster, it steps aside and comes back
  // once the thing has gone by, so nothing is ever read through the logo. An open menu stays.
  var PASSING = 'h1, h2, h3, .hero-line, .hero-acts, .beat-copy p, .reel-box, .stage, #film-cut, .film-box, .notify-box, #end .seal, #end .wordmark, #end p';
  var passing = [].slice.call(document.querySelectorAll(PASSING)), fixed = [btn, document.getElementById('bar-end')].filter(Boolean);
  function aside() {
    var near = [], i, j, r, a, hit;
    for (i = 0; i < fixed.length; i++) { a = fixed[i].getBoundingClientRect(); near.push(a); }
    var deep = 0;
    for (i = 0; i < near.length; i++) deep = Math.max(deep, near[i].bottom);
    var under = [];
    for (i = 0; i < passing.length; i++) {
      r = passing[i].getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < deep + 8) under.push(r);
    }
    for (i = 0; i < fixed.length; i++) {
      a = near[i]; hit = false;
      for (j = 0; j < under.length && !hit; j++) { r = under[j]; hit = r.left < a.right + 6 && r.right > a.left - 6 && r.top < a.bottom + 6 && r.bottom > a.top - 6; }
      (fixed[i] === btn ? nav : fixed[i]).classList.toggle('aside', hit && !(fixed[i] === btn && open));
    }
  }
  K.onLang(function () { window.requestAnimationFrame(aside); });

  var grounds = [].slice.call(document.querySelectorAll('[data-tone]'));
  function tone() {
    if (open && Math.abs(window.scrollY - openedAt) > 80) set(false);
    var over = 'ink', i, r;
    for (i = 0; i < grounds.length; i++) {
      r = grounds[i].getBoundingClientRect();
      if (r.top <= 56 && r.bottom > 56) over = grounds[i].getAttribute('data-tone');
    }
    if (document.body.getAttribute('data-over') !== over) document.body.setAttribute('data-over', over);
    aside();
  }
  window.addEventListener('scroll', tone, { passive: true });
  window.addEventListener('resize', tone);
  tone();
})();
