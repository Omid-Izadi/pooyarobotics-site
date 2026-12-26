/* Pieces from the robot animation mood board, playing on the page: Person to person and Assembly.
   The pieces themselves, and everything they are drawn with, are in js/board.js, copied from the
   board. This file gives each one its box, its colours and, for one that plays with the scroll, the
   place of the page. A box is marked data-piece with the piece's name and data-ground with dark,
   light or accent, after the section it stands in.

   Paragraphs beside a scroll piece can come in on the way: one marked data-at="0.36" inside the same
   scene stays unseen (class wait) until the scene is that far along.

   A piece measures its box once, when it starts. So when the box changes size the piece starts again. */
(function () {
  'use strict';
  var Board = window.Board;
  if (!Board) return;

  // The board draws with five colours. On the site they are the site's own: the quiet tone, which the
  // board keeps for floors, wires and benches, is the deep colour of the theme.
  function look(ground) {
    var P = K.paint, dark = ground === 'dark';
    return { bg: ground === 'accent' ? P.accent : dark ? P.ink : P.bone, fg: dark ? P.bone : P.ink, a: ground === 'accent' ? P.bone : P.accent, b: P.live, mid: P.ground, grain: 0 };
  }
  // What is heard as a scroll piece passes its moments, going down and coming back: [where, sound, sound on the way back, options]
  var parts = [], i;
  for (i = 0; i < 16; i++) parts.push([0.18 + i * 0.05, 'tock', 'tock', { gain: 0.5, rate: 0.8 + i * 0.035 }]);
  var MARKS = {
    'scene-grow': parts.concat([[0.96, 'wake', 'sleep']])
  };

  [].forEach.call(document.querySelectorAll('[data-piece]'), function (el) {
    var piece = Board.find(el.getAttribute('data-piece')), scene = el.closest ? el.closest('[data-scene]') : null;
    if (!piece) return;
    var w = 0, h = 0, timer = 0, heard = {}, marks = MARKS[piece.id] || [], scroll = piece.input === 'scroll' && scene;
    var says = scroll ? [].slice.call(scene.querySelectorAll('[data-at]')) : [];
    function tell(p) { says.forEach(function (s) { s.classList.toggle('wait', p < +s.getAttribute('data-at')); }); }
    function start() {
      var o, k;
      w = el.clientWidth; h = el.clientHeight;
      Board.unmount(el);
      if (w < 60 || h < 60) return;
      o = Board.defaults(piece, 'firuzeh', 0);
      var c = look(el.getAttribute('data-ground'));
      for (k in c) o[k] = c[k];
      if (scroll) el.__scrub = K.calm() ? 1 : K.progress(scene);
      try { piece.run(el, o); } catch (e) { Board.unmount(el); if (window.console) console.error(e); }
    }
    function again() {
      if (el.clientWidth === w && el.clientHeight === h) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(start, 150);
    }
    if (window.ResizeObserver) new ResizeObserver(again).observe(el);
    window.addEventListener('resize', again);
    K.onTheme(start);
    start();
    // a scroll piece is told where the page is; with less motion asked for it rests on its last picture
    if (scroll) tell(K.calm() ? 1 : K.progress(scene));
    if (scroll) K.frame(scene, function () {
      var p = K.calm() ? 1 : K.progress(scene);
      el.__scrub = p;
      tell(p);
      if (!K.calm()) K.passed(heard, p, marks, function (m, up) { K.cue(up ? m[1] : m[2], m[3]); });
    });
  });
})();
