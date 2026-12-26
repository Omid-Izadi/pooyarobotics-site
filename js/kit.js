/* Small helpers shared by every piece on the page. Plain scripts, no build step. */
(function () {
  'use strict';
  var K = window.K = {};

  K.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  K.lerp = function (a, b, t) { return a + (b - a) * t; };
  // 0 to 1, slow at both ends
  K.smooth = function (t) { t = K.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // where v sits between a and b, as 0 to 1
  K.span = function (v, a, b) { return K.clamp((v - a) / (b - a), 0, 1); };
  // true when the visitor asked their system for less motion
  K.calm = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };

  // Sound. A piece asks for a sound by name, and sound.js decides whether anything is heard. Until
  // that file has loaded, or where a browser has no sound, asking does nothing.
  K.cue = function () {};
  // Tell when a number that follows the scroll passes one of a list of marks, going up or coming back.
  // state is an object the caller keeps; a mark is [value, ...]; f gets the mark and whether it went up.
  K.passed = function (state, v, marks, f) {
    var was = state.v, i, m;
    state.v = v;
    if (was === undefined || was === v) return;
    for (i = 0; i < marks.length; i++) { m = marks[i][0]; if ((was < m && v >= m) || (was >= m && v < m)) f(marks[i], v > was); }
  };

  // What the page knows about itself, for the readout at the end of this file.
  K.notes = {};
  K.note = function (k, v) { K.notes[k] = v; };
  var wrong = [];
  function trouble(line) { wrong.push(String(line).slice(0, 160)); if (wrong.length > 10) wrong.shift(); }

  // Colours. Ink and bone never change. The other two belong to the theme. The page is set in the
  // first one, Firuzeh; the row of swatches that tried the others came out on 26 December 2026, and
  // the list stays for the day one is wanted again. Every drawing reads K.paint.
  // live is the one red: the dot of the mark turns it while the pointer is near, and nothing else does.
  var LIVE = '#E0452E';
  K.paint = { ink: '#0A0A0B', bone: '#EFEBE2', ground: '#0E5A5C', accent: '#35BDB2', live: LIVE };
  // name, deep colour (carries bone type), bright colour (carries ink type), and its own red if it has one
  K.themes = [
    ['Firuzeh', '#0E5A5C', '#35BDB2'],
    ['Anar', '#6E1A26', '#E0444A', '#E0444A'],
    ['Pesteh', '#24402F', '#B9CC7A'],
    ['Zafaran', '#243B2E', '#E89E2F'],
    ['Noghreh', '#2B2C30', '#C2BFB6']
  ];
  var onTheme = [];
  K.onTheme = function (f) { onTheme.push(f); };
  K.setTheme = function (name) {
    var t = K.themes.filter(function (q) { return q[0] === name; })[0] || K.themes[0], root = document.documentElement;
    K.paint.ground = t[1]; K.paint.accent = t[2]; K.paint.live = t[3] || LIVE;
    root.style.setProperty('--ground', t[1]);
    root.style.setProperty('--accent', t[2]);
    root.style.setProperty('--live', K.paint.live);
    root.setAttribute('data-theme', t[0]);
    onTheme.forEach(function (f) { f(K.paint); });
    return t[0];
  };
  // '#RRGGBB' as three numbers
  K.rgb = function (hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  // a lighter (f above 0) or darker (f below 0) shade of one colour, for the faces of a solid
  K.shade = function (hex, f) {
    return 'rgb(' + K.rgb(hex).map(function (v) { return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f); }).join(',') + ')';
  };

  // The mouse, for every piece that watches it. here is false until it first moves, and again once
  // it leaves the window. A finger never counts: touch has no pointer to watch.
  K.mouse = { x: -1e4, y: -1e4, here: false, moved: -1e9, over: null };
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var m = K.mouse;
    m.x = e.clientX; m.y = e.clientY; m.here = true; m.moved = performance.now(); m.over = e.target;
  }, { passive: true });
  document.addEventListener('pointerout', function (e) { if (!e.relatedTarget) K.mouse.here = false; });
  // When the page moves under a resting mouse, something else is under it: look again, once a frame.
  var looked = false;
  window.addEventListener('scroll', function () {
    if (looked || !K.mouse.here || !document.elementFromPoint) return;
    looked = true;
    window.requestAnimationFrame(function () {
      looked = false;
      var el = K.mouse.here ? document.elementFromPoint(K.mouse.x, K.mouse.y) : null;
      if (el) K.mouse.over = el;
    });
  }, { passive: true });
  window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') K.mouse.here = false; }, { passive: true });

  // Two words to pick between, with a line that slides under the picked one. Each button names its
  // choice in the attribute attr. Returns set(name), which moves the line without calling onPick.
  K.tabs = function (el, attr, onPick) {
    var buttons = [].slice.call(el.querySelectorAll('button')), bar = document.createElement('i');
    bar.setAttribute('aria-hidden', 'true');
    el.appendChild(bar);
    function place() {
      var b = buttons.filter(function (q) { return q.getAttribute('aria-pressed') === 'true'; })[0];
      if (!b) return;
      bar.style.width = b.offsetWidth + 'px';
      bar.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    }
    function set(name) {
      buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute(attr) === name ? 'true' : 'false'); });
      place();
    }
    buttons.forEach(function (b) { b.addEventListener('click', function () { var name = b.getAttribute(attr); set(name); onPick(name); K.cue('tick'); }); });
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    place();
    return { set: set, place: place };
  };

  // A canvas that fills its box and stays sharp on dense screens. g.w and g.h are in CSS pixels.
  K.canvas = function (box, onSize) {
    var c = box.tagName === 'CANVAS' ? box : box.querySelector('canvas') || box.appendChild(document.createElement('canvas'));
    var g = { box: box, c: c, ctx: c.getContext('2d'), w: 0, h: 0, dpr: 1 };
    function fit() {
      var r = box.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w === g.w && h === g.h && dpr === g.dpr) return;
      g.w = w; g.h = h; g.dpr = dpr;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      g.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (onSize) onSize(g);
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe(box);
    window.addEventListener('resize', fit);
    fit();
    return g;
  };

  // Where the pointer is inside one element, how fast it moves, and whether it is pressed.
  K.pointer = function (el) {
    var p = { x: 0, y: 0, vx: 0, vy: 0, inside: false, down: false, touch: false, moved: 0, hooks: {} };
    function at(e) {
      var r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = performance.now();
      var dt = Math.max(1, now - p.moved) / 1000;
      if (p.inside && dt < 0.2) { p.vx = K.lerp(p.vx, (x - p.x) / dt, 0.5); p.vy = K.lerp(p.vy, (y - p.y) / dt, 0.5); }
      p.x = x; p.y = y; p.moved = now; p.touch = e.pointerType === 'touch'; p.inside = true;
    }
    function fire(name) { (p.hooks[name] || []).forEach(function (f) { f(p); }); }
    el.addEventListener('pointerenter', at);
    el.addEventListener('pointermove', at);
    el.addEventListener('pointerdown', function (e) { at(e); p.down = true; fire('down'); });
    window.addEventListener('pointerup', function () { if (p.down) { p.down = false; fire('up'); } if (p.touch) p.inside = false; });
    el.addEventListener('pointerleave', function () { p.inside = false; p.vx = p.vy = 0; });
    el.addEventListener('pointercancel', function () { p.inside = false; p.down = false; });
    p.on = function (name, f) { (p.hooks[name] = p.hooks[name] || []).push(f); };
    // sideways speed, or 0 once the pointer has rested for a moment
    p.wind = function () { return performance.now() - p.moved < 120 ? p.vx : 0; };
    return p;
  };

  // Run fn(t, dt) on every frame while el is on screen. One loop serves the whole page.
  // It also keeps a slow average of how long a frame takes. On a device that cannot keep up, K.light
  // turns true and stays true, and the smoke behind the page then does half the work.
  var live = [], last = 0, started = false, load = 0.016, since = 0;
  K.light = false;
  function tick(now) {
    var t = now / 1000, dt = Math.min(0.05, last ? t - last : 0.016);
    last = t;
    load += (dt - load) * 0.04; since += dt;
    if (!K.light && since > 4 && load > 0.026) K.light = true;
    // one piece failing must not stop the others
    for (var i = 0; i < live.length; i++) if (live[i].on && !live[i].dead) {
      try { live[i].fn(t, dt); } catch (e) { live[i].dead = true; trouble('a piece stopped: ' + (e && e.message)); if (window.console) console.error(e); }
    }
    requestAnimationFrame(tick);
  }
  K.frame = function (el, fn) {
    var it = { on: true, fn: fn };
    live.push(it);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { it.on = es[es.length - 1].isIntersecting; }, { rootMargin: '120px' }).observe(el);
    }
    if (!started) { started = true; requestAnimationFrame(tick); }
    return it;
  };

  // The height of the screen as a pinned scene sees it. On a phone the address bar slides away while
  // the page scrolls and the window grows with it; a scene is pinned at the smaller height, so that is
  // the one to measure with, or the scene would jump each time the bar moves.
  var rule = document.createElement('div'), tall = 0;
  rule.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
  function stand() { tall = rule.offsetHeight || 0; }
  if (document.body) { document.body.appendChild(rule); stand(); window.addEventListener('resize', stand); }
  K.vh = function () { return tall || window.innerHeight; };

  // How far the page has scrolled through a tall section: 0 when its top reaches the top of the
  // screen, 1 when its bottom reaches the bottom.
  K.progress = function (el) {
    var r = el.getBoundingClientRect(), vh = K.vh(), room = r.height - vh;
    return room > 0 ? K.clamp(-r.top / room, 0, 1) : (r.top < vh * 0.5 ? 1 : 0);
  };

  // Wait for web fonts before measuring or drawing type. Each entry is [css font, sample text].
  K.fonts = function (list, then) {
    var done = false, go = function () { if (!done) { done = true; then(); } };
    if (!document.fonts || !document.fonts.load) return go();
    Promise.all(list.map(function (f) { return document.fonts.load(f[0], f[1]); })).then(go, go);
    setTimeout(go, 3000);
  };

  // Set one line of type as large as fits in a box, centred. Returns what a canvas needs to draw it.
  K.fitText = function (ctx, text, o) {
    ctx.font = o.weight + ' 100px ' + o.family;
    ctx.direction = o.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    var m = ctx.measureText(text), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent;
    var wide = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight), tall = Math.max(1, up + down);
    var k = Math.min(o.w * o.fill / wide, o.h * o.fillH / tall);
    return { font: o.weight + ' ' + (100 * k).toFixed(2) + 'px ' + o.family, x: o.w / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) * k / 2, y: o.h / 2 + (up - down) * k / 2 };
  };

  // A readout for checking the page in a browser. Add ?debug to the address and a small box lists the
  // size of the screen, how fast the page draws, what the smoke and the sound are doing, and anything
  // that failed to load or stopped. Without ?debug nothing is shown.
  window.addEventListener('error', function (e) {
    var el = e.target, src = el && el !== window && (el.currentSrc || el.src || el.href);
    trouble(src ? 'did not load: ' + String(src).split('/').pop() : (e.message || 'error') + (e.filename ? ' in ' + e.filename.split('/').pop() + ':' + e.lineno : ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) { trouble('promise: ' + (e.reason && e.reason.message || e.reason)); });
  if (/[?&]debug\b/.test(window.location.search) && document.body) {
    var box = document.createElement('pre');
    box.className = 'debug';
    box.setAttribute('dir', 'ltr');
    document.body.appendChild(box);
    window.setInterval(function () {
      var lines = ['screen ' + window.innerWidth + ' x ' + window.innerHeight + ', pinned height ' + K.vh() + ', pixels x' + (window.devicePixelRatio || 1),
        'language ' + K.lang + ', frames a second ' + Math.round(1 / load) + (K.light ? ', light mode' : '') + ', page at ' + Math.round(window.scrollY)];
      Object.keys(K.notes).forEach(function (k) { lines.push(k + ': ' + K.notes[k]); });
      lines.push(wrong.length ? 'trouble: ' + wrong.join(' | ') : 'no trouble seen');
      box.textContent = lines.join('\n');
    }, 500);
  }
})();
