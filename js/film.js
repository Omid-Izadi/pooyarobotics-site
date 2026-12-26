/* The film waits behind one button, in two cuts: English and Persian. Nothing loads until it is
   pressed. The cut follows the language of the page until the visitor picks one here. Once it has
   played to the end, a second button beside "play it again" leads on to the sign-up. */
(function () {
  'use strict';
  var video = document.getElementById('film-video'), play = document.getElementById('film-play'), pick = document.getElementById('film-cut');
  var next = document.getElementById('film-next');
  if (!video || !play || document.body.getAttribute('data-film') === 'off') return;
  var label = play.querySelector('[data-fa]') || play, cut = 'en', chosen = false, seen = false, wanted = false, tabs = null;
  var missing = {};   // a cut whose file would not load

  function words() {
    label.textContent = seen ? K.say(label.getAttribute('data-again'), label.getAttribute('data-again-fa')) : K.say('Play the film', label.getAttribute('data-fa'));
  }
  function start() {
    wanted = true;
    video.controls = true;
    play.hidden = true;
    if (next) next.hidden = true;
    document.body.classList.add('film-on');
    var started = video.play();
    if (started && started.catch) started.catch(function () {});
  }
  function rest() {
    wanted = false;
    video.pause();
    video.controls = false;
    play.hidden = false;
    if (next) next.hidden = !seen;
    document.body.classList.remove('film-on');
    words();
  }
  function use(name) {
    if (missing[name]) name = 'en';
    cut = name;
    if (tabs) tabs.set(name);
    var src = video.getAttribute('data-src-' + name);
    if (video.getAttribute('src') !== src) { rest(); video.setAttribute('src', src); video.load(); }
  }
  // a cut that is not there yet falls back to the English one, and plays on if play was pressed
  video.addEventListener('error', function () {
    var go = wanted;
    if (cut === 'en') return;
    missing[cut] = true;
    use('en');
    if (go) start();
  });
  if (pick) tabs = K.tabs(pick, 'data-cut', function (name) { chosen = true; use(name); });
  K.onLang(function (lang) { if (!chosen && video.paused) use(lang); words(); });

  play.addEventListener('click', start);
  video.addEventListener('ended', function () {
    seen = true;
    rest();
    video.load();
  });
  video.addEventListener('pause', function () { if (!video.seeking) document.body.classList.remove('film-on'); });
  video.addEventListener('play', function () { document.body.classList.add('film-on'); });
})();
