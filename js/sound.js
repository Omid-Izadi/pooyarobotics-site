/* Sound. Every sound on the page is made here by arithmetic, so there are no sound files to load.
   Each one is a short recipe: a knock of noise for stone, the ring of a struck bar for iron, a low
   note that falls for weight, a high shimmer for light, a projector's click for each frame of the
   newsreel. A piece asks for a sound by name with K.cue; this file decides whether anything is heard.

   A browser plays no sound until the visitor has pressed, tapped or typed something on the page, and
   scrolling does not count. So the page is silent until the first press, tap or key anywhere. The word
   Sound at the top shows whether it is on. Pressing it turns the sound off or on, and the browser
   remembers an off. While the film plays, the page keeps quiet. */
(function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  var btn = document.getElementById('sound'), film = document.getElementById('film-video');
  var want = true, on = false, ctx = null, bus = null, bank = {}, heard = {}, nudged = false, owed = null;
  try { want = window.localStorage.getItem('pooya-sound') !== 'off'; } catch (e) {}

  /* ---------- the recipes ---------- */
  var TAU = Math.PI * 2;
  // noise that is the same every time, so a sound is the same on every visit
  function hiss(sec, rate, seed) {
    var n = Math.round(sec * rate), a = new Float32Array(n), s = seed, i;
    for (i = 0; i < n; i++) { s = (s * 16807) % 2147483647; a[i] = s / 1073741823.5 - 1; }
    return a;
  }
  // keep what lies below one pitch, or above it
  function below(a, hz, rate) { var k = 1 - Math.exp(-TAU * hz / rate), y = 0, i; for (i = 0; i < a.length; i++) { y += (a[i] - y) * k; a[i] = y; } return a; }
  function above(a, hz, rate) { var k = 1 - Math.exp(-TAU * hz / rate), y = 0, i; for (i = 0; i < a.length; i++) { y += (a[i] - y) * k; a[i] -= y; } return a; }
  // a pure note whose pitch moves: hz(t) says where it is at each moment
  function glide(sec, rate, hz) {
    var n = Math.round(sec * rate), a = new Float32Array(n), ph = 0, i;
    for (i = 0; i < n; i++) { ph += TAU * hz(i / rate) / rate; a[i] = Math.sin(ph); }
    return a;
  }
  function shape(sec, rate, f) {
    var n = Math.round(sec * rate), a = new Float32Array(n), i;
    for (i = 0; i < n; i++) a[i] = f(i / rate, i);
    return a;
  }
  function soft(x) { return x / (1 + Math.abs(x)); }
  // several pure notes struck together, each [pitch, loudness, how long it rings]
  function struck(t, parts, base) {
    var s = 0, j;
    for (j = 0; j < parts.length; j++) s += Math.sin(TAU * base * parts[j][0] * t) * parts[j][1] * Math.exp(-t / parts[j][2]);
    return s;
  }
  // two short notes, the second starting as the first dies away
  function pair(rate, a, b) {
    return shape(0.34, rate, function (t) {
      var u = t - 0.085;
      var one = Math.exp(-t / 0.05) * (1 - Math.exp(-t / 0.004)), two = u > 0 ? Math.exp(-u / 0.075) * (1 - Math.exp(-u / 0.004)) : 0;
      return (Math.sin(TAU * a * t) + 0.22 * Math.sin(TAU * a * 2 * t)) * one + (two ? (Math.sin(TAU * b * u) + 0.22 * Math.sin(TAU * b * 2 * u)) * two : 0);
    });
  }

  var RECIPE = {
    // a control was pressed
    tick: function (r) {
      var n = above(hiss(0.03, r, 7), 3000, r);
      return shape(0.03, r, function (t, i) { return n[i] * Math.exp(-t / 0.0016) * 0.8 + Math.sin(TAU * 2100 * t) * Math.exp(-t / 0.004) * 0.5; });
    },
    // one tooth of a wheel, as the mark turns
    ratchet: function (r) {
      var n = below(hiss(0.05, r, 13), 4200, r);
      return shape(0.05, r, function (t, i) { return n[i] * Math.exp(-t / 0.002) * 0.9 + Math.sin(TAU * 860 * t) * Math.exp(-t / 0.008) * 0.6; });
    },
    // the gate of a film projector, once for each frame
    reel: function (r) {
      var n = above(below(hiss(0.035, r, 17), 3400, r), 700, r);
      return shape(0.035, r, function (t, i) { return n[i] * Math.exp(-t / 0.0045); });
    },
    // wood on wood: something is picked up or put down
    tock: function (r) {
      var g = glide(0.13, r, function (t) { return 430 + 260 * Math.exp(-t / 0.008); }), n = above(hiss(0.13, r, 19), 1500, r);
      return shape(0.13, r, function (t, i) { return g[i] * Math.exp(-t / 0.024) + n[i] * Math.exp(-t / 0.002) * 0.4; });
    },
    // stone set on stone: it lands, then settles
    stone: function (r) {
      var n = below(above(hiss(0.32, r, 11), 120, r), 1100, r), g = glide(0.32, r, function (t) { return 72 + 50 * Math.exp(-t / 0.02); });
      return shape(0.32, r, function (t, i) {
        var lands = Math.exp(-t / 0.045), settles = t > 0.055 ? Math.exp(-(t - 0.055) / 0.03) * 0.45 : 0;
        return n[i] * (lands + settles) * 2.4 + g[i] * Math.exp(-t / 0.06) * 0.8;
      });
    },
    // a bar of iron, struck once
    iron: function (r) {
      var n = above(hiss(0.95, r, 5), 2500, r), bar = [[1, 1, 0.5], [2.756, 0.55, 0.34], [5.404, 0.34, 0.2], [8.933, 0.18, 0.11]];
      return shape(0.95, r, function (t, i) { return n[i] * Math.exp(-t / 0.003) * 0.5 + struck(t, bar, 392); });
    },
    // something heavy coming to rest: a low note that falls, with the octave above it so a small speaker can still say it
    weight: function (r) {
      var fall = function (t) { return 48 + 84 * Math.exp(-t / 0.07); };
      var g = glide(0.56, r, fall), g2 = glide(0.56, r, function (t) { return fall(t) * 2; }), g4 = glide(0.56, r, function (t) { return fall(t) * 4; }), n = below(hiss(0.56, r, 3), 1000, r);
      return shape(0.56, r, function (t, i) { return soft((g[i] * 0.8 + g2[i] * 0.6 + g4[i] * 0.5) * Math.exp(-t / 0.17) * 1.7 + n[i] * Math.exp(-t / 0.04) * 4); });
    },
    // light: a few high notes that open slowly and shimmer against each other
    light: function (r) {
      var n = above(hiss(1.15, r, 9), 5000, r), glass = [[1, 1, 0.5], [1.0023, 0.6, 0.5], [1.4983, 0.55, 0.38], [2, 0.3, 0.26]];
      return shape(1.15, r, function (t, i) { var rise = 1 - Math.exp(-t / 0.03); return (struck(t, glass, 1318.5) + n[i] * Math.exp(-t / 0.12) * 0.12) * rise; });
    },
    // the head wakes, and goes back to sleep
    wake: function (r) { return pair(r, 660, 990); },
    sleep: function (r) { return pair(r, 880, 587.3); },
    // a cable goes in: the click, then a moment of hum
    plug: function (r) {
      var n = above(hiss(0.16, r, 23), 1800, r);
      return shape(0.16, r, function (t, i) {
        var u = t - 0.008, hum = u > 0 ? (Math.sin(TAU * 196 * u) + 0.5 * Math.sin(TAU * 392 * u) + 0.3 * Math.sin(TAU * 588 * u)) * Math.exp(-u / 0.04) * 0.55 : 0;
        return n[i] * Math.exp(-t / 0.0015) * 0.9 + hum;
      });
    },
    // something changes hands
    pass: function (r) {
      var bell = [[1, 1, 0.3], [1.5, 0.7, 0.24], [2, 0.3, 0.16]];
      return shape(0.62, r, function (t) { return struck(t, bell, 880) * (1 - Math.exp(-t / 0.004)); });
    },
    // the page comes up against a wall
    wall: function (r) {
      var drop = function (t) { return 54 + 40 * Math.exp(-t / 0.03); };
      var g = glide(0.24, r, drop), g2 = glide(0.24, r, function (t) { return drop(t) * 2; }), g3 = glide(0.24, r, function (t) { return drop(t) * 3; }), n = below(hiss(0.24, r, 29), 800, r);
      return shape(0.24, r, function (t, i) { return soft((g[i] + g2[i] * 0.55 + g3[i] * 0.3) * Math.exp(-t / 0.055) * 1.5 + n[i] * Math.exp(-t / 0.022) * 2); });
    },
    // a bubble sends a robot up
    pop: function (r) {
      var g = glide(0.1, r, function (t) { return 300 + 900 * (1 - Math.exp(-t / 0.02)); });
      return shape(0.1, r, function (t, i) { return g[i] * Math.exp(-t / 0.024) * (1 - Math.exp(-t / 0.002)); });
    }
  };
  // how loud each one is beside the others, the least time between two of the same, and how far its pitch may wander
  var LEVEL = { tick: 0.3, ratchet: 0.26, reel: 0.2, tock: 0.5, stone: 0.8, iron: 0.5, weight: 0.9, light: 0.42, wake: 0.36, sleep: 0.3, plug: 0.5, pass: 0.42, wall: 0.5, pop: 0.38 };
  var GAP = { tick: 0.03, ratchet: 0.035, reel: 0.05, pop: 0.15, wall: 0.3 };
  var LOOSE = { tick: 0.02, ratchet: 0.04, reel: 0.06, tock: 0.04, stone: 0.03, pop: 0.08 };

  // One finished sound: the recipe, with its ends faded so it never clicks, and its loudest point set.
  function make(name, rate) {
    var a = RECIPE[name](rate), n = a.length, top = 0, i, k, fin = Math.min(n >> 1, Math.round(0.0007 * rate)), fout = Math.min(n >> 1, Math.round(0.006 * rate));
    for (i = 0; i < n; i++) { a[i] *= Math.min(1, i / fin, (n - 1 - i) / fout); if (Math.abs(a[i]) > top) top = Math.abs(a[i]); }
    k = top > 0 ? 0.9 / top : 0;
    for (i = 0; i < n; i++) a[i] *= k;
    return a;
  }

  /* ---------- playing ---------- */
  function cook(name) {
    var data = make(name, ctx.sampleRate), b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    if (b.copyToChannel) b.copyToChannel(data, 0); else b.getChannelData(0).set(data);
    return b;
  }
  function play(name, o) {
    if (!on || !ctx || !RECIPE[name] || (film && !film.paused)) return false;
    var now = ctx.currentTime, src, g;
    if (heard[name] !== undefined && now - heard[name] < (GAP[name] || 0.06)) return false;
    heard[name] = now;
    try {
      if (!bank[name]) bank[name] = cook(name);
      src = ctx.createBufferSource();
      src.buffer = bank[name];
      src.playbackRate.value = (o && o.rate || 1) * (1 + (Math.random() - 0.5) * 2 * (LOOSE[name] || 0));
      g = ctx.createGain();
      g.gain.value = LEVEL[name] * (o && o.gain !== undefined ? o.gain : 1);
      src.connect(g); g.connect(bus);
      src.start(0);
    } catch (e) { return false; }
    return true;
  }
  // everything goes through one volume, is taken a little duller, as from an old speaker, and is held under a ceiling
  function wire() {
    var node, warm, hold;
    bus = ctx.createGain();
    bus.gain.value = 0.6;
    node = bus;
    if (ctx.createBiquadFilter) { warm = ctx.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 7000; node.connect(warm); node = warm; }
    if (ctx.createDynamicsCompressor) { hold = ctx.createDynamicsCompressor(); node.connect(hold); node = hold; }
    node.connect(ctx.destination);
  }
  function show() {
    if (btn) btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    K.note('sound', !AC ? 'this browser has none' : on ? 'on, ' + (ctx ? ctx.state + ' at ' + ctx.sampleRate + ' Hz' : '') : want ? 'waiting for the first press' : 'switched off');
  }
  // Sound is on once the browser's own sound engine is running, and the word at the top says so.
  function sync() {
    var was = on, names, i = 0;
    on = want && !!ctx && ctx.state === 'running';
    if (on === was) return;
    show();
    if (!on) return;
    if (owed) { play(owed); owed = null; }
    // make the sounds ready one at a time between frames, so the first scroll does not wait for them
    names = Object.keys(RECIPE);
    (function next() {
      if (!ctx || i >= names.length) return;
      try { if (!bank[names[i]]) bank[names[i]] = cook(names[i]); } catch (e) {}
      i++;
      window.setTimeout(next, 30);
    })();
  }
  // Only ever called from inside a press, a tap or a key: that is the one moment a browser lets sound
  // begin. A touch that only scrolled the page does not count, and then the engine stays asleep until
  // the next one.
  function open() {
    var s, p;
    if (!AC) return;
    try {
      if (!ctx) { ctx = new AC(); wire(); ctx.onstatechange = sync; }
      if (ctx.state !== 'running' && ctx.resume) { p = ctx.resume(); if (p && p.then) p.then(sync, function () {}); }
      s = ctx.createBufferSource();                     // an empty sound, which is what opens the speaker on a phone
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) { ctx = null; }
    sync();
  }
  function first(e) {
    if (!want || on || (btn && e.target && e.target.nodeType && btn.contains(e.target))) return;
    if (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey)) return;
    open();
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (name) { window.addEventListener(name, first, { capture: true, passive: true }); });

  if (btn) {
    if (!AC) btn.hidden = true;
    btn.addEventListener('click', function () {
      if (on) { want = false; sync(); }
      else { want = true; open(); if (!play('tick')) owed = 'tick'; }
      show();
      try { window.localStorage.setItem('pooya-sound', want ? 'on' : 'off'); } catch (e) {}
    });
    // The first time the page scrolls while it is still silent, the word draws its own line once,
    // to say where the sound is.
    btn.addEventListener('animationend', function () { btn.classList.remove('nudge'); });
    window.addEventListener('scroll', function () {
      if (nudged || on || !want || !AC) return;
      nudged = true;
      btn.classList.add('nudge');
    }, { passive: true });
  }

  K.cue = play;
  K.sound = { play: play, make: make, names: Object.keys(RECIPE), levels: LEVEL, state: function () { return { want: want, on: on, running: !!ctx && ctx.state === 'running' }; } };
  show();
})();
