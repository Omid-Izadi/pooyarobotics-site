/* The pace of the page. With a wheel or a trackpad the page moves as if through thick air, like the arm:
   - a wall at the top of each part. Scrolling down stops there, however hard the push, and goes on with
     the next push, so nothing is passed by accident
   - one steady top speed inside each scene that plays with the scroll, so a hard push runs the scene
     at a pace that can be followed and never jumps over it
   - a short leash: the page never runs far ahead of the hand

   data-stop   on a part: scrolling down stops with its top at the top of the screen. A number moves
               the stop up by that share of the screen's height.
   data-scene  on a tall scene that plays with the scroll: the number is its top speed, in screen
               heights a second.

   Keys, the scroll bar and a finger on a touch screen scroll as they always do. Nothing here runs for
   a visitor who asked for less motion. If anything in here fails, it steps aside and the page scrolls
   the ordinary way. */
(function () {
  'use strict';
  K.scrollTo = function (y) { window.scrollTo(0, y); };

  var root = document.documentElement;
  var stops = [].slice.call(document.querySelectorAll('[data-stop]')), scenes = [].slice.call(document.querySelectorAll('[data-scene]'));
  var OPEN = 3.2;            // top speed between scenes, in screen heights a second
  var LEASH = [1.3, 0.5];    // how far ahead of the page a push can reach: between scenes, inside one
  // A wall holds until the hand pauses for PUSH, or pushes afresh, or HOLD has gone by (all in ms). The
  // fading tail that a trackpad sends after a flick is not a fresh push, so it dies against the wall.
  var HOLD = 1800, PUSH = 140, FRESH = 250;
  var gates = [], zones = [], most = 0, cur = 0, target = 0, running = false, glide = null, wall = 0, last = -1e9, prev = 0, off = false, was = 0;

  function survey() {
    var y = window.scrollY, vh = window.innerHeight;
    gates = []; zones = [];
    stops.forEach(function (el) {
      var r = el.getBoundingClientRect(), g;
      if (!r.width && !r.height) return;                    // switched off
      g = Math.round(r.top + y - (parseFloat(el.getAttribute('data-stop')) || 0) * vh);
      if (g > 8) gates.push(g);
    });
    gates.sort(function (a, b) { return a - b; });
    scenes.forEach(function (el) {
      var r = el.getBoundingClientRect(), from = r.top + y, to = from + r.height - vh;
      if (to > from + 8) zones.push([from, to, parseFloat(el.getAttribute('data-scene')) || 1]);
    });
    most = Math.max(0, root.scrollHeight - vh);
  }
  // where the stops are and how far the page scrolls, for the rail at the side
  K.stops = function () { survey(); return { gates: gates.slice(), most: most }; };
  // <body data-pace="off"> switches the walls and the pacing off and leaves the scrolling to the browser
  if (K.calm() || !window.requestAnimationFrame || document.body.getAttribute('data-pace') === 'off') return;

  // the top speed where the page is now, and whether that is inside a scene
  function pace(y) {
    for (var i = 0; i < zones.length; i++) if (y >= zones[i][0] - 1 && y <= zones[i][1] + 1) return zones[i][2];
    return 0;
  }
  function stand() {
    off = true;
    window.removeEventListener('wheel', onWheel);
    root.style.scrollBehavior = '';
    K.scrollTo = function (y) { window.scrollTo(0, y); };
  }

  function frame(now) {
    if (off) return;
    try {
      var dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000)), vh = window.innerHeight, step, cap, inside, u;
      prev = now;
      // something else moved the page (a key, the scroll bar, a finger): follow it and let go
      if (Math.abs(window.scrollY - cur) > 4) { cur = target = window.scrollY; glide = null; running = false; return; }
      if (glide) {
        glide.t += dt; u = Math.min(1, glide.t / glide.len);
        cur = K.lerp(glide.from, glide.to, K.smooth(u));
        if (u >= 1) { glide = null; target = cur; }
      } else {
        inside = pace(cur);
        step = (target - cur) * (1 - Math.exp(-dt * 10));
        cap = vh * (inside || OPEN) * dt;
        if (Math.abs(step) > cap) step = step < 0 ? -cap : cap;
        cur += step;
        if (Math.abs(target - cur) < 0.4) cur = target;
      }
      window.scrollTo(0, cur);
      if (glide || cur !== target) window.requestAnimationFrame(frame); else running = false;
    } catch (e) { stand(); }
  }
  function run() {
    if (running) return;
    running = true; prev = performance.now();
    window.requestAnimationFrame(frame);
  }

  function onWheel(e) {
    if (off || e.ctrlKey || e.defaultPrevented) return;                  // with ctrl it is a pinch to zoom
    var dy = e.deltaY, now, gap, vh, leash, next, i, g, hard;
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(dy) || !dy) return;  // sideways
    try {
      now = performance.now(); gap = now - last; last = now;
      vh = window.innerHeight;
      if (gap > 200 || !gates.length) survey();                           // a new push: measure the page again
      if (!running) cur = target = window.scrollY;
      // at either end of the page the push is not ours to take
      if ((dy < 0 && cur <= 0) || (dy > 0 && cur >= most - 1)) return;
      e.preventDefault();
      if (e.deltaMode === 1) dy *= 40; else if (e.deltaMode === 2) dy *= vh * 0.9;
      if (glide) { glide = null; target = cur; }                          // a push takes over from a glide
      hard = Math.abs(dy);
      if (wall && (dy < 0 || gap > PUSH || (now - wall > HOLD && hard > 12) || (now - wall > FRESH && hard > was * 1.4 + 4))) wall = 0;
      was = hard;
      if (wall) return;                                                   // still against the wall
      leash = vh * LEASH[pace(cur) ? 1 : 0];
      next = K.clamp(target + dy, cur - leash, cur + leash);
      if (dy > 0) for (i = 0; i < gates.length; i++) {
        g = gates[i];
        if (target < g - 2 && next >= g - 2) { next = g; wall = now; K.cue('wall'); break; }
      }
      target = K.clamp(next, 0, most);
      run();
    } catch (err) { stand(); }
  }

  // a glide to one place, for a link inside the page: no walls and no top speed on the way
  K.scrollTo = function (y) {
    if (off) return window.scrollTo(0, y);
    survey();
    if (!running) cur = window.scrollY;
    y = K.clamp(y, 0, most);
    glide = { from: cur, to: y, t: 0, len: K.clamp(Math.abs(y - cur) / (window.innerHeight * 5), 0.45, 1.3) };
    target = y; wall = 0;
    run();
  };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null, el;
    if (off || !a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    el = document.getElementById(a.getAttribute('href').slice(1));
    if (!el) return;
    e.preventDefault();
    K.scrollTo(el.getBoundingClientRect().top + window.scrollY);
  });

  // this page does its own easing, so the browser's is switched off while it runs
  root.style.scrollBehavior = 'auto';
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', function () { gates = []; });
  K.onLang(function () { gates = []; });
})();
