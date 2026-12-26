/* Colour themes to try. A small row of swatches in the corner swaps the two theme colours for the
   whole page. It is here while the palette is being chosen, and comes out once one is picked. */
(function () {
  'use strict';
  var row = document.createElement('div'), name = document.createElement('span'), saved = null, buttons;
  try { saved = window.localStorage.getItem('pooya-theme'); } catch (e) {}
  row.className = 'themes';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Color theme');
  buttons = K.themes.map(function (t) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', t[0]);
    b.style.setProperty('--g', t[1]);
    b.style.setProperty('--a', t[2]);
    b.addEventListener('click', function () { pick(t[0]); });
    row.appendChild(b);
    return b;
  });
  row.appendChild(name);
  function pick(which) {
    var now = K.setTheme(which);
    K.themes.forEach(function (t, i) { buttons[i].setAttribute('aria-pressed', t[0] === now ? 'true' : 'false'); });
    name.textContent = now;
    try { window.localStorage.setItem('pooya-theme', now); } catch (e) {}
  }
  document.body.appendChild(row);
  pick(saved);
})();
