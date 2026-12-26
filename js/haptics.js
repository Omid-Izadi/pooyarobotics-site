/* Haptic robotics, as a shadow play that runs with the scroll. A person walks in at one edge of the
   screen. A robot hangs lifeless at the other. The person takes the cable that hangs there and plugs
   it into the cap at the back of their head; the line lights up, and the robot far away comes to
   life and moves as they move: it waves, it lifts a block. Then a second person walks up to the
   robot, and the two people greet each other and pass the block from hand to hand, through it.
   Nothing here plays by the clock except the signal running along the line: the scroll is the
   timeline, so it can be run back and forth. */
(function () {
  'use strict';
  var scene = document.getElementById('haptic-scene'), box = document.getElementById('haptic');
  if (!scene || !box) return;
  var P = K.paint, g = null, U = 100, tall = false, A, B, R, mid = 0, hang = 0, roof = 0, roof2 = 0, edge = 0, far, off;
  function tones() { far = K.shade(P.bone, -0.4); off = K.shade(P.bone, -0.68); }
  tones();
  K.onTheme(tones);

  // sizes of one figure, in body heights
  var HIP = 0.53, CHEST = 0.285, ARM1 = 0.165, ARM2 = 0.16, LEG1 = 0.245, LEG2 = 0.25, ANKLE = 0.035, REACH = 0.28, SKULL = 0.139;
  var REST = [0.03, -0.31], UPHIGH = [0.13, 0.19], GRAB = [REACH - 0.045, -0.16], HIGH = [REACH - 0.075, 0.1], GIVE = [REACH - 0.045, 0.03], KEEP = [0.14, -0.13];
  var GRASP = [0.15, 0.13], PLUG = [-0.052, 0.135];   // where the cable hangs, and the back of the head

  function layout(q) {
    g = q;
    tall = g.w / g.h < 1.25;
    if (tall) {
      U = Math.min(g.h * 0.36, g.w * 0.42);
      var d = REACH * 2 * U;
      A = { x: g.w * 0.2, y: g.h * 0.47, f: 1 };
      R = { x: g.w / 2 - d / 2, y: g.h * 0.97, f: 1 }; B = { x: g.w / 2 + d / 2, y: R.y, f: -1 };
    } else {
      U = Math.min(g.h * 0.72, g.w * 0.24);
      A = { x: g.w * 0.06 + U * 0.12, y: g.h * 0.95, f: 1 };
      B = { x: g.w * 0.94 - U * 0.06, y: A.y, f: -1 }; R = { x: B.x - REACH * 2 * U, y: A.y, f: 1 };
    }
    mid = (R.x + B.x) / 2;
    hang = A.x + (0.018 + GRASP[0]) * U;          // the cable comes down here
    roof = A.y - 1.22 * U; roof2 = R.y - 1.22 * U; edge = g.w - Math.max(8, g.w * 0.05);
  }
  K.canvas(box, layout);

  /* ---------- the timeline ---------- */
  // a value that moves through [at, value] marks, easing between them
  function track(marks, p) {
    var i, a, b, e;
    if (p <= marks[0][0]) return marks[0][1];
    for (i = 1; i < marks.length; i++) if (p <= marks[i][0]) {
      a = marks[i - 1]; b = marks[i]; e = K.smooth((p - a[0]) / (b[0] - a[0]));
      return [K.lerp(a[1][0], b[1][0], e), K.lerp(a[1][1], b[1][1], e)];
    }
    return marks[marks.length - 1][1];
  }
  var HAND_A = [[0.10, REST], [0.125, GRASP], [0.135, GRASP], [0.17, PLUG], [0.18, PLUG], [0.21, REST],
    [0.30, REST], [0.325, UPHIGH], [0.365, UPHIGH], [0.39, REST],
    [0.41, REST], [0.45, GRAB], [0.465, GRAB], [0.50, HIGH], [0.52, HIGH], [0.555, GRAB], [0.565, GRAB], [0.595, REST],
    [0.715, REST], [0.735, UPHIGH], [0.765, UPHIGH], [0.785, REST],
    [0.79, REST], [0.825, GRAB], [0.84, GRAB], [0.88, GIVE], [0.915, GIVE], [0.96, REST]];
  var HAND_B = [[0.67, REST], [0.69, UPHIGH], [0.715, UPHIGH], [0.735, REST], [0.85, REST], [0.885, GIVE], [0.915, GIVE], [0.96, KEEP]];
  var WAVES_A = [[0.325, 0.365], [0.735, 0.765]], WAVES_B = [[0.69, 0.715]];
  // where a hand is at one moment: the track, plus the to and fro of a wave
  function hand(marks, waves, p) {
    var h = track(marks, p), i, w, k, s;
    for (i = 0; i < waves.length; i++) {
      w = waves[i];
      k = K.span(p, w[0], w[0] + 0.008) * (1 - K.span(p, w[1] - 0.008, w[1]));
      if (k <= 0) continue;
      s = Math.sin((p - w[0]) / (w[1] - w[0]) * Math.PI * 5);
      return [h[0] + s * 0.06 * k, h[1] + Math.abs(s) * 0.012 * k];
    }
    return h;
  }

  /* ---------- a body ---------- */
  // two links from a to b: where the joint between them sits. pick scores a candidate; the higher wins
  function bend(ax, ay, bx, by, l1, l2, pick) {
    var dx = bx - ax, dy = by - ay, d = K.clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.002, l1 + l2 - 0.002);
    var a = Math.atan2(dy, dx), t = Math.acos(K.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    var p1 = [ax + l1 * Math.cos(a + t), ay + l1 * Math.sin(a + t)], p2 = [ax + l1 * Math.cos(a - t), ay + l1 * Math.sin(a - t)];
    var j = pick(p1) > pick(p2) ? p1 : p2, k = Math.hypot(dx, dy) > 0 ? d / Math.hypot(dx, dy) : 1;
    return { j: j, end: [ax + dx * k, ay + dy * k] };
  }
  function elbow(q) { return -q[1] - 0.6 * q[0]; }   // low and behind
  function knee(q) { return q[0]; }                  // forward
  function along(a, b, t) { return [K.lerp(a[0], b[0], t), K.lerp(a[1], b[1], t)]; }
  /* Everything about one figure at one moment, in body heights: x forward, y up from the floor.
     o.walk: how far it has walked; o.go: 1 while walking, 0 standing; o.near, o.other: wrist targets
     from the shoulder; o.rag: 1 hanging lifeless, 0 upright; o.neck: how far the head sits above the shoulders */
  function body(o) {
    var s = {}, i, u, fx, lift, stand = [[-0.045, 0], [0.05, 0]], step = 0.27, bob = 0, rag = o.rag || 0, lean = rag * 0.4, limp = [0.012, -(ARM1 + ARM2 - 0.012)];
    s.feet = [];
    for (i = 0; i < 2; i++) {
      u = o.walk / (2 * step) + i * 0.5; u -= Math.floor(u);
      if (u < 0.6) { fx = step * (0.6 - 2 * u); lift = 0; } else { fx = step * (-0.6 + 3 * (u - 0.6)); lift = Math.sin(Math.PI * (u - 0.6) / 0.4) * 0.055; }
      s.feet.push([K.lerp(stand[i][0], fx, o.go), ANKLE + lift * o.go]);
      if (i === 0) bob = Math.cos(u * Math.PI * 4) * 0.01 * o.go;
    }
    // lifeless, it has sunk onto its knees, its head and arms hanging
    s.droop = rag * 1.15;
    s.hip = [-0.09 * rag, HIP - 0.012 * o.go + bob - 0.2 * rag];
    s.sh = [s.hip[0] + 0.018 * (1 - rag) + CHEST * Math.sin(lean), s.hip[1] + CHEST * Math.cos(lean)];
    s.head = [s.sh[0] + o.neck * Math.sin(s.droop) + 0.02 * (1 - rag), s.sh[1] + o.neck * Math.cos(s.droop)];
    s.legs = s.feet.map(function (f) { return bend(s.hip[0], s.hip[1], f[0], f[1], LEG1, LEG2, knee); });
    s.arms = [o.near, o.other].map(function (h, n) {
      var to = along(h, [limp[0] + n * 0.03, limp[1]], rag);
      return bend(s.sh[0], s.sh[1], s.sh[0] + to[0], s.sh[1] + to[1], ARM1, ARM2, elbow);
    });
    return s;
  }

  /* ---------- drawing ---------- */
  var who = null;   // the figure being drawn
  function X(x) { return who.x + who.f * x * U; }
  function Y(y) { return who.y - y * U; }
  function limb(a, b, w, colour) {
    var c = g.ctx;
    c.strokeStyle = colour; c.lineWidth = w * U; c.lineCap = 'round';
    c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.stroke();
  }
  function dot(a, r, colour) {
    var c = g.ctx;
    c.fillStyle = colour; c.beginPath(); c.arc(X(a[0]), Y(a[1]), Math.max(0, r) * U, 0, 7); c.fill();
  }

  // A head seen from the side, facing forward: skull, brow, nose, lips, chin and neck. One unit is the skull's height.
  var FACE = [[-0.28, -0.8], [-0.3, -0.52], [-0.5, -0.36, -0.56, 0.02], [-0.5, 0.4, -0.06, 0.5], [0.26, 0.5, 0.38, 0.28], [0.42, 0.2, 0.41, 0.12],
    [0.4, 0.07], [0.56, -0.12], [0.43, -0.17], [0.46, -0.25], [0.41, -0.29], [0.45, -0.36], [0.37, -0.52], [0.22, -0.58], [0.08, -0.52], [0.1, -0.8]];
  function profile(fig, at, colour) {
    var c = g.ctx, k = SKULL * U, i, q;
    c.save();
    c.translate(fig.x + fig.f * at[0] * U, fig.y - at[1] * U); c.scale(fig.f * k, -k);
    c.fillStyle = colour;
    c.beginPath(); c.moveTo(FACE[0][0], FACE[0][1]);
    for (i = 1; i < FACE.length; i++) { q = FACE[i]; if (q.length === 4) c.quadraticCurveTo(q[0], q[1], q[2], q[3]); else c.lineTo(q[0], q[1]); }
    c.closePath(); c.fill();
    c.restore();
  }
  // A person, in a suit that reads the body: slim limbs with a sensor at every joint, which light once the cable is in.
  // cap: 0 to 1, how far the cable has lit the cap they wear (the first person only; leave out for none)
  function person(fig, s, on, cap) {
    var c = g.ctx, a, l, k;
    who = fig;
    a = s.arms[1]; limb(s.sh, a.j, 0.04, far); limb(a.j, a.end, 0.034, far); dot(a.end, 0.024, far);
    l = s.legs[1]; limb(s.hip, l.j, 0.056, far); limb(l.j, l.end, 0.044, far); limb(l.end, [l.end[0] + 0.07, l.end[1] - 0.012], 0.036, far);
    // chest wide, waist slim
    limb([s.sh[0] - 0.006, s.sh[1] - 0.036], along(s.sh, s.hip, 0.5), 0.128, P.bone);
    limb(along(s.sh, s.hip, 0.42), [s.hip[0], s.hip[1] + 0.012], 0.098, P.bone);
    profile(fig, s.head, P.bone);
    if (cap != null) {
      // the cap, over the back of the skull, with the socket the cable goes into
      k = SKULL * U;
      c.save();
      c.translate(X(s.head[0]), Y(s.head[1])); c.scale(fig.f * k, -k);
      c.fillStyle = P.ground;
      c.beginPath(); c.moveTo(-0.53, -0.02); c.quadraticCurveTo(-0.53, 0.44, -0.06, 0.53); c.quadraticCurveTo(0.2, 0.53, 0.3, 0.4); c.lineTo(0.22, 0.3); c.quadraticCurveTo(-0.2, 0.32, -0.3, -0.02); c.closePath(); c.fill();
      c.fillStyle = cap > 0.5 ? P.accent : P.ground;
      c.fillRect(-0.62, 0.06, 0.14, 0.16);
      c.restore();
    }
    l = s.legs[0]; limb(s.hip, l.j, 0.06, P.bone); limb(l.j, l.end, 0.047, P.bone); limb(l.end, [l.end[0] + 0.075, l.end[1] - 0.012], 0.038, P.bone);
    a = s.arms[0]; limb(s.sh, a.j, 0.044, P.bone); limb(a.j, a.end, 0.036, P.bone); dot(a.end, 0.026, P.bone);
    dot(s.sh, 0.04, P.bone);
    [s.sh, a.j, a.end, s.hip, l.j, l.end].forEach(function (q) { dot(q, 0.0125, on > 0.5 ? P.accent : P.ink); });
  }

  function joint(a, r) { dot(a, r, P.ink); dot(a, r * 0.52, P.bone); }
  function claw(a, from, grip, colour) {
    // two fingers past the wrist, along the forearm; they close on what they hold
    var dx = a[0] - from[0], dy = a[1] - from[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, open = K.lerp(0.034, 0.02, grip), k;
    for (k = -1; k <= 1; k += 2) {
      limb([a[0] - uy * open * k, a[1] + ux * open * k], [a[0] - uy * open * k + ux * 0.05, a[1] + ux * open * k + uy * 0.05], 0.02, colour);
    }
    limb([a[0] - uy * 0.036, a[1] + ux * 0.036], [a[0] + uy * 0.036, a[1] - ux * 0.036], 0.026, colour);
  }
  // A robot: smooth and all one white. Its head is a ball, the Pooya mark, sitting in a small socket on
  // the shoulders with no neck. alive: 0 lifeless, 1 awake. Its dot goes red when it is alive.
  function robot(fig, s, alive, grip) {
    var c = g.ctx, a, l, hx, hy, r;
    who = fig;
    a = s.arms[1]; limb(s.sh, a.j, 0.05, far); limb(a.j, a.end, 0.042, far); claw(a.end, a.j, 0, far);
    l = s.legs[1]; limb(s.hip, l.j, 0.07, far); limb(l.j, l.end, 0.054, far); limb([l.end[0] - 0.02, l.end[1] - 0.012], [l.end[0] + 0.082, l.end[1] - 0.012], 0.042, far);
    limb(s.sh, s.head, 0.05, far);                                               // the socket
    limb(along(s.sh, s.hip, 0.04), along(s.sh, s.hip, 0.46), 0.158, P.bone);     // a shell: wide at the chest, slim at the waist
    limb(along(s.sh, s.hip, 0.4), s.hip, 0.104, P.bone);
    hx = X(s.head[0]); hy = Y(s.head[1]); r = 0.088 * U;
    c.save(); c.translate(hx, hy); c.rotate(fig.f * s.droop);
    c.fillStyle = P.bone; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
    c.fillStyle = P.ink; c.fillRect(-r * 1.02, -r * 0.075, r * 2.04, r * 0.15);
    c.beginPath(); c.arc(fig.f * r * 0.31, -r * 0.34, r * 0.4, 0, 7); c.fill();
    c.fillStyle = alive > 0.5 ? P.live : P.bone;
    c.beginPath(); c.arc(fig.f * r * 0.35, -r * 0.32, r * 0.19, 0, 7); c.fill();
    c.restore();
    l = s.legs[0]; limb(s.hip, l.j, 0.08, P.bone); limb(l.j, l.end, 0.06, P.bone);
    limb([l.end[0] - 0.022, l.end[1] - 0.012], [l.end[0] + 0.085, l.end[1] - 0.012], 0.044, P.bone);
    joint(s.hip, 0.03); joint(l.j, 0.024);
    a = s.arms[0]; limb(s.sh, a.j, 0.058, P.bone); limb(a.j, a.end, 0.047, P.bone);
    claw(a.end, a.j, grip, P.bone);
    joint(s.sh, 0.03); joint(a.j, 0.022);
  }

  // The cable: a run of straight lines from the plug to the robot. It is dark until the plug is in; then
  // the light runs along it as far as lit (0 to 1), and after that the signal travels on it.
  function cable(pts, lit, t, live) {
    var c = g.ctx, i, total = 0, len = [], want, s, n, x;
    for (i = 1; i < pts.length; i++) { len.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); total += len[i - 1]; }
    function at(d) {
      var j;
      for (j = 0; j < len.length; j++) { if (d <= len[j] || j === len.length - 1) return [K.lerp(pts[j][0], pts[j + 1][0], K.clamp(d / (len[j] || 1), 0, 1)), K.lerp(pts[j][1], pts[j + 1][1], K.clamp(d / (len[j] || 1), 0, 1))]; d -= len[j]; }
    }
    c.lineWidth = Math.max(1.5, U * 0.008); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = off;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.stroke();
    if (lit <= 0) return;
    want = total * lit;
    c.strokeStyle = P.bone;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length && want > 0; i++) {
      if (want >= len[i - 1]) c.lineTo(pts[i][0], pts[i][1]); else { s = at(total * lit); c.lineTo(s[0], s[1]); }
      want -= len[i - 1];
    }
    c.stroke();
    if (!live) return;
    c.fillStyle = P.accent;
    n = Math.max(3, Math.round(total / (U * 0.9)));
    for (i = 0; i < n; i++) {
      s = at(((t * 0.34 + i / n) % 1) * total); x = Math.max(2.5, U * 0.013);
      c.fillRect(s[0] - x, s[1] - x, x * 2, x * 2);
    }
  }
  function ring(x, y, k) {
    var c = g.ctx;
    if (k <= 0 || k >= 1) return;
    c.strokeStyle = P.accent; c.lineWidth = Math.max(1, U * 0.016 * (1 - k));
    c.beginPath(); c.arc(x, y, U * (0.03 + 0.11 * k), 0, 7); c.stroke();
  }
  function wrist(fig, s) { who = fig; return [X(s.arms[0].end[0]), Y(s.arms[0].end[1])]; }

  var seen = -1, lag = -1;
  K.frame(scene, function (t, dt) {
    var c = g.ctx, calm = K.calm(), p = calm ? 0.9 : K.progress(scene);
    // the page position is followed gently, and the robot follows the person a moment later
    seen = seen < 0 || calm ? p : seen + (p - seen) * Math.min(1, dt * 9);
    lag = lag < 0 || calm ? seen : lag + (seen - lag) * Math.min(1, dt * 5.5);
    p = seen;
    var inA = K.span(p, 0.0, 0.10), distA = (1 - K.smooth(inA)) * 1.7, goA = inA < 1 ? 1 - K.span(inA, 0.86, 1) : 0;
    var inB = K.span(p, 0.58, 0.67), distB = (1 - K.smooth(inB)) * 1.5, goB = inB < 1 ? 1 - K.span(inB, 0.86, 1) : 0;
    var lit = K.span(p, 0.17, 0.25), alive = K.span(lag, 0.235, 0.3);
    var hA = hand(HAND_A, WAVES_A, p), hB = hand(HAND_B, WAVES_B, p), rA = hand(HAND_A, WAVES_A, Math.max(lag, 0.21));
    var sway = [REST[0] - 0.02, REST[1] + 0.004];
    var swA = Math.sin(distA / 0.54 * Math.PI * 2) * 0.1 * goA, swB = Math.sin(distB / 0.54 * Math.PI * 2) * 0.1 * goB;
    var sA = body({ walk: 1.7 - distA, go: goA, near: goA ? [REST[0] + swA, REST[1] + Math.abs(swA) * 0.2] : hA, other: [sway[0] - swA, sway[1]], neck: 0.115 });
    var sB = body({ walk: 1.5 - distB + 0.3, go: goB, near: goB ? [REST[0] - swB, REST[1] + Math.abs(swB) * 0.2] : hB, other: [sway[0] + swB, sway[1]], neck: 0.115 });
    var sR = body({ walk: 0, go: 0, near: rA, other: sway, rag: 1 - K.smooth(alive), neck: 0.1 });
    var figA = { x: A.x - A.f * distA * U, y: A.y, f: A.f }, figB = { x: B.x - B.f * distB * U, y: B.y, f: B.f };
    var slab = Math.max(3, U * 0.022), block = U * 0.075, tableTop, q, plug, back, held, bx, by, k;

    c.clearRect(0, 0, g.w, g.h);
    // two floors, far apart, and a stand with a block on it in front of the robot
    c.fillStyle = P.ground;
    c.fillRect(0, A.y, A.x + U * 0.42, slab);
    c.fillRect(R.x - U * 0.3, R.y, g.w - (R.x - U * 0.3), slab);
    tableTop = R.y - (HIP + CHEST + GRAB[1] - 0.04) * U;
    c.fillRect(mid - U * 0.05, tableTop, U * 0.1, R.y - tableTop);

    // the cable: it hangs in front of the person, goes with their hand to the back of their head, and stays there
    who = figA;
    if (p < 0.125) plug = [hang, A.y - (HIP + CHEST + GRASP[1]) * U];
    else if (p < 0.17) plug = wrist(figA, sA);
    else plug = [X(sA.sh[0] + PLUG[0]), Y(sA.sh[1] + PLUG[1])];
    who = R;
    back = [X(sR.head[0] - 0.088 * Math.cos(sR.droop)), Y(sR.head[1] + 0.088 * Math.sin(sR.droop))];
    q = tall ? [plug, [hang, roof], [edge, roof], [edge, roof2], [back[0], roof2], back] : [plug, [hang, roof], [back[0], roof], back];
    cable(q, lit, t, lit >= 1 && !calm);

    // the block: on its stand, in the robot's claw while it is lifted, and at the end in the second person's hand
    held = (lag > 0.455 && lag < 0.56) || (lag > 0.832 && p < 0.9) ? 1 : 0;
    if (p >= 0.9) { q = wrist(figB, sB); bx = q[0] + B.f * block * 0.36; by = q[1]; }
    else if (held) { q = wrist(R, sR); bx = q[0] + R.f * block * 0.36; by = q[1]; }
    else { bx = mid; by = tableTop - block / 2; }

    robot(R, sR, alive, held);
    c.fillStyle = P.accent; c.fillRect(bx - block / 2, by - block / 2, block, block);
    person(figA, sA, lit, lit);
    if (inB > 0) person(figB, sB, 0);

    // the moment the robot wakes, and the moment the block changes hands, a ring runs out
    who = R;
    ring(X(sR.head[0]), Y(sR.head[1]), K.span(lag, 0.27, 0.33));
    k = K.span(p, 0.895, 0.955);
    q = wrist(figA, sA); ring(q[0] + U * 0.02, q[1], k);
    ring(bx, by, k);
  });
})();
