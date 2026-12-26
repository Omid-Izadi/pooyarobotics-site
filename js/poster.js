/* Flex poster. Four words stacked to fill the frame. The picked word takes most of the height and its
   full weight; the others step back to a thin line each. Every word is fitted to the margins with the
   width axis of Roboto Flex, so nothing is stretched. Under the poster sits the line of the film that
   the word comes from. After "Flex poster" on the mood board.

   The page stops on the poster while the scroll wheel moves through the four words, one after the
   other. Pressing a word scrolls to it. For a visitor who asked for less motion the poster does not
   hold the page: there a word is picked by pressing it.

   In Persian the letters join, so a word cannot be set letter by letter and Vazirmatn has no width
   axis. There the word is stretched the way Persian lettering has always done it: with kashida, the
   long stroke between two joined letters. */
(function () {
  'use strict';
  var el = document.getElementById('poster');
  if (!el) return;
  var rows = [].slice.call(el.querySelectorAll('.poster-line')), n = rows.length;
  var en = document.getElementById('said-en'), fa = document.getElementById('said-fa');
  var scene = document.getElementById('tale'), pinned = false;
  var LATIN = '"Roboto Flex", sans-serif', PERSIAN = 'Vazirmatn, sans-serif', STEPS = 5, CONTRAST = 0.75, EASE = 7;
  var KASHIDA = '\u0640', LONE = '\u0627\u0622\u062F\u0630\u0631\u0632\u0698\u0648';   // letters that never join the next one
  var persian = false, FAMILY = LATIN;
  var least = K.lerp(1, 0.42, CONTRAST) / n;

  // k is how loud a line is, 0 to 1. The loud line takes most of the height, the quiet ones share the rest.
  function share(k) { return least + (1 - n * least) * k; }
  function axes(span, k, wdth) {
    span.style.fontVariationSettings = persian ? '"wght" ' + K.lerp(220, 900, k).toFixed(0) : '"wght" ' + K.lerp(260, 1000, k).toFixed(0) + ', "wdth" ' + wdth.toFixed(1);
  }
  // a Persian word with n kashidas at the last place two of its letters join
  function stretch(r, n) {
    if (n === r.long) return;
    r.long = n;
    r.spans[0].textContent = r.text.slice(0, r.at) + new Array(n + 1).join(KASHIDA) + r.text.slice(r.at);
  }
  function total(r) { var w = 0; r.spans.forEach(function (s) { w += s.offsetWidth; }); return w || 1; }

  var R = rows.map(function (row, i) {
    var word = document.createElement('span');
    word.className = 'word';
    word.setAttribute('aria-hidden', 'true');
    var r = { row: row, word: word, spans: [], en: row.textContent.trim(), fa: row.getAttribute('data-word-fa') || '', text: '', at: 0, long: 0, k: i ? 0 : 1, fit: [], ink: 0.75 };
    row.textContent = '';
    row.appendChild(word);
    return r;
  });
  // Set the words in the language of the page: English letter by letter, Persian as one joined word.
  function compose() {
    persian = K.lang === 'fa';
    FAMILY = persian ? PERSIAN : LATIN;
    R.forEach(function (r) {
      var i;
      r.text = persian && r.fa ? r.fa : r.en;
      r.word.textContent = '';
      r.long = 0; r.at = 0;
      if (persian) for (i = r.text.length - 1; i > 0; i--) if (LONE.indexOf(r.text[i - 1]) < 0) { r.at = i; break; }
      r.spans = (persian ? [r.text] : r.text.split('')).map(function (ch) { var s = document.createElement('span'); s.textContent = ch; r.word.appendChild(s); return s; });
      r.row.setAttribute('aria-label', r.text + '. ' + r.row.getAttribute(persian ? 'data-line-fa' : 'data-line-en'));
    });
  }
  compose();

  var W = 0, H = 0, turn = -1, ready = false, settled = false;

  function pick(i) {
    if (i === turn) return;
    turn = i; settled = false;
    if (en) en.textContent = rows[i].getAttribute('data-line-en');
    if (fa) fa.textContent = rows[i].getAttribute('data-line-fa');
  }
  rows.forEach(function (row, i) {
    row.addEventListener('click', function () {
      if (!pinned) return pick(i);
      // go to the part of the scroll that belongs to this word
      var r = scene.getBoundingClientRect(), room = r.height - window.innerHeight;
      window.scrollTo(0, window.scrollY + r.top + room * (i + 0.5) / n);
    });
    row.addEventListener('focus', function () { if (!pinned) pick(i); });
  });

  // Try five loudness steps and find, for each word, the width setting (25 to 151) that makes it fill
  // the margins; for a Persian word, how many kashidas do. While it runs the poster only blends between those answers, so nothing is measured again.
  function measure() {
    W = el.clientWidth; H = el.clientHeight;
    if (W < 10 || H < 10) return;
    var inner = W * 0.988 * 0.97, probe = document.createElement('canvas').getContext('2d'), j, q;
    probe.font = '900 100px ' + FAMILY;
    probe.direction = persian ? 'rtl' : 'ltr';
    R.forEach(function (r) {
      var m = probe.measureText(r.text), up = m.actualBoundingBoxAscent / 100, down = m.actualBoundingBoxDescent / 100;
      var A = (m.fontBoundingBoxAscent || 93) / 100, D = (m.fontBoundingBoxDescent || 24) / 100;
      r.ink = Math.max(0.5, up + down);
      // line-height is 1, so the baseline sits this far down the line box; move the ink to the middle of the row
      var base = (1 - (A + D)) / 2 + A;
      r.word.style.transform = 'translateY(' + (0.5 - (base + (down - up) / 2)).toFixed(4) + 'em)';
      r.fit = [];
    });
    for (j = 0; j < STEPS; j++) {
      var k = j / (STEPS - 1);
      var F = R.map(function (r) { return { lo: persian ? 0 : 25, hi: persian ? 48 : 151, size: share(k) * H * 0.86 / r.ink }; });
      R.forEach(function (r, i) { if (persian) stretch(r, 0); r.word.style.fontSize = F[i].size + 'px'; r.spans.forEach(function (s) { axes(s, k, 25); }); });
      // too long even at its narrowest: smaller type
      R.map(total).forEach(function (w, i) { if (w > inner) { F[i].size *= inner / w; F[i].hi = F[i].lo; R[i].word.style.fontSize = F[i].size + 'px'; } });
      for (q = 0; q < 7; q++) {
        R.forEach(function (r, i) {
          var mid = (F[i].lo + F[i].hi) / 2;
          if (persian) stretch(r, Math.round(mid)); else r.spans.forEach(function (s) { axes(s, k, mid); });
        });
        R.map(total).forEach(function (w, i) { var mid = (F[i].lo + F[i].hi) / 2; if (w > inner) F[i].hi = mid; else F[i].lo = mid; });
      }
      R.forEach(function (r, i) { r.fit.push({ size: F[i].size, wdth: persian ? Math.floor(F[i].lo) : F[i].lo }); });
    }
    ready = true; settled = false;
  }

  function frame(t, dt) {
    if (!ready) return;
    var calm = K.calm(), y = 0, still = true;
    if (pinned) pick(K.clamp(Math.floor(K.progress(scene) * n), 0, n - 1));   // the scroll picks the word
    if (settled) return;
    R.forEach(function (r, i) {
      var to = i === turn ? 1 : 0;
      r.k = calm || Math.abs(to - r.k) < 0.002 ? to : r.k + (to - r.k) * Math.min(1, dt * EASE);   // these always add up to 1, so the heights add up too
      if (r.k !== to) still = false;
      var u = K.clamp(r.k, 0, 1) * (STEPS - 1), j = Math.min(STEPS - 2, Math.floor(u)), a = r.fit[j], b = r.fit[j + 1], h = share(r.k) * H;
      r.row.style.top = y.toFixed(2) + 'px';
      r.row.style.height = h.toFixed(2) + 'px';
      y += h;
      r.word.style.fontSize = K.lerp(a.size, b.size, u - j).toFixed(2) + 'px';
      var wdth = K.lerp(a.wdth, b.wdth, u - j);
      if (persian) stretch(r, Math.floor(wdth));
      r.spans.forEach(function (s) { axes(s, r.k, wdth); });
    });
    settled = still;
  }

  K.onLang(function () {
    compose();
    ready = false;
    K.fonts([['900 40px ' + FAMILY, R[0].text], ['300 40px ' + FAMILY, R[0].text]], function () { measure(); pick(turn < 0 ? 0 : turn); });
  });
  K.fonts([['900 40px ' + FAMILY, 'Stone'], ['300 40px ' + FAMILY, 'Stone']], function () {
    el.classList.add('live');
    pinned = !!scene && !K.calm();
    if (pinned) scene.classList.add('live');
    pick(0);
    measure();
    // if the typeface arrives late, fit the words again with the real letters
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    var timer = 0;
    if (window.ResizeObserver) new ResizeObserver(function () {
      if (el.clientWidth === W && el.clientHeight === H) return;
      clearTimeout(timer); timer = setTimeout(measure, 120);
    }).observe(el);
    K.frame(el, frame);
  });
})();
