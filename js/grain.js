/* Film grain over the whole page: one small tile of light and dark specks, laid down at a new
   offset twelve times a second, the way grain moves between frames of film. */
(function () {
  'use strict';
  var c = document.getElementById('grain');
  if (!c) return;
  var ctx = c.getContext('2d'), tile = document.createElement('canvas'), N = 192, pattern = null, w = 0, h = 0, due = 0;
  tile.width = tile.height = N;
  (function () {
    var t = tile.getContext('2d'), im = t.createImageData(N, N), d = im.data, i, v;
    for (i = 0; i < d.length; i += 4) {
      v = Math.random() < 0.5 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = Math.random() * 30;
    }
    t.putImageData(im, 0, 0);
  })();
  function draw() {
    var ox = Math.floor(Math.random() * N), oy = Math.floor(Math.random() * N);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w + N, h + N);
    ctx.restore();
  }
  function size() {
    // one grain per CSS pixel, so it looks the same size on every screen
    w = c.width = window.innerWidth;
    h = c.height = window.innerHeight;
    pattern = ctx.createPattern(tile, 'repeat');
    draw();
  }
  window.addEventListener('resize', size);
  size();
  if (!K.calm()) K.frame(document.body, function (t) {
    if (t < due) return;
    due = t + 1 / 12;
    draw();
  });
})();
