/* An arm to steer. It stands on the bench, and its reach is sized so that no part of it can leave the
   frame. While the pointer moves, the claw follows it; press to close the claw on a block. Let go
   while the claw is moving fast and the block is thrown, and the arm catches it out of the air.
   When the pointer rests or leaves, the arm gets on with things of its own: it stacks the blocks,
   takes the stack apart, tosses one up and catches it, raps the bench, snaps its claw.

   It knows what is solid. The claw stops against the side of a block and on top of one, it goes
   round its own stand, and the forearm lifts over a stack sooner than pass through it.

   It moves as if through thick air. However far away the pointer is, the claw is pulled no harder
   than a short leash would pull it, so it travels at one steady speed and eases in at the end. A claw
   that was held back by a block does not shoot off when the way opens. A thrown block takes its speed
   from the claw alone, so it cannot leave faster than the claw can move. */
(function () {
  'use strict';
  var box = document.getElementById('arm');
  if (!box) return;
  var P = K.paint, g = null, p = K.pointer(box);
  var size, bench, S, L1, L2, far, slots = [], blocks = null;
  var tip = { x: 0, y: 0, vx: 0, vy: 0 }, carrot = { x: 0, y: 0 }, grip = 0, held = null, want = 0;
  var plan = [], clock = 0, pause = 1, building = true, gapNow = 0, chase = 0, placing = false, GRAVITY = 2600;

  function low() { return bench - size / 2; }
  function layout(q) {
    g = q;
    size = Math.max(24, Math.min(g.w * 0.06, g.h * 0.085));     // one block
    bench = Math.round(g.h * 0.9);                              // top of the bench
    S = { x: g.w / 2, y: bench - size * 1.05 };                 // the shoulder, on its stand
    // as long as the frame allows: straight up it stays under the top edge, sideways inside the walls
    var L = Math.min(S.y - size * 0.9, g.w / 2 - size * 0.8);
    L1 = L * 0.52; L2 = L * 0.48;
    // the furthest the claw can carry a block sideways at carrying height, and three places on each side
    far = Math.sqrt(Math.max(1, (L - 3) * (L - 3) - size * 3.75 * size * 3.75)) - 3;
    far = Math.min(far, g.w / 2 - size * 0.8);
    var near = size * 2.4, gap = Math.max(size * 1.12, (far - near) / 2);
    slots = [];
    [-1, 1].forEach(function (side) { for (var j = 0; j < 3; j++) if (near + gap * j <= far + 1) slots.push(S.x + side * (near + gap * j)); });
    if (!blocks) {
      blocks = [0, 1, 2].map(function (n) { return { x: slots[[0, slots.length - 1, 1][n] % slots.length], y: low(), vx: 0, vy: 0, fly: false, c: n === 1 ? 'ground' : 'accent' }; });
      tip.x = carrot.x = S.x + size * 2; tip.y = carrot.y = bench - size * 4;
    } else blocks.forEach(function (b, n) { if (b !== held) { b.x = slots[(n * 2) % slots.length]; b.y = low(); b.vx = b.vy = 0; b.fly = false; } });
    plan = [];
  }
  K.canvas(box, layout);

  /* ---------- the blocks ---------- */
  // what a block would come to rest on at this x: the bench, or the highest block under it
  function floorAt(x, self) {
    var y = bench, i, b;
    for (i = 0; i < blocks.length; i++) {
      b = blocks[i];
      if (b !== self && b !== held && !b.fly && Math.abs(b.x - x) < size * 0.96 && (!self || b.y > self.y)) y = Math.min(y, b.y - size / 2);
    }
    return y;
  }
  function clearOnTop(b) { return !b.fly && blocks.every(function (o) { return o === b || o.fly || Math.abs(o.x - b.x) >= size * 0.96 || o.y > b.y; }); }
  function settle(dt) {
    blocks.slice().sort(function (a, b) { return b.y - a.y; }).forEach(function (b) {
      if (b === held) return;
      // nothing rests on the stand: a block let go there slides off to the side
      if (!b.fly && Math.abs(b.x - S.x) < size * 2.3) b.x += (b.x < S.x ? -1 : 1) * size * 5 * dt;
      if (b.fly) {
        // thrown: it flies, comes off the walls and the sides of the other blocks, and lands
        // the air slows it, sideways most of all, so a hard throw still comes down within reach
        b.free -= dt;
        b.vx *= Math.exp(-2.6 * dt); b.vy *= Math.exp(-0.7 * dt);
        b.x += b.vx * dt;
        if (b.x < size / 2) { b.x = size / 2; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > g.w - size / 2) { b.x = g.w - size / 2; b.vx = -Math.abs(b.vx) * 0.4; }
        blocks.forEach(function (o) {
          if (o === b || o === held || o.fly || Math.abs(o.x - b.x) >= size || b.y < o.y - size * 0.7 || b.y > o.y + size) return;
          b.x = o.x + (b.x < o.x ? -1 : 1) * size; b.vx = -b.vx * 0.3;
        });
        if (b.y < size / 2 && b.vy < 0) { b.y = size / 2; b.vy = -b.vy * 0.3; }
      }
      var y = floorAt(b.x, b) - size / 2;
      if (b.y < y - 0.5) { b.vy += GRAVITY * dt; b.y = Math.min(y, b.y + b.vy * dt); if (b.y === y) { b.vy = 0; b.vx = 0; b.fly = false; } }
      else { b.y = y; b.vy = 0; b.vx = 0; b.fly = false; }
    });
  }
  // Everything solid the claw could run into: the blocks it is not holding, and its own stand.
  function solids() {
    var list = [{ x: S.x, half: size * 1.05, top: S.y - size * 0.62 }];
    blocks.forEach(function (o) { if (o !== held && !o.fly) list.push({ x: o.x, half: size / 2, top: o.y - size / 2, block: o }); });
    return list;
  }
  // Keep the claw, and the block in it, out of everything solid. from: where the claw was a moment ago.
  function fence(from) {
    var half = held ? size * 0.5 : gapNow + size * 0.24, drop = held ? size / 2 : size * 0.36;
    solids().forEach(function (o) {
      var dx = tip.x - o.x, clear = o.half + half + 1;
      if (tip.y + drop <= o.top + 2 || Math.abs(dx) >= clear) return;          // above it, or beside it
      if (!held && o.block && Math.abs(dx) < size * 0.34) return;               // open jaws, one on each side of it
      if (Math.abs(from.x - o.x) >= clear - 3) { tip.x = o.x + (from.x < o.x ? -1 : 1) * clear; tip.vx = 0; }   // it came from the side: it stops at the side
      else { tip.y = o.top - drop; tip.vy = Math.min(0, tip.vy); }             // it came from above: it stops on top
    });
  }
  // The way to where the claw is wanted. If something solid stands in between, it goes up first,
  // then across above it, then down.
  function route(to) {
    var half = held ? size * 0.5 : gapNow + size * 0.24, drop = held ? size / 2 : size * 0.36;
    var lo = Math.min(tip.x, to.x) - half, hi = Math.max(tip.x, to.x) + half, need = 1e9;
    if (Math.abs(to.x - tip.x) <= size * 0.22) return to;
    solids().forEach(function (o) { if (o.x + o.half > lo && o.x - o.half < hi) need = Math.min(need, o.top - drop - size * 0.12); });
    need = Math.max(need, size * 1.4);
    if (tip.y <= need + 4 && to.y <= need) return to;              // nothing in the way at this height
    return tip.y > need + 4 ? { x: tip.x, y: need } : { x: to.x, y: need };
  }
  // does the straight run from a to b pass through a block? The links are this thick.
  function through(ax, ay, bx, by, thick) {
    return blocks.some(function (o) {
      if (o === held || o.fly) return false;
      var l = o.x - size / 2 - thick, r = o.x + size / 2 + thick, t = o.y - size / 2 - thick, i, u, x, y;
      for (i = 0; i <= 8; i++) { u = i / 8; x = ax + (bx - ax) * u; y = ay + (by - ay) * u; if (x > l && x < r && y > t) return true; }
      return false;
    });
  }

  /* ---------- working alone ---------- */
  function carryHeight() { return bench - size * 3.75; }
  function go(x, y, pace, grip, carrying) { plan.push({ x: x, y: y, pace: pace || 0.9, grip: grip || 0, carrying: !!carrying }); }
  function hold(time, grip, x, y) { plan.push({ wait: time, grip: grip || 0, x: x, y: y }); }
  // move one block: onto another, or to an empty place on the bench
  function planMove() {
    var movable = blocks.filter(clearOnTop), b, spots = [], x, y, top;
    if (!movable.length) return false;
    b = movable[Math.floor(Math.random() * movable.length)];
    slots.forEach(function (sx) {
      if (Math.abs(sx - b.x) < size * 0.5) return;
      var under = floorAt(sx, b);
      if (under >= bench - size * 2.2) spots.push([sx, under - size / 2]);        // no stack taller than three
    });
    // It builds a stack of three, then takes it apart again. While building, a block goes onto the
    // tallest stack it can; while clearing, onto an empty place on the bench.
    if (blocks.some(function (o) { return o.y < low() - size * 1.5; })) building = false;
    else if (blocks.every(function (o) { return o.y > low() - 1; })) building = true;
    var onto = spots.filter(function (s) { return s[1] < low() - 1; }), bare = spots.filter(function (s) { return s[1] > low() - 1; });
    if (building && onto.length) spots = onto.sort(function (a, c) { return a[1] - c[1]; }).slice(0, 1);
    else if (!building && bare.length) spots = bare;
    if (!spots.length) return false;
    x = spots[Math.floor(Math.random() * spots.length)]; y = x[1]; x = x[0];
    top = carryHeight();
    go(b.x, top, 1.1, 0);
    go(b.x, b.y, 0.8, 0);
    hold(0.3, 1);
    go(b.x, top, 0.8, 1, true);
    go(x, top, 1.0, 1, true);
    go(x, y, 0.7, 1, true);
    hold(0.25, 0);
    go(x, Math.min(top, y - size * 1.6), 0.8, 0);
    return true;
  }
  // put down the block in the claw: onto the bench, or onto a stack while it is building
  function planPlace() {
    var b = held, spots = [], top = carryHeight(), x;
    if (!b) return false;
    slots.forEach(function (sx) { var under = floorAt(sx, b); if (under >= bench - size * 2.2) spots.push([sx, under - size / 2]); });
    if (!spots.length) return false;
    spots.sort(function (a, c) { return Math.abs(a[0] - tip.x) - Math.abs(c[0] - tip.x); });
    x = spots[Math.min(spots.length - 1, Math.floor(Math.random() * 2))];
    go(tip.x, top, 0.9, 1, true);
    go(x[0], top, 1.0, 1, true);
    go(x[0], x[1], 0.7, 1, true);
    hold(0.25, 0);
    go(x[0], Math.min(top, x[1] - size * 1.6), 0.8, 0);
    return true;
  }
  // pick a block up, throw it straight up and catch it on the way down
  function planToss() {
    var movable = blocks.filter(clearOnTop), b, top = carryHeight();
    if (!movable.length) return false;
    b = movable[Math.floor(Math.random() * movable.length)];
    go(b.x, top, 1.1, 0);
    go(b.x, b.y, 0.8, 0);
    hold(0.3, 1);
    go(b.x, top, 0.8, 1, true);
    go(S.x + (b.x < S.x ? -1 : 1) * far * 0.55, top, 1.0, 1, true);
    plan.push({ toss: true, grip: 0 });
    return true;
  }
  // rap the bench twice with a closed claw
  function planRap() {
    var x = slots[Math.floor(Math.random() * slots.length)], y = floorAt(x, null) - size * 0.36;
    go(x, y - size * 1.6, 1.1, 1); go(x, y, 1.6, 1); go(x, y - size * 0.9, 1.4, 1); go(x, y, 1.6, 1); go(x, y - size * 1.6, 1.1, 1);
  }
  // come up to the middle and snap the claw
  function planSnap() {
    var x = S.x + (Math.random() < 0.5 ? -1 : 1) * far * 0.45, y = bench - size * 5;
    go(x, y, 1.0, 0); hold(0.16, 1); hold(0.16, 0); hold(0.16, 1); hold(0.16, 0); hold(0.3, 0);
  }
  function think() {
    var n = Math.random();
    plan = [];
    if (held) { if (!planPlace()) hold(0.2, 0); }
    else if (n < 0.12) planRap(); else if (n < 0.2) planSnap(); else if (n < 0.42) { if (!planToss()) planSnap(); } else if (!planMove()) planSnap();
    clock = 0;
  }
  function work(dt) {
    var s, dx, dy, d, stepLen;
    if (pause > 0) { pause -= dt; return held ? 1 : 0; }
    if (!plan.length) { think(); pause = 0.25 + Math.random() * 0.7; return held ? 1 : 0; }
    s = plan[0]; clock += dt;
    if (s.wait !== undefined) { if (clock >= s.wait) { plan.shift(); clock = 0; } return s.grip; }
    if (s.toss) { plan.shift(); clock = 0; if (held) launch(0, -Math.sqrt(2 * GRAVITY * Math.max(size, tip.y - size * 2.2))); return 0; }
    dx = s.x - carrot.x; dy = s.y - carrot.y; d = Math.hypot(dx, dy); stepLen = g.h * s.pace * dt;
    if (d <= stepLen) { carrot.x = s.x; carrot.y = s.y; } else { carrot.x += dx / d * stepLen; carrot.y += dy / d * stepLen; }
    // done when the claw is there, or after too long: a place out of reach must not hold the arm for ever
    if ((d < 1 && Math.hypot(tip.x - s.x, tip.y - s.y) < 4) || clock > 3) { if (clock > 3) plan = []; else plan.shift(); clock = 0; }
    // the block it meant to carry is not in the claw: start over
    if (s.carrying && !held && clock > 0.4) plan = [];
    return s.grip;
  }

  // let go of the block in the claw with a speed of its own
  function launch(vx, vy) {
    held.vx = vx; held.vy = vy; held.fly = true;
    held.free = 0.22;          // the claw has to open before it can close on it again
    held = null; grip = 0.3; want = 0;
    chase = 2.6;
  }
  // A block is in the air and the claw is empty: go to where it is about to be, and close on it.
  function hunt() {
    var b = null, best = 1e9, lead = 0.07, x, y;
    blocks.forEach(function (o) { var d = Math.hypot(o.x - tip.x, o.y - tip.y); if (o.fly && d < best) { best = d; b = o; } });
    if (!b) return false;
    x = b.x + b.vx * lead; y = b.y + (b.vy + GRAVITY * lead / 2) * lead;
    if (b.vy < -160 || b.free > 0 || Math.hypot(x - S.x, y - size * 1.2 - S.y) > L1 + L2 - 4) {
      // still rising, or out of reach: it waits under where the block will come down
      carrot.x = K.clamp(x, S.x - far, S.x + far); carrot.y = K.clamp(b.y + size * 2.4, size * 2.4, carryHeight());
      return true;
    }
    carrot.x = x; carrot.y = y;
    if (best < size * 0.55) {
      // caught. It sets the block down before it listens to the pointer again
      held = b; b.fly = false; b.vx = b.vy = 0; grip = 1; want = 1; chase = 0;
      plan = []; clock = 0; pause = 0.2; placing = planPlace();
    }
    return true;
  }

  /* ---------- drawing ---------- */
  function line(x0, y0, x1, y1, w, colour) {
    var c = g.ctx;
    c.strokeStyle = colour; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  function joint(x, y, r) {
    var c = g.ctx;
    c.fillStyle = P.ink; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.fillStyle = P.bone; c.beginPath(); c.arc(x, y, r * 0.36, 0, 7); c.fill();
  }

  K.frame(box, function (t, dt) {
    var c = g.ctx, calm = K.calm(), steering, near = null, nearD = 1e9, open, aim, W, dx, dy, d, reach, a, b, e1, e2, E, T, palm, jawEnd, was, stiff = 90, drag = 17, tries, hunting = false;
    if (placing && !plan.length) placing = false;
    steering = !placing && p.inside && (performance.now() - p.moved < 1300 || p.down);
    if (chase > 0) chase -= dt;
    // a block in the air comes first: for a moment the arm stops listening and goes to catch it
    if (!held && !calm && (chase > 0 || !steering) && hunt()) { hunting = true; want = held ? 1 : 0; stiff = 420; drag = 38; }
    else if (steering) {
      carrot.x = p.x; carrot.y = p.y;
      blocks.forEach(function (o) { var q = Math.hypot(tip.x - o.x, tip.y - o.y); if (q < nearD) { nearD = q; near = o; } });
      // a finger cannot press while it steers, so on touch the claw closes when it reaches a block
      was = want;
      want = p.touch ? (held || nearD < size * 0.5 ? 1 : 0) : (p.down ? 1 : 0);
      // let go while the claw is moving fast, and the block is thrown
      if (held && was && !want) {
        // the throw takes its speed from the claw alone: a claw that is stuck throws nothing
        dx = tip.vx; dy = tip.vy;
        if (Math.hypot(dx, dy) > size * 5) launch(dx * 1.7, dy * 1.7 - size * 2);
      }
      plan = []; pause = 0.5;
    } else if (!calm) {
      want = work(dt);
    }
    carrot.x = K.clamp(carrot.x, size * 0.7, g.w - size * 0.7);
    // how low the claw may go: a held block rests on what is under it; an empty claw closes round the
    // top block of a stack, or stops with its jaws on the bench
    if (held) d = floorAt(carrot.x, held) - size / 2;
    else if (hunting) d = bench - size * 0.5;
    else {
      d = bench - size * 0.36;
      blocks.forEach(function (o) { if (Math.abs(o.x - carrot.x) < size * 0.7 && clearOnTop(o)) d = o.y; });
    }
    carrot.y = K.clamp(carrot.y, size * 1.4, d);

    // the claw follows with a little weight, and stops at anything solid. The pull on it is capped
    // (the leash), which gives it a top speed: leash * stiff / drag.
    was = { x: tip.x, y: tip.y };
    aim = hunting ? carrot : route(carrot);
    dx = aim.x - tip.x; dy = aim.y - tip.y; d = Math.hypot(dx, dy);
    a = g.h * (hunting ? 0.19 : 0.18);
    if (d > a) { dx *= a / d; dy *= a / d; }
    tip.vx += (dx * stiff - tip.vx * drag) * dt; tip.x += tip.vx * dt;
    tip.vy += (dy * stiff - tip.vy * drag) * dt; tip.y += tip.vy * dt;
    grip += (want - grip) * Math.min(1, dt * 14);
    gapNow = K.lerp(size * 0.84, held ? size * 0.5 : size * 0.08, grip);
    fence(was);

    // two links from shoulder to wrist, elbow up; the claw hangs straight down from the wrist.
    // If the forearm would pass through a block, the claw lifts until it clears.
    for (tries = 0; tries < 14; tries++) {
      W = { x: tip.x, y: tip.y - size * 1.2 };
      dx = W.x - S.x; dy = W.y - S.y; d = Math.hypot(dx, dy) || 1; reach = L1 + L2 - 2;
      if (d > reach) { dx *= reach / d; dy *= reach / d; d = reach; }
      if (d < size * 1.4) { dx *= size * 1.4 / d; dy *= size * 1.4 / d; d = size * 1.4; }
      W.x = S.x + dx; W.y = S.y + dy;
      a = Math.atan2(dy, dx);
      b = Math.acos(K.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      e1 = { x: S.x + L1 * Math.cos(a + b), y: S.y + L1 * Math.sin(a + b) };
      e2 = { x: S.x + L1 * Math.cos(a - b), y: S.y + L1 * Math.sin(a - b) };
      E = e1.y < e2.y ? e1 : e2;
      if (!through(E.x, E.y, W.x, W.y, size * 0.2) || tip.y < size * 1.5) break;
      tip.y -= size * 0.3; tip.vy = Math.min(0, tip.vy);
    }
    T = { x: W.x, y: W.y + size * 1.2 };   // where the claw closes
    tip.x = T.x; tip.y = T.y;

    // the blocks: one held, the others falling or resting
    if (!held && grip > 0.6) {
      blocks.forEach(function (o) { if (!held && Math.abs(T.x - o.x) < size * 0.55 && Math.abs(T.y - o.y) < size * 0.6) held = o; });
    }
    if (held && grip < 0.4) { held.vx = held.vy = 0; held = null; }
    if (held) { held.x = T.x; held.y = T.y; }
    settle(dt);

    c.clearRect(0, 0, g.w, g.h);
    c.fillStyle = P.ground; c.fillRect(0, bench, g.w, g.h - bench);
    blocks.forEach(function (o) { c.fillStyle = P[o.c]; c.fillRect(o.x - size / 2, o.y - size / 2, size, size); });
    // the stand
    c.fillStyle = P.ink;
    c.beginPath(); c.moveTo(S.x - size * 1.1, bench); c.lineTo(S.x - size * 0.6, bench - size * 0.9); c.lineTo(S.x + size * 0.6, bench - size * 0.9); c.lineTo(S.x + size * 1.1, bench); c.fill();
    line(S.x, S.y, E.x, E.y, size * 0.62, P.ink);
    line(E.x, E.y, W.x, W.y, size * 0.5, P.ink);
    // the claw: a bar and two jaws that close on a block, or on each other when there is none
    open = size * 0.84;
    palm = W.y + size * 0.32; jawEnd = T.y + size * 0.36;
    line(W.x - open - size * 0.12, palm, W.x + open + size * 0.12, palm, size * 0.26, P.ink);
    c.fillStyle = P.ink;
    c.fillRect(W.x - gapNow - size * 0.24, palm, size * 0.24, jawEnd - palm);
    c.fillRect(W.x + gapNow, palm, size * 0.24, jawEnd - palm);
    joint(S.x, S.y, size * 0.62);
    joint(E.x, E.y, size * 0.5);
    joint(W.x, W.y, size * 0.4);
  });
})();
