/* Block city. The name پویا is set in square Kufic, the brick lettering on Persian buildings, so the
   letters are already made of blocks: one block for every square. Small robots live here. They fetch
   blocks from two stacks and build the name, then keep it in order, and they take the short way:
   over the letters, with a jump up and a jump down.
   Blocks rise under the pointer. Press a letter block and it drops out, and a robot comes to put it
   back. Press the ground and the nearest robot walks over. After "Block city" on the mood board.

   The pointer carries a bubble. Bring it up under a robot and the robot is knocked into the air with
   the speed the bubble arrived at. It goes straight up, falls straight back to the square it left,
   bounces once and carries on. Hold the bubble still under it and it sits on top. */
(function () {
  'use strict';
  var box = document.getElementById('city');
  if (!box) return;

  // Read right to left: pe, vav, ye, alef. One character is one block.
  var WORD = [
    '#..............',
    '#..............',
    '#..............',
    '#....#.###....#',
    '#....#.#.#....#',
    '######.########',
    '.........#.....',
    '.......###.....',
    '..#.#.......#.#',
    '...............',
    '.............#.'
  ];
  var RX = 6, RY = 4, WAVE = 0.8, REACH = 3.4, TALL = 1.5, FLAT = 0.35, PACE = 6.5, CREW = 6;
  var C = WORD[0].length + RX * 2, R = WORD.length + RY * 2, N = C * R;
  var ON = new Uint8Array(N);       // a letter stands here
  var UP = new Uint8Array(N);       // its block is in place
  var HELD = new Uint8Array(N);     // a robot is on its way to this letter block
  var SHUT = new Uint8Array(N);     // robots cannot go here: only the two stacks
  var Z = new Float32Array(N), V = new Float32Array(N), i, r, x, k;
  for (r = 0; r < WORD.length; r++) for (x = 0; x < WORD[0].length; x++) if (WORD[r].charAt(x) === '#') { k = (r + RY) * C + x + RX; ON[k] = UP[k] = 1; }
  // two stacks of spare blocks, in opposite corners
  var STACKS = [(R - 2) * C + 2, 1 * C + C - 3];
  STACKS.forEach(function (q) { SHUT[q] = 1; });
  function rest(q) { return ON[q] && UP[q] ? TALL : FLAT; }
  for (i = 0; i < N; i++) Z[i] = rest(i);

  // T[ground or letter][height step] = [top, front, side]; SPARE = [top, front, side]; BOT = [top, side] of a robot's body
  var T, BOT, SPARE, DARK = K.paint.ink;
  function colours() {
    T = [K.paint.ground, K.paint.bone].map(function (h) {
      return [0, 1, 2, 3].map(function (s) { return [K.shade(h, s * 0.07), K.shade(h, -0.24), K.shade(h, -0.46)]; });
    });
    BOT = [K.paint.bone, K.shade(K.paint.bone, -0.3)];
    SPARE = [K.paint.bone, K.shade(K.paint.bone, -0.24), K.shade(K.paint.bone, -0.46)];
  }
  colours();
  K.onTheme(colours);

  var g = null, p = K.pointer(box), S, ax, ay, bx, by, up, ox, oy, drop = null, press = 0, calm = K.calm();
  // A drawing without vanishing points: one step along a row, one step down a column and one step up
  // always move the same distance on screen.
  function layout(q) {
    g = q;
    S = Math.min(g.w * 0.98 / (C * 0.93 + R * 0.4), g.h * 0.94 / (C * 0.22 + R * 0.7 + 3.6));
    ax = 0.93 * S; ay = 0.22 * S; bx = -0.4 * S; by = 0.7 * S; up = 0.86 * S;
    ox = (g.w - C * ax - R * bx) / 2;
    oy = (g.h - C * ay - R * by + 2.6 * up) / 2;
  }
  K.canvas(box, layout);

  function sx(cx, cr) { return ox + cx * ax + cr * bx; }
  function sy(cx, cr, z) { return oy + cx * ay + cr * by - z * up; }
  function quad(x0, y0, x1, y1, x2, y2, x3, y3, fill) {
    var c = g.ctx;
    c.fillStyle = fill;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.fill();
  }
  // a solid from (x0, r0) to (x1, r1) on the ground, from height z0 to z1: its top, front and right side
  function solid(x0, r0, x1, r1, z0, z1, pal) {
    quad(sx(x0, r1), sy(x0, r1, z1), sx(x1, r1), sy(x1, r1, z1), sx(x1, r1), sy(x1, r1, z0), sx(x0, r1), sy(x0, r1, z0), pal[1]);
    quad(sx(x1, r0), sy(x1, r0, z1), sx(x1, r1), sy(x1, r1, z1), sx(x1, r1), sy(x1, r1, z0), sx(x1, r0), sy(x1, r0, z0), pal[2]);
    quad(sx(x0, r0), sy(x0, r0, z1), sx(x1, r0), sy(x1, r0, z1), sx(x1, r1), sy(x1, r1, z1), sx(x0, r1), sy(x0, r1, z1), pal[0]);
  }

  // which block is under a point on screen: the nearest one whose top or front the point falls on
  function pick(px, py) {
    var q, cx, cr, X, Y, det = ax * by - bx * ay, a, b, z;
    for (q = N - 1; q >= 0; q--) {
      cx = q % C; cr = (q - cx) / C; z = Z[q];
      X = px - sx(cx, cr); Y = py - sy(cx, cr, z);
      a = (X * by - Y * bx) / det; b = (Y * ax - X * ay) / det;
      if (a >= 0 && a < 1 && b >= 0 && b < 1) return q;
      // the front face hangs below the near edge of the top
      X = px - sx(cx, cr + 1); Y = py - sy(cx, cr + 1, z);
      if (X >= 0 && X < ax && Y >= X * ay / ax && Y < X * ay / ax + (z + 0.8) * up && ON[q] && UP[q]) return q;
    }
    return -1;
  }
  function ground(px, py) {
    var X = px - ox, Y = py - oy + up * FLAT, det = ax * by - bx * ay;
    return [(X * by - Y * bx) / det, (Y * ax - X * ay) / det];
  }

  /* ---------- the robots ---------- */
  var STEP = [1, -1, C, -C], seenAt = new Int32Array(N), cameFrom = new Int32Array(N), queue = new Int32Array(N), stamp = 0;
  function beside(a, b) { var d = Math.abs(a - b); return d === C || (d === 1 && Math.floor(a / C) === Math.floor(b / C)); }
  // the shortest walk from one square to the nearest square that passes the test, as a list of squares
  function route(from, test) {
    var head = 0, tail = 0, q, n, s, path;
    stamp++;
    queue[tail++] = from; seenAt[from] = stamp; cameFrom[from] = -1;
    while (head < tail) {
      q = queue[head++];
      if (test(q)) { path = []; while (q !== from) { path.push(q); q = cameFrom[q]; } return path.reverse(); }
      for (s = 0; s < 4; s++) {
        n = q + STEP[s];
        if (n < 0 || n >= N || seenAt[n] === stamp || SHUT[n] || !beside(q, n)) continue;
        seenAt[n] = stamp; cameFrom[n] = q; queue[tail++] = n;
      }
    }
    return null;
  }
  function nextTo(target) { return function (q) { return beside(q, target); }; }
  function free() { var q; do { q = Math.floor(Math.random() * N); } while (SHUT[q]); return q; }

  var bots = [];
  // air: how far above its square a robot is, in pixels. v: how fast it is rising, in pixels a second.
  for (i = 0; i < CREW; i++) bots.push({ at: 0, to: 0, s: 1, path: [], job: null, carry: false, wait: Math.random() * 1.5, hop: 0, dx: 0, dr: 1, look: 0, air: 0, v: 0, cx: 0, cr: 0, z: 0 });
  // start spread out, where a walk to both stacks exists
  bots.forEach(function (b) { do { b.at = b.to = free(); } while (ON[b.at] || !route(b.at, nextTo(STACKS[0]))); });
  // the name is nearly finished when the page opens: a few blocks are still to be set
  if (!calm) (function () {
    var all = [], q;
    for (q = 0; q < N; q++) if (ON[q]) all.push(q);
    for (i = 0; i < 7; i++) { q = all.splice(Math.floor(Math.random() * all.length), 1)[0]; UP[q] = 0; Z[q] = FLAT; }
  })();

  function face(b, from, to) { var d = to - from; b.dx = d === 1 ? 1 : d === -1 ? -1 : 0; b.dr = d === C ? 1 : d === -C ? -1 : 0; }
  function send(b, path, job) { b.path = path; b.job = job; }
  function think(b) {
    var q, tries, path, stack;
    // a letter block that is down and that nobody has claimed comes first
    for (q = 0, tries = []; q < N; q++) if (ON[q] && !UP[q] && !HELD[q]) tries.push(q);
    if (tries.length) {
      q = tries[Math.floor(Math.random() * tries.length)];
      stack = STACKS[Math.abs(q % C - STACKS[0] % C) + Math.abs(Math.floor(q / C) - Math.floor(STACKS[0] / C)) < Math.abs(q % C - STACKS[1] % C) + Math.abs(Math.floor(q / C) - Math.floor(STACKS[1] / C)) ? 0 : 1];
      path = route(b.at, nextTo(stack));
      if (path && route(b.at, nextTo(q))) { HELD[q] = 1; return send(b, path, { kind: 'fetch', block: q, stack: stack }); }
    }
    if (Math.random() < 0.55) {
      // look a letter block over: walk up to it and give it a knock
      for (tries = 0; tries < 8; tries++) {
        q = Math.floor(Math.random() * N);
        if (!ON[q] || !UP[q]) continue;
        path = route(b.at, nextTo(q));
        if (path) return send(b, path, { kind: 'knock', block: q });
      }
    }
    q = free();
    path = route(b.at, function (s) { return s === q; });
    if (path) send(b, path, { kind: 'stroll' });
  }
  function arrive(b) {
    var j = b.job, path;
    b.job = null;
    if (!j) return;
    if (j.kind === 'fetch') {
      face(b, b.at, j.stack);
      b.carry = true; b.hop = 1; b.wait = 0.35;
      path = route(b.at, nextTo(j.block));
      if (path) send(b, path, { kind: 'set', block: j.block }); else { b.carry = false; HELD[j.block] = 0; }
    } else if (j.kind === 'set') {
      face(b, b.at, j.block);
      b.carry = false; b.hop = 1; b.wait = 0.5;
      UP[j.block] = 1; HELD[j.block] = 0; V[j.block] += 7;
    } else if (j.kind === 'knock') {
      face(b, b.at, j.block);
      b.hop = 1; b.wait = 0.5 + Math.random() * 0.8;
      if (UP[j.block]) V[j.block] += 5.5;
    } else if (j.kind === 'call') {
      b.hop = 1.6; b.wait = 0.9; b.dx = 0; b.dr = 1;
    } else b.wait = 0.4 + Math.random() * 1.6;
  }
  function crew(dt) {
    bots.forEach(function (b) {
      if (b.hop > 0) b.hop = Math.max(0, b.hop - dt * 2.6);
      if (b.air > 0 || b.v > 0) return;          // in the air it does nothing but come down
      if (b.s < 1) {
        b.s += dt * PACE;
        if (b.s >= 1) { b.s = 1; b.at = b.to; if (!b.path.length) arrive(b); }
        return;
      }
      if (b.wait > 0) { b.wait -= dt; return; }
      if (b.path.length) { b.to = b.path.shift(); face(b, b.at, b.to); b.s = 0; return; }
      if (b.job) return arrive(b);
      think(b);
    });
  }

  p.on('down', function () {
    var q = pick(p.x, p.y), m, best = null, far = 1e9, path;
    drop = { x: p.x, y: p.y, t: 0 };
    if (calm) return;
    if (q >= 0 && ON[q] && UP[q]) { UP[q] = 0; V[q] -= 4; return; }
    // the ground: call the nearest robot that is not carrying anything
    m = ground(p.x, p.y);
    q = K.clamp(Math.floor(m[1]), 0, R - 1) * C + K.clamp(Math.floor(m[0]), 0, C - 1);
    if (SHUT[q]) return;
    bots.forEach(function (b) {
      var d = Math.abs(b.at % C - q % C) + Math.abs(Math.floor(b.at / C) - Math.floor(q / C));
      if (!b.carry && !(b.job && b.job.kind === 'fetch') && d < far) { far = d; best = b; }
    });
    if (!best) return;
    path = route(best.s < 1 ? best.to : best.at, function (s) { return s === q; });
    if (path) { best.wait = 0; send(best, path, { kind: 'call' }); }
  });

  /* ---------- the bubble ---------- */
  // where a robot stands: its place on the grid and the height of the ground under it
  function where(b) {
    var e = K.smooth(b.s), fx = b.at % C, fr = (b.at - fx) / C, tx = b.to % C, tr = (b.to - tx) / C, climb = Math.abs(Z[b.to] - Z[b.at]);
    b.cx = K.lerp(fx, tx, e) + 0.5; b.cr = K.lerp(fr, tr, e) + 0.5;
    // a step is a small bob; a step onto or off a block is a jump
    b.z = K.lerp(Z[b.at], Z[b.to], e) + Math.sin(Math.PI * K.clamp(b.hop, 0, 1)) * 0.5 + (b.s < 1 ? Math.sin(Math.PI * b.s) * (climb > 0.6 ? 0.9 : 0.1) : 0);
  }
  var bubble = { x: 0, y: 0, on: false, pop: 0 };
  function toss(dt) {
    var live = p.inside && !p.touch, rb = 0.6 * S, rr = 0.5 * S, both = rb + rr, pull = 70 * S;
    var rise = live && performance.now() - p.moved < 90 ? -p.vy : 0;     // how fast the bubble is going up
    // a fast bubble is followed along its way, so it cannot pass through a robot between two frames
    var steps = live && bubble.on ? K.clamp(Math.ceil(Math.hypot(p.x - bubble.x, p.y - bubble.y) / (rr * 0.8)), 1, 8) : 1;
    bots.forEach(function (b) {
      var X, base, j, fx, fy, dx, dy, reach, rel, room, q;
      where(b);
      X = sx(b.cx, b.cr); base = sy(b.cx, b.cr, b.z + 0.55);               // the middle of the robot, standing
      room = Math.max(0, base - rr * 1.7);                                // it never leaves the top of the picture
      if (live) for (j = 1; j <= steps; j++) {
        fx = bubble.on ? K.lerp(bubble.x, p.x, j / steps) : p.x; fy = bubble.on ? K.lerp(bubble.y, p.y, j / steps) : p.y;
        dx = fx - X; dy = fy - (base - b.air);
        if (Math.abs(dx) >= both || dy <= rr * 0.2) continue;             // beside it or above it: nothing happens
        if (rise < -3 * S && b.air <= 0) continue;                        // on its way down it leaves a standing robot alone
        reach = Math.sqrt(both * both - dx * dx);
        if (dy >= reach) continue;                                        // under it, not yet touching
        // touching from underneath: it is pushed up out of the bubble's way, and takes the bubble's speed
        b.air = Math.min(room, b.air + Math.min(reach - dy, Math.max(rise, 7 * S) * dt * 1.3));
        rel = rise - b.v;
        if (rel > 0) {
          b.v = Math.min(rel < 3.5 * S ? rise : rise + rel * 0.35, Math.sqrt(2 * pull * Math.max(0, room - b.air)));
          if (rel > 9 * S) { bubble.pop = 1; K.cue('pop'); }
        }
      }
      if (b.air > 0 || b.v > 0) {
        b.v -= pull * dt; b.air = Math.min(room, b.air + b.v * dt);
        if (b.air <= 0) {
          // down again: the square gives under it, and after a hard fall it bounces once
          q = b.s < 0.5 ? b.at : b.to;
          V[q] -= K.clamp(-b.v / up * 0.2, 0, 6);
          b.air = 0;
          if (b.v < -9 * S) b.v = -b.v * 0.28; else { b.v = 0; b.wait = Math.max(b.wait, 0.25); }
        }
      }
    });
    bubble.x = p.x; bubble.y = p.y; bubble.on = live;
    bubble.pop = Math.max(0, bubble.pop - dt * 4.5);
  }

  // a flat round slab lying on the ground plane, from height z0 to z1
  function puck(cx, cr, rad, z0, z1, top, side) {
    var c = g.ctx, n = Math.max(1, Math.ceil((z1 - z0) * up / 1.5)), j, z;
    for (j = 0; j <= n; j++) {
      z = K.lerp(z0, z1, j / n);
      c.fillStyle = j === n ? top : side;
      c.save();
      c.transform(ax, ay, bx, by, sx(cx, cr), sy(cx, cr, z));
      c.beginPath(); c.arc(0, 0, rad, 0, Math.PI * 2);
      c.restore();
      c.fill();
    }
  }
  // A robot: a low round body with a ball sitting on it for a head. The head is the mark: a visor, a socket and a dot.
  // It is all one white. The dot turns red while the pointer is close.
  function drawBot(b, near) {
    var c = g.ctx, cx = b.cx, cr = b.cr, z = b.z + b.air / up;
    // in the air it leaves a shadow on its square, smaller the higher it is
    if (b.air > 2) puck(cx, cr, 0.36 * (1 - 0.5 * Math.min(1, b.air / (9 * up))), b.z + 0.02, b.z + 0.02, T[0][0][2], T[0][0][2]);
    var zb = z + 0.42, rad = 0.33 * S, hx = sx(cx, cr), hy = sy(cx, cr, zb + 0.34), side = b.dx > 0 ? 1 : b.dx < 0 ? -1 : 0, seen = b.dr > 0 || (!b.dx && !b.dr) || b.dx !== 0;
    puck(cx, cr, 0.4, z, zb, BOT[0], BOT[1]);
    c.fillStyle = BOT[0];
    c.beginPath(); c.arc(hx, hy, rad, 0, Math.PI * 2); c.fill();
    c.fillStyle = DARK;
    c.fillRect(hx - rad, hy + rad * 0.06, rad * 2, rad * 0.24);                     // the visor
    if (seen && b.dr >= 0) {
      c.beginPath(); c.arc(hx + side * rad * 0.42, hy - rad * 0.3, rad * 0.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = near ? K.paint.live : BOT[0];
      c.beginPath(); c.arc(hx + side * rad * 0.5, hy - rad * 0.27, rad * 0.19, 0, Math.PI * 2); c.fill();
    }
    if (b.carry) solid(cx - 0.28, cr - 0.28, cx + 0.28, cr + 0.28, zb + 0.9, zb + 1.46, SPARE);
  }

  var order = [];   // which robots to draw after each square, so nearer blocks cover them
  for (i = 0; i < N; i++) order.push(null);

  K.frame(box, function (t, dt) {
    var m, ring = null, rr, hi, dx, dy, want, e, q, b, z, X, Y, pal, zr, zf, h;
    press += ((p.down ? 1 : 0) - press) * Math.min(1, dt * 8);
    // left alone, a soft swell wanders through the city
    m = p.inside ? ground(p.x, p.y) : [C * (0.5 + 0.42 * Math.sin(t * 0.7)), R * (0.5 + 0.3 * Math.sin(t * 1.3))];
    rr = 1 / (REACH * REACH * (1 + press * 1.5));
    hi = (p.inside ? 3.0 : 1.5) * (1 + press * 0.7);
    if (drop) {
      drop.t += dt;
      ring = { c: ground(drop.x, drop.y), t: drop.t };
      if (drop.t > 2.2) drop = null;
    }
    for (r = 0, k = 0; r < R; r++) for (x = 0; x < C; x++, k++) {
      if (calm) { Z[k] = rest(k); continue; }
      dx = x + 0.5 - m[0]; dy = r + 0.5 - m[1];
      want = rest(k) + WAVE * (ON[k] && UP[k] ? 0.6 : 0.3) * (1 + Math.sin(x * 0.42 + r * 0.3 - t * 2.4)) + hi * Math.exp(-(dx * dx + dy * dy) * rr);
      if (ring) {
        e = Math.hypot(x + 0.5 - ring.c[0], r + 0.5 - ring.c[1]) - ring.t * 17;
        want += 2.4 * Math.exp(-e * e * 0.3) * (1 - ring.t / 2.2);
      }
      V[k] += ((want - Z[k]) * 150 - V[k] * 15) * dt;
      Z[k] += V[k] * dt;
    }
    if (!calm) { crew(dt); toss(dt); } else bots.forEach(where);
    for (i = 0; i < bots.length; i++) {
      b = bots[i]; q = Math.max(b.at, b.to);
      (order[q] = order[q] || []).push(b);
    }

    g.ctx.clearRect(0, 0, g.w, g.h);
    // back to front. A side is drawn only as far down as the neighbour in front of it leaves it visible.
    for (r = 0; r < R; r++) for (x = 0; x < C; x++) {
      k = r * C + x;
      z = Z[k]; X = sx(x, r); Y = sy(x, r, z);
      pal = T[ON[k]][z < 1.2 ? 0 : z < 2.4 ? 1 : z < 3.6 ? 2 : 3];
      zr = x < C - 1 ? Z[k + 1] : -0.8; zf = r < R - 1 ? Z[k + C] : -0.8;
      if (zf < z) { h = (z - zf) * up + 1; quad(X + bx, Y + by, X + bx + ax, Y + by + ay, X + bx + ax, Y + by + ay + h, X + bx, Y + by + h, pal[1]); }
      if (zr < z) { h = (z - zr) * up + 1; quad(X + ax, Y + ay, X + bx + ax, Y + by + ay, X + bx + ax, Y + by + ay + h, X + ax, Y + ay + h, pal[2]); }
      quad(X, Y, X + ax, Y + ay, X + ax + bx, Y + ay + by, X + bx, Y + by, pal[0]);
      if (k === STACKS[0] || k === STACKS[1]) {
        solid(x + 0.14, r + 0.14, x + 0.86, r + 0.86, z, z + 0.5, SPARE);
        solid(x + 0.2, r + 0.2, x + 0.8, r + 0.8, z + 0.56, z + 1.06, SPARE);
        solid(x + 0.26, r + 0.26, x + 0.74, r + 0.74, z + 1.12, z + 1.6, SPARE);
      }
      if (order[k]) {
        for (i = 0; i < order[k].length; i++) {
          b = order[k][i];
          drawBot(b, b.air > 0 || (p.inside && !p.touch && Math.hypot(b.at % C + 0.5 - m[0], Math.floor(b.at / C) + 0.5 - m[1]) < 5));
        }
        order[k] = null;
      }
    }
    // the bubble, on top of everything. It swells for a moment when it lands a hit.
    if (!calm && p.inside && !p.touch) {
      g.ctx.strokeStyle = K.paint.bone;
      g.ctx.lineWidth = Math.max(1.5, S * 0.09);
      g.ctx.beginPath(); g.ctx.arc(p.x, p.y, 0.6 * S * (1 + 0.3 * bubble.pop) - g.ctx.lineWidth / 2, 0, Math.PI * 2); g.ctx.stroke();
    }
  });
})();
