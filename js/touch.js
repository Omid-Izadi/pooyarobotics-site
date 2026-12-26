/* What the pointer gets back. Buttons lean toward it and send out one ring when pressed, a framed
   picture tilts to face it, and a small copy of the mark trails behind it. None of this runs for a
   finger, and only the ring runs when the visitor asked for less motion. */
(function () {
  'use strict';
  var buttons = [].slice.call(document.querySelectorAll('.btn'));

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { b.classList.remove('rung'); void b.offsetWidth; b.classList.add('rung'); });
    b.addEventListener('animationend', function () { b.classList.remove('rung'); });
  });
  if (K.calm()) return;

  function ease(from, to, rate, dt) { return Math.abs(to - from) < 0.01 ? to : from + (to - from) * Math.min(1, dt * rate); }

  /* Magnet: within reach, a button moves a little toward the pointer. */
  var pulls = buttons.map(function (b) { return { el: b, x: 0, y: 0, key: '' }; });
  K.frame(document.body, function (t, dt) {
    var m = K.mouse;
    pulls.forEach(function (p) {
      var r = p.el.getBoundingClientRect(), tx = 0, ty = 0, dx, dy, far, key;
      if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return;
      if (m.here && !p.el.hidden) {
        dx = m.x - (r.left + r.width / 2 - p.x); dy = m.y - (r.top + r.height / 2 - p.y);
        far = Math.max(90, r.width * 0.8);
        if (Math.hypot(dx, dy) < far) { tx = K.clamp(dx * 0.2, -10, 10); ty = K.clamp(dy * 0.2, -8, 8); }
      }
      p.x = ease(p.x, tx, 12, dt); p.y = ease(p.y, ty, 12, dt);
      key = p.x.toFixed(1) + ' ' + p.y.toFixed(1);
      if (key !== p.key) { p.key = key; p.el.style.translate = p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px'; }
    });
  });

  /* Tilt: a framed picture turns a few degrees to face the pointer. The film lies flat while it plays. */
  [].forEach.call(document.querySelectorAll('[data-tilt]'), function (el) {
    var ax = 0, ay = 0, key = '', MOST = 5;
    K.frame(el, function (t, dt) {
      var m = K.mouse, r = el.getBoundingClientRect(), tx = 0, ty = 0, u, v;
      if (m.here && r.width && !(el.classList.contains('film-box') && document.body.classList.contains('film-on'))) {
        u = (m.x - r.left) / r.width - 0.5; v = (m.y - r.top) / r.height - 0.5;
        if (Math.abs(u) < 0.62 && Math.abs(v) < 0.68) { ty = K.clamp(u * 2, -1, 1) * MOST; tx = -K.clamp(v * 2, -1, 1) * MOST; }
      }
      ax = ease(ax, tx, 7, dt); ay = ease(ay, ty, 7, dt);
      var now = ax.toFixed(2) + ' ' + ay.toFixed(2);
      if (now === key) return;
      key = now;
      el.style.transform = ax || ay ? 'perspective(1100px) rotateX(' + ax.toFixed(2) + 'deg) rotateY(' + ay.toFixed(2) + 'deg)' : '';
    });
  });

  /* The companion: a small mark that follows the pointer, a little late. Its dot goes red over anything
     that can be pressed. It steps aside over the drawings the pointer steers, the menu, the playing film
     and the sign-up field, where the large mark is already watching. */
  var AWAY = '.city, .stage, #nav, .bar-end, .tabs, .rail, form', svg = K.sealSvg('tail'), seal = new K.Seal(svg);
  var x = -100, y = -100, size = 0, turn = 0, look = 0, pitch = 0, placed = false, tone = '';
  document.body.appendChild(svg);
  K.frame(document.body, function (t, dt) {
    var m = K.mouse, over = m.over && m.over.closest ? m.over : null;
    var idle = performance.now() - m.moved > 2600;
    var hide = !m.here || !over || !!over.closest(AWAY) || (document.body.classList.contains('film-on') && !!over.closest('.film-box')) || document.body.classList.contains('menu-open');
    if (m.here && !placed) { placed = true; x = m.x + 22; y = m.y + 26; }
    if (!placed) return;
    // slow on purpose: it drifts after the pointer and settles below and to the right of it
    x = ease(x, m.x + 22, 3.2, dt); y = ease(y, m.y + 26, 3.2, dt);
    size = ease(size, hide ? 0 : 1, hide ? 14 : 8, dt);
    turn = ease(turn, idle ? 0 : 1, 6, dt);
    look = ease(look, K.clamp((m.x - x) / 30, -1, 1), 10, dt);
    pitch = ease(pitch, K.clamp((m.y - y) / 30, -1, 1), 10, dt);
    var ground = over && over.closest('[data-tone]'), now = ground ? ground.getAttribute('data-tone') : 'ink';
    if (now !== tone) { tone = now; svg.setAttribute('data-on', now); }
    svg.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + size.toFixed(3) + ')';
    seal.turn = turn; seal.look = look; seal.pitch = pitch * 0.6;
    seal.live(!idle && !!over && !!over.closest('a, button'));
    seal.draw();
  });
})();
