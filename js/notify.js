/* Stay in contact: one field for an email address. The mark above the field is its reader. It wakes
   when the field is picked, keeps its eye on the end of what is typed, nods twice at an address it
   accepts and shakes its head at one it does not.

   Where the addresses go has not been chosen yet, so this page keeps none. send() below is the one
   place that changes when there is a home for them. Until then the page says so after a sign-up. */
(function () {
  'use strict';
  var form = document.getElementById('notify-form');
  if (!form || document.body.getAttribute('data-signup') === 'off') return;
  var input = document.getElementById('notify-email'), trap = document.getElementById('notify-trap'), submit = form.querySelector('button');
  var title = document.getElementById('notify-title'), note = document.getElementById('notify-note');
  var done = document.getElementById('notify-done'), who = document.getElementById('notify-who'), again = document.getElementById('notify-again');
  var svg = document.querySelector('[data-seal="reader"]');
  var en = { title: title.textContent, note: note.textContent, hint: input.getAttribute('placeholder') };
  var GOOD = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var state = 'idle';   // idle, bad (not an address), fail (could not be sent), done
  var kept = false, busy = false, act = null;

  // Send one address to wherever sign-ups are kept, and answer true once it is kept there.
  // There is nowhere yet, so this keeps nothing and answers false.
  function send(email) {
    return new Promise(function (answer) { setTimeout(function () { answer(false); }, 400); });
  }

  function words() {
    var line;
    title.textContent = state === 'done' ? K.say(title.getAttribute('data-done'), title.getAttribute('data-done-fa')) : K.say(en.title, title.getAttribute('data-fa'));
    if (state === 'bad') line = K.say(note.getAttribute('data-bad'), note.getAttribute('data-bad-fa'));
    else if (state === 'fail') line = K.say(note.getAttribute('data-fail'), note.getAttribute('data-fail-fa'));
    else if (state === 'done') line = kept ? '' : K.say(note.getAttribute('data-preview'), note.getAttribute('data-preview-fa'));
    else line = K.say(en.note, note.getAttribute('data-fa'));
    note.textContent = line;
    note.hidden = !line;
    note.classList.toggle('bad', state === 'bad' || state === 'fail');
    input.setAttribute('placeholder', K.say(en.hint, input.getAttribute('data-fa-placeholder')));
  }
  function show(next) {
    state = next;
    if (next === 'bad') input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    form.hidden = next === 'done';
    done.hidden = next !== 'done';
    words();
  }
  function hold(on) { busy = on; submit.disabled = on; input.readOnly = on; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var email = input.value.trim();
    if (!GOOD.test(email)) { show('bad'); act = { no: true, t: 0, len: 0.7 }; input.focus(); return; }
    show('idle');
    hold(true);
    // a filled trap means a machine wrote this: it gets the same answer and nothing is sent
    (trap && trap.value ? Promise.resolve(false) : send(email)).then(function (ok) {
      hold(false);
      kept = ok === true;
      who.textContent = email;
      show('done');
      act = { yes: true, t: 0, len: 0.9 };
      done.focus({ preventScroll: true });
    }, function () {
      hold(false);
      show('fail');
      act = { no: true, t: 0, len: 0.7 };
    });
  });
  input.addEventListener('input', function () { if (state === 'bad' || state === 'fail') show('idle'); });
  again.addEventListener('click', function () { input.value = ''; show('idle'); input.focus(); });
  K.onLang(words);

  // A link that leads here puts the visitor straight in the field. Not on a phone, where that would
  // throw the keyboard up before the page has arrived.
  [].forEach.call(document.querySelectorAll('a[href="#notify"]'), function (a) {
    a.addEventListener('click', function () {
      if (state !== 'done' && window.matchMedia('(hover: hover)').matches) input.focus({ preventScroll: true });
    });
  });

  /* ---------- the reader ---------- */
  if (!svg) return;
  var seal = new K.Seal(svg), mind = new K.Mind(), mark = svg.parentNode;
  if (K.calm()) return;
  var ruler = document.createElement('canvas').getContext('2d'), type = null;
  function forget() { type = null; }
  window.addEventListener('resize', forget);
  K.onLang(forget);
  // where the end of the typed text is on the screen
  function caret() {
    var r = input.getBoundingClientRect(), wide;
    if (!type) {
      var cs = window.getComputedStyle(input);
      type = { font: (cs.fontWeight || '400') + ' ' + (cs.fontSize || '18px') + ' ' + (cs.fontFamily || 'sans-serif'), size: parseFloat(cs.fontSize) || 18, pad: parseFloat(cs.paddingLeft) || 0 };
    }
    if (!input.value) return [K.lang === 'fa' ? r.right - type.pad : r.left + type.pad, r.top + r.height / 2];
    if (ruler) { ruler.font = type.font; wide = ruler.measureText(input.value).width; } else wide = input.value.length * type.size * 0.55;
    return [K.clamp(r.left + type.pad + wide - input.scrollLeft, r.left + type.pad, r.right - type.pad), r.top + r.height / 2];
  }
  K.frame(mark, function (t, dt) {
    var r = svg.getBoundingClientRect(), w = Math.max(1, r.width), x = r.left + w / 2, y = r.top + w / 2;
    var typing = document.activeElement === input, sees, dx = 0, dy = 0.4, c, u, b;
    if (typing) { c = caret(); sees = true; dx = (c[0] - x) / w; dy = (c[1] - y) / w; }
    else {
      sees = K.sees(x, y, Math.max(240, w * 2.8), mark);
      if (K.mouse.here) { dx = (K.mouse.x - x) / w; dy = (K.mouse.y - y) / w; }
    }
    mind.step(dt, sees || !!act, dx, dy);
    seal.turn = mind.turn; seal.look = mind.look; seal.pitch = mind.pitch; seal.tilt = mind.tilt; seal.blink = mind.blink;
    if (act) {
      u = act.t / act.len;
      b = Math.min(1, u * 8, (1 - u) * 8);          // into the gesture and out of it again
      if (act.t === 0 && act.yes) mind.winkNow();
      if (act.yes) {
        // yes: it faces the visitor and nods twice
        seal.look = K.lerp(mind.look, 0, b);
        seal.pitch = K.lerp(mind.pitch, -0.2 + 1.2 * (0.5 - 0.5 * Math.cos(u * Math.PI * 4)), b);
      } else {
        // no: it shakes its head, a little less each time
        seal.look = K.lerp(mind.look, Math.sin(u * Math.PI * 6) * 0.9 * (1 - u), b);
        seal.pitch = K.lerp(mind.pitch, 0.1, b);
      }
      seal.tilt = mind.tilt * (1 - b);
      act.t += dt;
      if (act.t >= act.len) act = null;
    }
    seal.live(mind.live);
    seal.draw();
  });
})();
