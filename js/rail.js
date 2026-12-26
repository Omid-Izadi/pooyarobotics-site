/* The rail at the side: how far down the page you are. A thin line with a mark for each stop, and the
   Pooya mark riding on it as a head. It nods the way the page is moving, and its dot is lit only while it
   travels or the pointer is on it. Press the rail to go to that place: near a stop, to the stop.
   After "Rail" on the mood board. It draws itself dark or light for the ground behind each stretch of it. */
(function () {
  'use strict';
  var box = document.getElementById('rail');
  if (!box || !K.stops) return;
  var g = null, grounds = [].slice.call(document.querySelectorAll('[data-tone]')), map = null, asked = -1e9;
  var seen = -1, nod = 0, lit = 0, blink = 0, wink = 2, key = '', calm = K.calm();
  var X = 0, TOP = 0, LEN = 0, SIZE = 26;
  K.canvas(box, function (q) { g = q; X = g.w / 2; TOP = SIZE; LEN = Math.max(10, g.h - SIZE * 2); key = ''; });
  window.addEventListener('resize', function () { map = null; });
  K.onLang(function () { map = null; });
  K.onTheme(function () { key = ''; });

  function stops() {
    var now = performance.now();
    if (!map || now - asked > 1500) { map = K.stops(); asked = now; }
    return map;
  }
  // bone on the dark grounds, ink on the bright ones, for one height on the screen
  function colourAt(y, rects) {
    for (var i = 0; i < rects.length; i++) if (y >= rects[i].t && y < rects[i].b) return rects[i].dark ? K.paint.bone : K.paint.ink;
    return K.paint.bone;
  }
  function near(e) {
    var r = box.getBoundingClientRect(), m = stops(), u = K.clamp((e.clientY - r.top - TOP) / LEN, 0, 1), best = -1, far = 12 / LEN, i, d;
    for (i = 0; i < m.gates.length; i++) { d = Math.abs(m.gates[i] / Math.max(1, m.most) - u); if (d < far) { far = d; best = i; } }
    return best >= 0 ? m.gates[best] : u * m.most;
  }
  box.addEventListener('click', function (e) { K.scrollTo(near(e)); });

  K.frame(box, function (t, dt) {
    if (!g || g.w < 4) return;
    var m = stops(), most = Math.max(1, m.most), at = K.clamp(window.scrollY / most, 0, 1), r = box.getBoundingClientRect();
    var speed = seen < 0 ? 0 : (window.scrollY - seen) / Math.max(dt, 0.001) / window.innerHeight, on;   // screens a second
    seen = window.scrollY;
    on = Math.abs(speed) > 0.03 || (K.mouse.here && Math.hypot(K.mouse.x - (r.left + X), K.mouse.y - (r.top + TOP + LEN * at)) < SIZE);
    if (calm) { nod = 0; lit = on ? 1 : 0; blink = 0; }
    else {
      nod += (K.clamp(speed * 0.9, -0.7, 1) - nod) * Math.min(1, dt * 7);
      lit += ((on ? 1 : 0) - lit) * Math.min(1, dt * 8);
      wink -= dt; if (wink <= 0) { wink = 2.6 + Math.random() * 3; blink = 0.16; }
      if (blink > 0) blink = Math.max(0, blink - dt);
    }
    var rects = grounds.map(function (el) { var q = el.getBoundingClientRect(), tone = el.getAttribute('data-tone'); return { t: q.top - r.top, b: q.bottom - r.top, dark: tone === 'ink' || tone === 'ground' }; }).filter(function (q) { return q.b > 0 && q.t < g.h; });
    var now = [at.toFixed(4), nod.toFixed(2), lit > 0.5 ? 1 : 0, blink > 0 ? 1 : 0, m.gates.length, rects.map(function (q) { return Math.round(q.t); }).join(',')].join(' ');
    if (now === key) return;
    key = now;
    var c = g.ctx, y = TOP + LEN * at, i, a, b, yy, col, shut = blink > 0 ? Math.sin(blink / 0.16 * Math.PI) : 0;
    c.clearRect(0, 0, g.w, g.h);
    // the line, one short stretch at a time so each takes the colour its ground calls for: thin ahead, thick behind
    for (a = TOP; a < TOP + LEN; a = b) {
      b = Math.min(TOP + LEN, a + 6);
      c.fillStyle = colourAt((a + b) / 2, rects);
      if (b <= y) c.fillRect(X - 2, a, 4, b - a); else if (a >= y) c.fillRect(X - 1, a, 2, b - a);
      else { c.fillRect(X - 2, a, 4, y - a); c.fillRect(X - 1, y, 2, b - y); }
    }
    // a short bar for every stop
    for (i = 0; i < m.gates.length; i++) {
      yy = TOP + LEN * K.clamp(m.gates[i] / most, 0, 1);
      c.fillStyle = colourAt(yy, rects);
      c.fillRect(X - 6, Math.round(yy) - 1, 12, 2);
    }
    // the mark rides in a clearing of its own
    col = colourAt(y, rects);
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(X, y, SIZE / 2 + 4, 0, Math.PI * 2); c.fill(); c.restore();
    K.drawSeal(c, X, y, SIZE, { turn: 1, look: 0, pitch: nod, tilt: 0, blink: shut }, col, lit > 0.5 ? K.paint.live : col);
  });
})();
