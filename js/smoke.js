/* Smoke behind the page, in one colour. It is a fluid simulation: the air is a grid of cells, each
   with a speed and an amount of smoke. Every step the air carries itself and the smoke along, and a
   pressure step takes out whatever would squeeze the air, which is what makes it curl. The pointer
   stirs it and the scroll drags it. The film grain sits on top.

   Where the browser has WebGPU the simulation runs on the graphics card, on a fine grid. Anywhere
   else the same steps run on the processor on a coarser grid, so the smoke is there either way. */
(function () {
  'use strict';
  var cv = document.getElementById('smoke');
  if (!cv || K.calm()) return;

  // Kept faint and calm on purpose: it is a mood behind the page, never a thing to look at.
  var MOST = 0.3;                      // how solid the thickest smoke gets
  var BREATH = 1.5;                    // how much smoke a source gives off in a second, at its fullest
  var FADE = 0.2;                      // how fast smoke thins out: a puff is gone in about fifteen seconds
  var STIR = 14;                       // how hard each source pushes the air
  var LIFT = 3.5;                      // how fast smoke rises
  var CURL = 3;                        // how much the small curls are tightened; more is busier
  function lit(x) { return x.toFixed(2); }   // a number as the shader wants it written
  var col = K.rgb(K.paint.ground);
  K.onTheme(function (paint) { col = K.rgb(paint.ground); });

  // What the visitor does to the air, gathered between steps. Positions and pushes are in screens.
  var hand = { x: 0.5, y: 0.5, ix: 0, iy: 0, pull: 0 }, last = null, seen = window.scrollY || 0;
  window.addEventListener('pointermove', function (e) {
    var x = e.clientX / window.innerWidth, y = e.clientY / window.innerHeight;
    if (last && e.timeStamp - last.t < 120) {
      hand.ix = K.clamp(hand.ix + (x - last.x) * 3, -0.2, 0.2);
      hand.iy = K.clamp(hand.iy + (y - last.y) * 3, -0.2, 0.2);
    }
    hand.x = x; hand.y = y;
    last = { x: x, y: y, t: e.timeStamp };
  }, { passive: true });
  window.addEventListener('scroll', function () {
    var y = window.scrollY || 0;
    hand.pull += (y - seen) / window.innerHeight;
    seen = y;
  }, { passive: true });
  function used() { hand.ix = hand.iy = hand.pull = 0; }
  function show() { document.documentElement.classList.add('smoky'); }

  /* ---------- on the processor ---------- */
  function cpu(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var LONG = 96, NX = 0, NY = 0, u, v, u0, v0, d, d0, pr, dv, cw, img, owed = 0, age = 0;

    function size() {
      var w = window.innerWidth, h = window.innerHeight;
      var nx = w >= h ? LONG : Math.max(36, Math.round(LONG * w / h));
      var ny = w >= h ? Math.max(36, Math.round(LONG * h / w)) : LONG;
      if (nx === NX && ny === NY) return;
      NX = nx; NY = ny;
      var n = NX * NY;
      u = new Float32Array(n); v = new Float32Array(n); u0 = new Float32Array(n); v0 = new Float32Array(n);
      d = new Float32Array(n); d0 = new Float32Array(n); pr = new Float32Array(n); dv = new Float32Array(n); cw = new Float32Array(n);
      canvas.width = NX; canvas.height = NY;
      img = ctx.createImageData(NX, NY);
    }
    // carry a field along the flow: each cell takes the value from where its air came from
    function carry(to, from, uu, vv, dt, keep) {
      var i, j, k = 0, x, y, a, b, fx, fy, q, X = NX - 1.5, Y = NY - 1.5;
      for (j = 0; j < NY; j++) for (i = 0; i < NX; i++, k++) {
        x = i - dt * uu[k]; y = j - dt * vv[k];
        if (x < 0.5) x = 0.5; else if (x > X) x = X;
        if (y < 0.5) y = 0.5; else if (y > Y) y = Y;
        a = x | 0; b = y | 0; fx = x - a; fy = y - b; q = b * NX + a;
        to[k] = keep * ((from[q] * (1 - fx) + from[q + 1] * fx) * (1 - fy) + (from[q + NX] * (1 - fx) + from[q + NX + 1] * fx) * fy);
      }
    }
    // push air and smoke into a round patch
    function splat(x, y, r, du, dw, dd) {
      var i0 = Math.max(1, Math.floor(x - r * 2)), i1 = Math.min(NX - 2, Math.ceil(x + r * 2));
      var j0 = Math.max(1, Math.floor(y - r * 2)), j1 = Math.min(NY - 2, Math.ceil(y + r * 2)), i, j, k, f;
      for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
        f = Math.exp(-((i - x) * (i - x) + (j - y) * (j - y)) / (r * r));
        k = j * NX + i;
        u[k] += du * f; v[k] += dw * f; d[k] += dd * f;
      }
    }
    function step(t, dt) {
      var i, j, k, n = NX * NY, it, a, gx, gy, len, w, s = LONG / 128, push;
      // three slow sources wander about. Each breathes out for a while and then rests, so the air
      // clears between puffs; a little lift makes the smoke rise
      for (i = 0; i < 3; i++) {
        a = t * (0.21 + i * 0.07) + i * 2.1;
        w = Math.max(0, Math.sin(t * 0.09 + i * 2.4));
        splat(NX * (0.5 + 0.42 * Math.sin(t * (0.05 + i * 0.017) + i * 1.9)), NY * (0.62 + 0.3 * Math.cos(t * (0.043 + i * 0.021) + i * 0.8)),
          LONG * 0.045, Math.cos(a) * STIR * s * dt, Math.sin(a) * STIR * s * dt, BREATH * w * w * dt);
      }
      if (hand.ix || hand.iy) splat(hand.x * NX, hand.y * NY, LONG * 0.03, hand.ix * NX, hand.iy * NY, 0.02);
      push = K.clamp(hand.pull * NY * 4, -24 * s, 24 * s);
      for (k = 0; k < n; k++) v[k] -= d[k] * LIFT * s * dt + push * (0.25 + d[k]);
      used();
      // tighten the curls that a coarse grid would otherwise smear away
      for (j = 1; j < NY - 1; j++) for (i = 1; i < NX - 1; i++) {
        k = j * NX + i;
        cw[k] = 0.5 * (v[k + 1] - v[k - 1] - u[k + NX] + u[k - NX]);
      }
      for (j = 2; j < NY - 2; j++) for (i = 2; i < NX - 2; i++) {
        k = j * NX + i;
        gx = 0.5 * (Math.abs(cw[k + 1]) - Math.abs(cw[k - 1]));
        gy = 0.5 * (Math.abs(cw[k + NX]) - Math.abs(cw[k - NX]));
        len = Math.sqrt(gx * gx + gy * gy) + 1e-5;
        w = cw[k] * CURL * dt;
        u[k] += gy / len * w; v[k] -= gx / len * w;
      }
      // the air carries its own speed along
      u0.set(u); v0.set(v);
      a = Math.exp(-0.35 * dt);
      carry(u, u0, u0, v0, dt, a);
      carry(v, v0, u0, v0, dt, a);
      // pressure: take out whatever would squeeze or stretch the air
      for (i = 0; i < NX; i++) { v[i] = 0; v[n - NX + i] = 0; }
      for (j = 0; j < NY; j++) { u[j * NX] = 0; u[j * NX + NX - 1] = 0; }
      for (j = 1; j < NY - 1; j++) for (i = 1; i < NX - 1; i++) {
        k = j * NX + i;
        dv[k] = 0.5 * (u[k + 1] - u[k - 1] + v[k + NX] - v[k - NX]);
      }
      for (it = 0; it < 12; it++) for (j = 1; j < NY - 1; j++) for (i = 1; i < NX - 1; i++) {
        k = j * NX + i;
        pr[k] = (pr[k - 1] + pr[k + 1] + pr[k - NX] + pr[k + NX] - dv[k]) * 0.25;
      }
      for (j = 1; j < NY - 1; j++) for (i = 1; i < NX - 1; i++) {
        k = j * NX + i;
        u[k] -= 0.5 * (pr[k + 1] - pr[k - 1]);
        v[k] -= 0.5 * (pr[k + NX] - pr[k - NX]);
      }
      // the air carries the smoke, which thins out with time
      d0.set(d);
      carry(d, d0, u, v, dt, Math.exp(-FADE * dt));
    }
    function draw() {
      var px = img.data, n = NX * NY, k, q = 0;
      for (k = 0; k < n; k++, q += 4) {
        px[q] = col[0]; px[q + 1] = col[1]; px[q + 2] = col[2];
        px[q + 3] = (1 - Math.exp(-1.5 * d[k])) * MOST * 255;
      }
      ctx.putImageData(img, 0, 0);
    }
    window.addEventListener('resize', size);
    size();
    show();
    // Thirty steps a second is plenty under film grain. For the first moments it runs ahead, so the
    // page does not open on empty air.
    K.note('smoke', 'on the processor, ' + NX + ' by ' + NY + ' cells');
    K.frame(document.body, function (t, dt) {
      var n = 0, beat = K.light ? 1 / 15 : 1 / 30;      // a device that cannot keep up gets half as many steps
      owed += dt;
      if (owed < beat) return;
      owed = Math.min(owed - beat, beat);
      for (n = age < 3 ? 3 : 1; n > 0; n--) { step(age + 20, 1 / 30); age += 1 / 30; }
      draw();
    });
  }

  /* ---------- on the graphics card ---------- */
  var WGSL = [
    'struct P { texel: vec2f, view: vec2f, ptr: vec2f, push: vec2f, color: vec3f, most: f32, dt: f32, time: f32, pull: f32, cells: f32 };',
    '@group(0) @binding(0) var<uniform> p: P;',
    '@group(0) @binding(1) var samp: sampler;',
    '@group(0) @binding(2) var src: texture_2d<f32>;',
    '@group(0) @binding(3) var aux: texture_2d<f32>;',
    '@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {',
    '  return vec4f(f32(i32(i & 1u) * 4 - 1), f32(i32(i >> 1u) * 4 - 1), 0.0, 1.0);',
    '}',
    'fn inside(c: vec2i, t: texture_2d<f32>) -> vec2i { return clamp(c, vec2i(0), vec2i(textureDimensions(t)) - vec2i(1)); }',
    'fn vel(c: vec2i) -> vec2f { return textureLoad(src, inside(c, src), 0).xy; }',
    'fn curl(c: vec2i) -> f32 { return 0.5 * (vel(c + vec2i(1, 0)).y - vel(c - vec2i(1, 0)).y - vel(c + vec2i(0, 1)).x + vel(c - vec2i(0, 1)).x); }',
    // carry speed and smoke along, then add the sources, the lift, the pointer and the scroll
    '@fragment fn fs_carry(@builtin(position) pos: vec4f) -> @location(0) vec4f {',
    '  let c = vec2i(pos.xy);',
    '  let here = textureLoad(src, c, 0);',
    '  let s = textureSampleLevel(src, samp, (pos.xy - p.dt * here.xy) * p.texel, 0.0);',
    '  var v = s.xy * exp(-0.35 * p.dt);',
    '  var d = s.z * exp(-' + lit(FADE) + ' * p.dt);',
    '  let k = p.cells / 128.0;',
    '  let size = vec2f(1.0) / p.texel;',
    '  let gx = 0.5 * (abs(curl(c + vec2i(1, 0))) - abs(curl(c - vec2i(1, 0))));',
    '  let gy = 0.5 * (abs(curl(c + vec2i(0, 1))) - abs(curl(c - vec2i(0, 1))));',
    '  v += vec2f(gy, -gx) / (sqrt(gx * gx + gy * gy) + 0.00001) * curl(c) * ' + lit(CURL) + ' * p.dt;',
    '  v.y -= d * ' + lit(LIFT) + ' * k * p.dt;',
    '  for (var i = 0; i < 3; i++) {',
    '    let f = f32(i);',
    '    let a = p.time * (0.21 + f * 0.07) + f * 2.1;',
    '    let at = vec2f(0.5 + 0.42 * sin(p.time * (0.05 + f * 0.017) + f * 1.9), 0.62 + 0.3 * cos(p.time * (0.043 + f * 0.021) + f * 0.8)) * size;',
    '    let q = (pos.xy - at) / (p.cells * 0.045);',
    '    let g = exp(-dot(q, q));',
    '    v += vec2f(cos(a), sin(a)) * ' + lit(STIR) + ' * k * p.dt * g;',
    '    let on = max(0.0, sin(p.time * 0.09 + f * 2.4));',
    '    d += ' + lit(BREATH) + ' * on * on * p.dt * g;',
    '  }',
    '  let q2 = (pos.xy - p.ptr * size) / (p.cells * 0.03);',
    '  let g2 = exp(-dot(q2, q2));',
    '  v += p.push * size * g2;',
    '  d += min(length(p.push) * 4.0, 0.02) * g2;',
    '  v.y -= p.pull * (0.25 + d);',
    '  if (pos.x < 1.0 || pos.x > size.x - 1.0) { v.x = 0.0; }',
    '  if (pos.y < 1.0 || pos.y > size.y - 1.0) { v.y = 0.0; }',
    '  return vec4f(v, min(d, 6.0), 1.0);',
    '}',
    // how much the air is being squeezed at each cell
    '@fragment fn fs_squeeze(@builtin(position) pos: vec4f) -> @location(0) vec4f {',
    '  let c = vec2i(pos.xy);',
    '  return vec4f(0.5 * (vel(c + vec2i(1, 0)).x - vel(c - vec2i(1, 0)).x + vel(c + vec2i(0, 1)).y - vel(c - vec2i(0, 1)).y), 0.0, 0.0, 1.0);',
    '}',
    // one round of settling the pressure: src is the pressure so far, aux is the squeeze
    'fn pres(c: vec2i) -> f32 { return textureLoad(src, inside(c, src), 0).x; }',
    '@fragment fn fs_settle(@builtin(position) pos: vec4f) -> @location(0) vec4f {',
    '  let c = vec2i(pos.xy);',
    '  return vec4f((pres(c + vec2i(1, 0)) + pres(c - vec2i(1, 0)) + pres(c + vec2i(0, 1)) + pres(c - vec2i(0, 1)) - textureLoad(aux, c, 0).x) * 0.25, 0.0, 0.0, 1.0);',
    '}',
    // let the pressure push back: src is the air, aux is the settled pressure
    'fn held(c: vec2i) -> f32 { return textureLoad(aux, inside(c, aux), 0).x; }',
    '@fragment fn fs_release(@builtin(position) pos: vec4f) -> @location(0) vec4f {',
    '  let c = vec2i(pos.xy);',
    '  let s = textureLoad(src, c, 0);',
    '  return vec4f(s.xy - 0.5 * vec2f(held(c + vec2i(1, 0)) - held(c - vec2i(1, 0)), held(c + vec2i(0, 1)) - held(c - vec2i(0, 1))), s.z, 1.0);',
    '}',
    // the picture: one colour, as solid as the smoke is thick
    '@fragment fn fs_show(@builtin(position) pos: vec4f) -> @location(0) vec4f {',
    '  let a = (1.0 - exp(-1.5 * textureSampleLevel(src, samp, pos.xy * p.view, 0.0).z)) * p.most;',
    '  return vec4f(p.color * a, a);',
    '}'
  ].join('\n');

  function gpu(canvas) {
    var api = navigator.gpu, ROUNDS = 24;
    return api.requestAdapter().then(function (adapter) {
      if (!adapter) return false;
      return adapter.requestDevice().then(function (device) {
        var format = api.getPreferredCanvasFormat(), w = window.innerWidth, h = window.innerHeight, LONG = 288;
        var NX = w >= h ? LONG : Math.max(96, Math.round(LONG * w / h)), NY = w >= h ? Math.max(96, Math.round(LONG * h / w)) : LONG;
        var use = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, dead = false;
        device.pushErrorScope('validation');

        var mod = device.createShaderModule({ code: WGSL });
        var layout = device.createBindGroupLayout({ entries: [
          { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } }
        ] });
        var plan = device.createPipelineLayout({ bindGroupLayouts: [layout] });
        function pipe(entry, fmt) {
          return device.createRenderPipeline({ layout: plan, vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: entry, targets: [{ format: fmt }] }, primitive: { topology: 'triangle-list' } });
        }
        var carry = pipe('fs_carry', 'rgba16float'), squeeze = pipe('fs_squeeze', 'r16float'), settle = pipe('fs_settle', 'r16float');
        var release = pipe('fs_release', 'rgba16float'), picture = pipe('fs_show', format);
        function tex(fmt) { return device.createTexture({ size: [NX, NY], format: fmt, usage: use }).createView(); }
        var airA = tex('rgba16float'), airB = tex('rgba16float'), p0 = tex('r16float'), p1 = tex('r16float'), sq = tex('r16float');
        var soft = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
        var facts = new Float32Array(16), buf = device.createBuffer({ size: 64, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        function group(a, b) {
          return device.createBindGroup({ layout: layout, entries: [{ binding: 0, resource: { buffer: buf } }, { binding: 1, resource: soft }, { binding: 2, resource: a }, { binding: 3, resource: b }] });
        }
        // carry: A to B. squeeze: B to sq. settle: p0 and p1 in turn. release: B and p0 back to A. show: A.
        var gCarry = group(airA, sq), gSqueeze = group(airB, p0), gSettle0 = group(p0, sq), gSettle1 = group(p1, sq), gRelease = group(airB, p0), gShow = group(airA, sq);

        return device.popErrorScope().then(function (wrong) {
          if (wrong) { device.destroy(); return false; }
          var ctx = canvas.getContext('webgpu');
          if (!ctx) { device.destroy(); return false; }
          function fit() {
            var cw = Math.max(2, Math.min(1280, Math.round(window.innerWidth * 0.6))), ch = Math.max(2, Math.round(cw * window.innerHeight / window.innerWidth));
            if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
          }
          fit();
          ctx.configure({ device: device, format: format, alphaMode: 'premultiplied' });
          window.addEventListener('resize', fit);

          function pass(enc, view, pipeline, bind) {
            var r = enc.beginRenderPass({ colorAttachments: [{ view: view, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
            r.setPipeline(pipeline); r.setBindGroup(0, bind); r.draw(3); r.end();
          }
          function step(enc) {
            var i;
            pass(enc, airB, carry, gCarry);
            pass(enc, sq, squeeze, gSqueeze);
            for (i = 0; i < ROUNDS; i++) pass(enc, i % 2 ? p0 : p1, settle, i % 2 ? gSettle1 : gSettle0);
            pass(enc, airA, release, gRelease);
          }
          function tell(time, dt) {
            facts[0] = 1 / NX; facts[1] = 1 / NY; facts[2] = 1 / canvas.width; facts[3] = 1 / canvas.height;
            facts[4] = hand.x; facts[5] = hand.y; facts[6] = hand.ix; facts[7] = hand.iy;
            facts[8] = col[0] / 255; facts[9] = col[1] / 255; facts[10] = col[2] / 255; facts[11] = MOST;
            facts[12] = dt; facts[13] = time; facts[14] = K.clamp(hand.pull * NY * 4, -24 * LONG / 128, 24 * LONG / 128); facts[15] = LONG;
            device.queue.writeBuffer(buf, 0, facts);
            used();
          }
          // let it gather before the page is first seen
          var age = 20, n, enc;
          for (n = 0; n < 180; n++) {
            tell(age, 1 / 30); age += 1 / 30;
            enc = device.createCommandEncoder(); step(enc); device.queue.submit([enc.finish()]);
          }
          show();
          // if the graphics card goes away or a frame fails, carry on with the processor on a fresh canvas
          function giveUp() {
            if (dead) return;
            dead = true;
            var fresh = canvas.cloneNode(false);
            if (canvas.parentNode) { canvas.parentNode.replaceChild(fresh, canvas); cpu(fresh); }
          }
          K.note('smoke', 'on the graphics card, ' + NX + ' by ' + NY + ' cells');
          var skip = false, late = 0;
          K.frame(document.body, function (t, dt) {
            if (dead) return;
            // a device that cannot keep up steps the smoke every other frame
            if (K.light && (skip = !skip)) { late = dt; return; }
            try {
              dt = Math.min(dt + late, 1 / 30); late = 0;
              tell(age, dt); age += dt;
              var e = device.createCommandEncoder();
              step(e);
              pass(e, ctx.getCurrentTexture().createView(), picture, gShow);
              device.queue.submit([e.finish()]);
            } catch (err) { giveUp(); }
          });
          device.lost.then(giveUp);
          return true;
        });
      });
    });
  }

  var fellBack = false;
  function plain() { if (!fellBack) { fellBack = true; cpu(cv); } }
  if (window.navigator && navigator.gpu && window.GPUTextureUsage) {
    try { gpu(cv).then(function (ok) { if (!ok) plain(); }, plain); } catch (e) { plain(); }
  } else plain();
})();
