/* One mark becomes many. A wall of them, as many as fit, each with a mind of its own: asleep they are
   rows of the logo; where the pointer passes they wake, turn into heads and watch it, and when it
   has gone they look about for it and settle again. Without a mouse, a wave of waking crosses the
   wall as the page scrolls past. */
(function () {
  'use strict';
  var box = document.getElementById('crowd');
  if (!box) return;
  var g = null, marks = [], cell = 80, calm = K.calm();

  function layout(q) {
    g = q;
    cell = K.clamp(g.w / 14, 58, 104);
    var cols = Math.max(3, Math.floor(g.w / cell)), rows = Math.max(2, Math.floor(g.h / cell)), x, y;
    var ox = (g.w - cols * cell) / 2 + cell / 2, oy = (g.h - rows * cell) / 2 + cell / 2;
    marks = [];
    for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) marks.push({ x: ox + x * cell, y: oy + y * cell, mind: new K.Mind() });
    drawn = false;
  }
  var drawn = false;
  K.canvas(box, layout);

  K.frame(box, function (t, dt) {
    var c = g.ctx, r = box.getBoundingClientRect(), m = K.mouse, size = cell * 0.62, far = cell * 2.3, i, k, sx, sy, sees, dx, dy, busy = false;
    // without a mouse: a front that moves across the wall with the page
    var wave = !m.here && !calm, front = wave ? K.lerp(-far, g.w + far, K.span((window.innerHeight - r.top) / (window.innerHeight + r.height), 0.12, 0.88)) : 0;
    for (i = 0; i < marks.length; i++) {
      k = marks[i]; sx = r.left + k.x; sy = r.top + k.y;
      if (calm) sees = false;
      else if (wave) { dx = (front - k.x) / size; dy = (g.h * 0.5 - k.y) / size; sees = Math.abs(front - k.x) < far; }
      else { dx = (m.x - sx) / size; dy = (m.y - sy) / size; sees = K.sees(sx, sy, far, box); }
      k.mind.step(dt, sees, dx, dy);
      if (k.mind.state || k.mind.turn > 0) busy = true;
    }
    if (drawn && !busy) return;        // every mark is asleep and already drawn
    drawn = true;
    c.clearRect(0, 0, g.w, g.h);
    for (i = 0; i < marks.length; i++) {
      k = marks[i];
      K.drawSeal(c, k.x, k.y, size, k.mind, K.paint.bone, k.mind.live ? K.paint.live : K.paint.bone);
    }
  });
  K.onTheme(function () { drawn = false; });
})();
