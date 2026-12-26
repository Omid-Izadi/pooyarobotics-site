/* Two languages. Every line of copy carries its Persian in data-fa. This swaps the words, the reading
   direction and the typefaces, and tells the pieces that set type themselves (the poster, the film). */
(function () {
  'use strict';
  var root = document.documentElement, hooks = [], saved = null, tabs = null;
  var words = [].slice.call(document.querySelectorAll('[data-fa]')).map(function (el) { return { el: el, en: el.textContent, fa: el.getAttribute('data-fa') }; });
  var labels = [].slice.call(document.querySelectorAll('[data-fa-label]')).map(function (el) { return { el: el, en: el.getAttribute('aria-label'), fa: el.getAttribute('data-fa-label') }; });
  // a second line that is set in the other language: Persian beside English copy, English beside Persian
  var others = [].slice.call(document.querySelectorAll('[data-swap]')).map(function (el) { return { el: el, fa: el.textContent, en: el.getAttribute('data-swap') }; });

  K.lang = 'en';
  K.onLang = function (f) { hooks.push(f); };
  // the right one of two strings for the language in use
  K.say = function (en, fa) { return K.lang === 'fa' && fa ? fa : en; };
  K.setLang = function (name) {
    var fa = name === 'fa';
    K.lang = fa ? 'fa' : 'en';
    root.lang = K.lang;
    root.dir = fa ? 'rtl' : 'ltr';
    words.forEach(function (w) { w.el.textContent = fa ? w.fa : w.en; });
    labels.forEach(function (w) { w.el.setAttribute('aria-label', fa ? w.fa : w.en); });
    others.forEach(function (w) {
      w.el.textContent = fa ? w.en : w.fa;
      w.el.lang = fa ? 'en' : 'fa';
      w.el.dir = fa ? 'ltr' : 'rtl';
    });
    if (tabs) tabs.set(K.lang);
    hooks.forEach(function (f) { f(K.lang); });
    try { window.localStorage.setItem('pooya-lang', K.lang); } catch (e) {}
  };

  var el = document.getElementById('lang');
  if (el) tabs = K.tabs(el, 'data-lang', K.setLang);
  try { saved = window.localStorage.getItem('pooya-lang'); } catch (e) {}
  // a visitor whose browser is set to Persian starts in Persian
  if (!saved && /^fa\b/i.test(window.navigator.language || '')) saved = 'fa';
  // the other scripts are not loaded yet, so they hear about a saved choice once they are
  if (saved === 'fa') window.addEventListener('DOMContentLoaded', function () { K.setLang('fa'); });
})();
