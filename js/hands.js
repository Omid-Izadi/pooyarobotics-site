/* 1957, the magic hands. Three parts:
   1. the newsreel shot, pinned and playing as the page scrolls, as large as the screen has room for
   2. the Persian title that blows away as dust and comes home (after "Dust away" on the mood board)
   3. the short clip of the grips, which plays while it is on screen */
(function () {
  'use strict';

  /* 1. The reel. media/claw.jpg holds the 54 frames of the shot, nine across and six down. */
  var scene = document.getElementById('reel'), film = document.getElementById('reel-film');
  if (scene && film) (function () {
    var COLS = 9, FRAMES = 54, FW = 600, FH = 454, INK = K.paint.ink;
    var said = [].slice.call(scene.querySelectorAll('.reel-said p')), img = new Image(), loaded = false;
    var g = null, shown = -1, size = -1, step = -1, due = 0, weave = [0, 0], flicker = 0;
    K.canvas(film.parentNode, function (q) { g = q; shown = -1; });
    img.onload = function () { loaded = true; shown = -1; };
    img.src = 'media/claw.jpg';

    K.frame(scene, function (t) {
      var calm = K.calm(), p = calm ? 0.62 : K.progress(scene);
      var f = Math.round(K.span(p, 0.14, 0.88) * (FRAMES - 1));
      // it comes a little closer as the scene begins, and steps back the same way when the page scrolls up again
      var s = calm ? 1 : K.lerp(0.86, 1, K.smooth(K.span(p, 0, 0.26)));
      var now = p > 0.5 ? 1 : 0;
      if (s !== size) { size = s; film.style.transform = 'scale(' + s.toFixed(4) + ')'; }
      if (now !== step) { step = now; said.forEach(function (el) { el.classList.toggle('on', now === 1); }); }
      // like a projector: a new exposure twelve times a second, with a little weave and flicker
      var tick = !calm && t > due;
      if (!loaded || !g || (f === shown && !tick)) return;
      if (tick) { due = t + 1 / 12; weave = [(Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2]; flicker = Math.random() * 0.07; }
      if (f !== shown && shown >= 0) K.cue('reel');      // the gate clicks once for each new frame
      shown = f;
      // the whole frame, as large as fits the box, in the middle of it and never stretched
      var c = g.ctx, k = Math.min(g.w / FW, g.h / FH), dw = Math.round(FW * k), dh = Math.round(FH * k), x0 = Math.round((g.w - dw) / 2), y0 = Math.round((g.h - dh) / 2);
      c.clearRect(0, 0, g.w, g.h);
      c.save();
      c.beginPath(); c.rect(x0, y0, dw, dh); c.clip();
      c.fillStyle = INK;
      c.fillRect(x0, y0, dw, dh);
      c.drawImage(img, (f % COLS) * FW, Math.floor(f / COLS) * FH, FW, FH, x0 + weave[0] - 2, y0 + weave[1] - 2, dw + 4, dh + 4);
      c.globalAlpha = flicker;
      c.fillRect(x0, y0, dw, dh);
      c.globalAlpha = 1;
      c.restore();
    });
  })();

  /* 2. Dust. Every grain owns one small square of the title. Near the pointer it lets go, rides the
     wind, and after a moment flies home. Left alone, a front crosses the words in reading direction
     and they heal behind it. */
  var box = document.getElementById('dust');
  if (box) K.fonts([['400 40px Lalezar', 'دستان سحرآمیز']], function () {
    var TEXT = 'دستان سحرآمیز', FAMILY = 'Lalezar, Vazirmatn, sans-serif', INK = K.paint.bone, MOST = 2600;
    var g = null, p = K.pointer(box), u = 1, gap = 4, tex = null, solid = null, sc = null, G = [], front = -0.15, gust = 0;

    function word(w, h, scale) {
      var c = document.createElement('canvas'), x = c.getContext('2d'), f;
      c.width = Math.round(w * scale); c.height = Math.round(h * scale);
      x.scale(scale, scale);
      f = K.fitText(x, TEXT, { family: FAMILY, weight: '400', w: w, h: h, fill: 0.94, fillH: 0.8, rtl: true });
      x.font = f.font;
      x.fillStyle = INK;
      x.fillText(TEXT, f.x, f.y);
      return c;
    }
    function points(step) {
      var c = word(g.w, g.h, 1), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, out = [], x, y;
      for (y = step / 2; y < c.height; y += step) for (x = step / 2; x < c.width; x += step) {
        if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) out.push([x, y]);
      }
      return out;
    }
    function build(q) {
      g = q;
      u = Math.min(g.w / 3.4, g.h) / 270;
      gap = Math.max(3, 4 * u);
      var pts = points(gap);
      if (pts.length > MOST) { gap *= Math.sqrt(pts.length / (MOST * 0.95)); pts = points(gap); }
      G = pts.map(function (q) {
        return { hx: q[0], hy: q[1], x: q[0], y: q[1], vx: 0, vy: 0, at: 0, air: 0, r: Math.random(), n: 0.5 + 0.5 * Math.sin(q[0] / (34 * u) + 2 * Math.sin(q[1] / (27 * u))) };
      });
      tex = word(g.w, g.h, g.dpr);
      solid = document.createElement('canvas');
      solid.width = tex.width; solid.height = tex.height;
      sc = solid.getContext('2d');
      front = -0.15;
    }
    K.canvas(box, build);
    // if the typeface arrives late, set the title again with the real letters
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (g) build(g); });

    K.frame(box, function (t, dt) {
      if (!tex) return;
      var ctx = g.ctx, calm = K.calm(), i, q, e, near, n, d, s, pass, close, dx, dy;
      ctx.clearRect(0, 0, g.w, g.h);
      if (calm) { ctx.drawImage(tex, 0, 0, g.w, g.h); return; }
      // at: 0 in place, 1 in the wind, 2 on its way home
      front = p.inside ? -0.15 : front + dt * 0.2;
      if (front > 1.75) front = -0.15;
      var fx = (1 - front) * g.w, R = 46 * u * (p.down ? 1.7 : 1);
      gust += ((p.inside ? K.clamp(p.wind(), -900, 900) * 0.4 : 0) - gust) * Math.min(1, dt * 5);
      var wind = 170 * u * (gust > 40 ? 1 : -1) + gust, slow = Math.exp(-2.2 * dt), kx = 0.026 / u;
      for (i = 0; i < G.length; i++) {
        q = G[i];
        if (!q.at) {
          e = fx - q.n * 52 * u - (q.r - 0.5) * 16 * u;
          near = p.inside && Math.hypot(q.hx - p.x, q.hy - p.y) < R * (0.72 + q.n * 0.5 + q.r * 0.25);
          if (near || (!p.inside && q.hx > e && q.hx < e + 40 * u)) {
            q.at = 1; q.air = 1.5 * (0.55 + q.r * 0.9); q.vx = wind * 0.2; q.vy = 0;
            if (near) { dx = q.x - p.x; dy = q.y - p.y; d = Math.hypot(dx, dy) || 1; q.vx += dx / d * 90 * u; q.vy += dy / d * 90 * u; }
          }
          continue;
        }
        if (q.at === 1) {
          // carried by the wind, tumbled by slow crossing waves
          n = Math.sin(q.x * kx - t * 1.7 + q.r) * Math.cos(q.y * kx * 1.6 + q.x * kx * 0.6 + t * 1.1);
          s = wind * (0.7 + q.r * 0.8);
          q.vx = s + (q.vx - s) * slow + n * 260 * u * dt;
          q.vy = q.vy * slow + (Math.sin(n * 5 + q.r * 2) * 210 - 40) * u * dt;
          if ((q.air -= dt) < 0) q.at = 2;
        } else {
          q.vx += ((q.hx - q.x) * 26 - q.vx * 9) * dt;
          q.vy += ((q.hy - q.y) * 26 - q.vy * 9) * dt;
          if (Math.abs(q.hx - q.x) + Math.abs(q.hy - q.y) < 2 * u) { q.at = 0; q.x = q.hx; q.y = q.hy; continue; }
        }
        q.x += q.vx * dt; q.y += q.vy * dt;
      }
      // the crisp words, minus the squares whose grain has left
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.globalCompositeOperation = 'copy';
      sc.drawImage(tex, 0, 0);
      sc.globalCompositeOperation = 'destination-out';
      sc.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
      for (i = 0; i < G.length; i++) {
        q = G[i];
        if (q.at) { s = Math.round(gap * (1.3 + q.r * 0.5)); sc.fillRect(Math.round(q.hx - s / 2), Math.round(q.hy - s / 2), s, s); }
      }
      ctx.drawImage(solid, 0, 0, g.w, g.h);
      // grains: the colour of the words while they are close to home, the theme's bright colour once they are away
      for (pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass ? INK : K.paint.accent;
        for (i = 0; i < G.length; i++) {
          q = G[i];
          if (!q.at) continue;
          d = Math.abs(q.x - q.hx) + Math.abs(q.y - q.hy);
          close = d < (30 + q.r * 70) * u;
          if (close !== !!pass) continue;
          s = Math.max(1, Math.round(gap * (close ? 0.85 : 0.3 + q.r * 0.4)));
          ctx.fillRect(Math.round(q.x - s / 2), Math.round(q.y - s / 2), s, s);
        }
      }
    });
  });

  /* 3. The clip of the grips plays only while it can be seen. */
  var clip = document.getElementById('operator');
  if (clip) {
    if (K.calm() || !window.IntersectionObserver) clip.controls = true;
    else new IntersectionObserver(function (es) {
      var on = es[es.length - 1].isIntersecting, go;
      if (on) { go = clip.play(); if (go && go.catch) go.catch(function () { clip.controls = true; }); }
      else clip.pause();
    }, { threshold: 0.25 }).observe(clip);
  }
})();
