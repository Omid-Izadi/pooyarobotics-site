/* The mark is a letter P and, turned on its side, a robot's head: the slot is its visor and the
   bowl of the P is its eye socket. That is how the film ends.

   Left alone it is the plain logo, in one colour. When the pointer comes near it wakes: it turns
   into the head, its dot goes red, and the eye follows the pointer along the visor while the head
   nods a little toward it, like a ball. It only sees what is in plain view: a heading or a picture
   between the two hides the pointer. When it loses the pointer it looks about, nervously, and then
   goes back to sleep as the logo.

   data-seal="pointer"  a mark that does just that
   data-seal="scroll"   the large mark in "Our turn": the scroll turns it from P to head and back
   data-seal="menu"     the mark in the corner, which menu.js opens into the menu
   data-seal="reader"   the mark over the sign-up field, which notify.js has read what is typed
   data-pal             a button that carries a small mark of its own */
(function () {
  'use strict';
  // Measurements from the logo file, in its 240 unit square.
  var C = 120, R = 110, HALF = 12, EX = 153.94, REACH = 33.94, SOCKET = 48, EYE = 22, NOD = 13;
  var CHORD = Math.sqrt(SOCKET * SOCKET - (C + HALF - EX) * (C + HALF - EX));
  var NS = 'http://www.w3.org/2000/svg';
  var PARTS = '<g class="seal-turn"><path class="seal-left"/><path class="seal-right"/><ellipse class="seal-eye" rx="22" ry="22"/></g>';

  // Where the parts sit for one pose. turn: 0 is the P, 1 is the head. look: -1 to 1 along the visor.
  // pitch: -1 to 1, the nod (down is positive). tilt: degrees. blink: 0 to 1. Worked out as the P.
  function pose(s) {
    var e = K.smooth(s.turn), nod = (s.pitch || 0) * e * NOD, xl = C - HALF - nod, xr = C + HALF - nod;
    return {
      angle: (-90 + (s.tilt || 0)) * e, xl: xl, xr: xr,
      hl: Math.sqrt(R * R - (xl - C) * (xl - C)), hr: Math.sqrt(R * R - (xr - C) * (xr - C)),
      cy: C + REACH * K.lerp(-1, s.look || 0, e),
      // the dot leans a little further than the socket, which is what makes it look at you
      dot: EX - nod - (s.pitch || 0) * e * (s.pitch > 0 ? 9 : 5),
      rx: EYE * (1 - 0.92 * K.clamp(s.blink || 0, 0, 1))
    };
  }

  /* ---------- one mark, as an svg ---------- */
  function Seal(svg) {
    if (!svg.querySelector('.seal-turn')) { svg.setAttribute('viewBox', '0 0 240 240'); svg.innerHTML = PARTS; }
    this.svg = svg;
    this.g = svg.querySelector('.seal-turn');
    this.left = svg.querySelector('.seal-left');
    this.right = svg.querySelector('.seal-right');
    this.eye = svg.querySelector('.seal-eye');
    this.turn = 0; this.look = 0; this.pitch = 0; this.tilt = 0; this.blink = 0;
    this.split = 0;   // how far the two halves have parted, in the mark's own units (the menu)
    this.key = ''; this.lit = null;
    this.draw();
  }
  Seal.prototype.draw = function () {
    var p = pose(this), key = [p.angle, p.xl, p.cy, p.dot, p.rx, this.split].map(function (v) { return v.toFixed(2); }).join(' ');
    if (key === this.key) return;
    this.key = key;
    this.left.setAttribute('d', 'M' + p.xl.toFixed(2) + ',' + (C - p.hl).toFixed(2) + 'A110,110 0 ' + (p.xl > C ? 1 : 0) + ' 0 ' + p.xl.toFixed(2) + ',' + (C + p.hl).toFixed(2) + 'z');
    this.left.setAttribute('transform', 'translate(' + (-this.split).toFixed(2) + ',0)');
    this.right.setAttribute('d', 'M' + p.xr.toFixed(2) + ',' + (C - p.hr).toFixed(2) + 'A110,110 0 ' + (p.xr < C ? 1 : 0) + ' 1 ' + p.xr.toFixed(2) + ',' + (C + p.hr).toFixed(2) +
      'V' + (p.cy + CHORD).toFixed(2) + 'A48,48 0 1 0 ' + p.xr.toFixed(2) + ',' + (p.cy - CHORD).toFixed(2) + 'z');
    this.eye.setAttribute('cx', p.dot.toFixed(2));
    this.eye.setAttribute('cy', p.cy.toFixed(2));
    this.eye.setAttribute('rx', p.rx.toFixed(2));
    this.g.style.transform = 'rotate(' + p.angle.toFixed(2) + 'deg)';
  };
  // the dot is the mark's own colour until this says otherwise
  Seal.prototype.live = function (on) { if (this.lit !== on) { this.lit = on; this.svg.classList.toggle('live', on); } };
  Seal.prototype.take = function (mind) {
    this.turn = mind.turn; this.look = mind.look; this.pitch = mind.pitch; this.tilt = mind.tilt; this.blink = mind.blink;
    this.live(mind.live);
    this.draw();
  };

  /* ---------- the same mark on a canvas, for a crowd of them ---------- */
  K.drawSeal = function (ctx, x, y, size, s, color, dot) {
    var p = pose(s), k = size / 240, a = Math.acos(K.clamp((p.xl - C) / R, -1, 1)), b = Math.acos(K.clamp((p.xr - C) / R, -1, 1));
    ctx.save();
    ctx.translate(x, y); ctx.rotate(p.angle * Math.PI / 180); ctx.scale(k, k); ctx.translate(-C, -C);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(C, C, R, a, Math.PI * 2 - a); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(C, C, R, -b, b); ctx.closePath(); ctx.clip();
    ctx.fillRect(0, 0, 240, 240);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(p.xr + EX - C - HALF, p.cy, SOCKET, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = dot || color;
    ctx.beginPath(); ctx.ellipse(p.dot, p.cy, p.rx, EYE, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  /* ---------- what a mark can see ---------- */
  // Headings, copy, buttons and pictures are solid. The drawings are open air.
  var WALLS = 'h1, h2, h3, p, .btn, video, .reel-box, .tabs', walls = [], surveyed = -1e9, stale = true;
  function mark() { stale = true; }
  window.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('resize', mark);
  function survey() {
    var now = performance.now();
    if (!stale && now - surveyed < 700) return;
    stale = false; surveyed = now; walls = [];
    [].forEach.call(document.querySelectorAll(WALLS), function (el) {
      var r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < window.innerHeight) walls.push({ el: el, l: r.left, t: r.top, r: r.right, b: r.bottom });
    });
  }
  // does the straight line from a to b cross this box?
  function crosses(w, ax, ay, bx, by) {
    var t0 = 0, t1 = 1, dx = bx - ax, dy = by - ay, p = [-dx, dx, -dy, dy], q = [ax - w.l, w.r - ax, ay - w.t, w.b - ay], i, r;
    for (i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; continue; }
      r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
    }
    return true;
  }
  // Can a mark at (x, y) see the pointer within this distance? own is an element the mark lives in.
  K.sees = function (x, y, far, own) {
    var m = K.mouse, i, w;
    if (!m.here || Math.hypot(m.x - x, m.y - y) > far) return false;
    if (m.over && m.over.closest && m.over.closest('a, button')) return true;   // on something to press, it is always seen
    survey();
    for (i = 0; i < walls.length; i++) {
      w = walls[i];
      if (own && (w.el === own || w.el.contains(own))) continue;
      if (m.x >= w.l && m.x <= w.r && m.y >= w.t && m.y <= w.b) continue;        // the pointer is on it, not behind it
      if (x >= w.l && x <= w.r && y >= w.t && y <= w.b) continue;
      if (crosses(w, x, y, m.x, m.y)) return false;
    }
    return true;
  };

  /* ---------- what a mark does about it ---------- */
  function Mind() {
    this.state = 0;   // 0 asleep, 1 watching, 2 looking for the pointer
    this.turn = 0; this.look = 0; this.pitch = 0; this.tilt = 0; this.blink = 0; this.live = false;
    this.left = 0; this.hop = 0; this.side = 1; this.aim = [0, 0, 0]; this.wink = 1.5 + Math.random() * 3; this.shut = 0;
  }
  function ease(from, to, rate, dt) { return Math.abs(to - from) < 0.0005 ? to : from + (to - from) * Math.min(1, dt * rate); }
  // sees: can it see the pointer now. (dx, dy): where the pointer is from its middle, in its own widths.
  Mind.prototype.step = function (dt, sees, dx, dy) {
    var look = 0, pitch = 0, tilt = 0, rate = 16;
    if (sees) this.state = 1;
    else if (this.state === 1) { this.state = 2; this.left = 1.5 + Math.random() * 0.5; this.hop = 0; this.side = this.look < 0 ? 1 : -1; }
    if (this.state === 2) {
      this.left -= dt; this.hop -= dt;
      if (this.left <= 0) this.state = 0;
      else if (this.hop <= 0) {
        // a quick glance to the other side, a little off each time
        this.hop = 0.16 + Math.random() * 0.2;
        this.aim = [this.side * (0.45 + Math.random() * 0.55), Math.random() * 0.7 - 0.25, this.side * (Math.random() * 5)];
        this.side = -this.side;
      }
      look = this.aim[0]; pitch = this.aim[1]; tilt = this.aim[2]; rate = 26;
    } else if (this.state === 1) {
      look = K.clamp(dx / 1.5, -1, 1);
      pitch = K.clamp(dy / 1.2, -0.7, 1);                                        // it leans further down than up
      tilt = K.clamp(dx / 2, -1, 1) * K.clamp(dy / 2, -1, 1) * 9;                 // straight up or down, the visor stays level
    }
    var awake = this.state !== 0;
    this.turn = ease(this.turn, awake ? 1 : 0, awake ? 9 : 6, dt);
    this.look = ease(this.look, look, rate, dt);
    this.pitch = ease(this.pitch, awake ? pitch : 0, rate * 0.7, dt);
    this.tilt = ease(this.tilt, awake ? tilt : 0, rate * 0.6, dt);
    this.live = awake;
    // it blinks now and then while it watches
    if (this.state === 1) { this.wink -= dt; if (this.wink <= 0) { this.wink = 2.2 + Math.random() * 3.5; this.shut = 0.16; } }
    if (this.shut > 0) { this.shut -= dt; this.blink = Math.sin(Math.max(0, this.shut) / 0.16 * Math.PI); } else this.blink = 0;
  };
  Mind.prototype.winkNow = function () { this.shut = 0.16; };

  K.Seal = Seal;
  K.Mind = Mind;
  K.sealSvg = function (cls) {
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'seal' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    return svg;
  };
  // Give one svg a mind of its own. far(size) says how close the pointer must come, in pixels.
  K.watch = function (svg, far, own) {
    var s = new Seal(svg), mind = new Mind();
    if (K.calm()) return { seal: s, mind: mind };
    K.frame(svg, function (t, dt) {
      var r = svg.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, w = Math.max(1, r.width);
      mind.step(dt, K.sees(x, y, far(w), own), (K.mouse.x - x) / w, (K.mouse.y - y) / w);
      s.take(mind);
    });
    return { seal: s, mind: mind };
  };

  [].forEach.call(document.querySelectorAll('[data-seal="pointer"]'), function (svg) {
    K.watch(svg, function (w) { return Math.max(200, w * 3); });
  });

  // A button with a small mark of its own. It watches the pointer, and blinks when the button is pressed.
  [].forEach.call(document.querySelectorAll('[data-pal]'), function (btn) {
    var svg = K.sealSvg('pal'), it;
    btn.insertBefore(svg, btn.firstChild);
    it = K.watch(svg, function () { return Math.max(170, btn.offsetWidth * 0.9); }, btn);
    btn.addEventListener('pointerdown', function () { it.mind.winkNow(); K.cue('tick'); });
  });

  [].forEach.call(document.querySelectorAll('[data-seal="scroll"]'), function (svg) {
    var s = new Seal(svg), mind = new Mind(), scene = document.getElementById('turn-scene'), notch = -1, up = null;
    if (!scene) return;
    K.frame(scene, function (t, dt) {
      var calm = K.calm(), p = K.progress(scene), r = svg.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, w = Math.max(1, r.width);
      // as in the film: the P turns onto its side, the head looks about, then it turns back into the P
      var want = calm ? 1 : Math.min(K.span(p, 0.1, 0.42), 1 - K.span(p, 0.74, 0.97));
      var sees = !calm && want > 0.5 && K.sees(x, y, w * 1.4, svg);
      mind.step(dt, sees, (K.mouse.x - x) / (w * 0.7), (K.mouse.y - y) / (w * 0.7));
      s.turn = calm ? want : ease(s.turn, want, 12, dt);
      // it turns with the sound of a wheel, one tooth at a time, and the head says so when it wakes or sleeps
      if (!calm) {
        var tooth = Math.round(s.turn * 9), awake = want > 0.5;
        if (notch >= 0 && tooth !== notch) K.cue('ratchet', { rate: 0.85 + s.turn * 0.4 });
        if (up !== null && awake !== up) K.cue(awake ? 'wake' : 'sleep');
        notch = tooth; up = awake;
      }
      // with a mouse the eye follows it; without one it slides across as the page moves on
      s.look = mind.state ? mind.look : ease(s.look, want < 0.5 && !calm ? -1 : K.lerp(-0.9, 0.9, K.span(p, 0.4, 0.74)), 9, dt);
      s.pitch = mind.pitch; s.tilt = mind.tilt * 0.5; s.blink = mind.blink;
      s.live(mind.live && want > 0.5);
      s.draw();
    });
  });
})();
