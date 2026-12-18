/* Language choice for the calculator site (not the games in /games/).
 * - First visit with no saved choice: on the default (x-default) pages only,
 *   open the version that matches the browser language (Korean → /ko/ …,
 *   a language with no page of its own → English).
 * - Clicking a language link saves the choice, and every page then opens in it.
 * - The choice is shared with the games hub through localStorage "gamebox:lang"
 *   ("ko" or "en"); the exact calculator language is kept in "gametools:lang".
 * Crawlers are never redirected, so every language page stays indexable. */
(function (root) {
  'use strict';
  var KEY_EXACT = 'gametools:lang';
  var KEY_SHARED = 'gamebox:lang';
  var SUPPORTED = ['ko', 'en', 'ja', 'es', 'pt-BR'];
  var BOT = /bot|crawl|spider|slurp|mediapartners|adsbot|lighthouse|inspectiontool|headless/i;

  function norm(tag) {
    var l = String(tag || '').toLowerCase();
    if (l.indexOf('ko') === 0) return 'ko';
    if (l.indexOf('ja') === 0) return 'ja';
    if (l.indexOf('es') === 0) return 'es';
    if (l.indexOf('pt') === 0) return 'pt-BR';
    if (l.indexOf('en') === 0) return 'en';
    return null;
  }

  function detect(langs) {
    for (var i = 0; i < (langs || []).length; i++) {
      var l = norm(langs[i]);
      if (l) return l;
    }
    return 'en';
  }

  function saved(exact, shared) {
    var e = norm(exact);
    if (e && SUPPORTED.indexOf(e) >= 0) {
      // The games hub may have changed the shared ko/en choice after this was saved.
      var s = norm(shared);
      if (s && (s === 'ko') !== (e === 'ko')) return s;
      return e;
    }
    var sh = norm(shared);
    return sh === 'ko' || sh === 'en' ? sh : null;
  }

  /* Pure decision used by the page and by the check script.
   * o = {pageLang, isDefaultPage, alternates:{lang:href}, savedExact, savedShared, languages, userAgent}
   * returns the href to open, or null to stay. */
  function decide(o) {
    if (BOT.test(o.userAgent || '')) return null;
    var current = norm(o.pageLang);
    var choice = saved(o.savedExact, o.savedShared);
    if (!choice && !o.isDefaultPage) return null;
    var want = choice || detect(o.languages);
    if (!want || want === current) return null;
    var href = (o.alternates || {})[want];
    return href || null;
  }

  function sharedValue(lang) { return lang === 'ko' ? 'ko' : 'en'; }

  root.SiteLang = { norm: norm, detect: detect, saved: saved, decide: decide, sharedValue: sharedValue };
  if (typeof document === 'undefined') return;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var alternates = {};
  var xDefault = null;
  var links = document.querySelectorAll('link[rel="alternate"][hreflang]');
  for (var i = 0; i < links.length; i++) {
    var h = links[i].getAttribute('hreflang');
    if (h === 'x-default') xDefault = links[i].href;
    else if (norm(h)) alternates[norm(h)] = links[i].href;
  }
  var canon = document.querySelector('link[rel="canonical"]');
  var here = location.origin + location.pathname;
  var isDefaultPage = !!xDefault && (xDefault === here || (canon && xDefault === canon.href && here === canon.href));

  var target = decide({
    pageLang: document.documentElement.lang,
    isDefaultPage: isDefaultPage,
    alternates: alternates,
    savedExact: get(KEY_EXACT),
    savedShared: get(KEY_SHARED),
    languages: navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language],
    userAgent: navigator.userAgent
  });
  // Guard against a redirect loop if a page's language were ever mislabeled.
  var guard = 'gametools:redirected';
  var already = null;
  try { already = sessionStorage.getItem(guard); } catch (e) {}
  if (target && target !== location.href && already !== target) {
    try { sessionStorage.setItem(guard, target); } catch (e) {}
    location.replace(target + location.hash);
    return;
  }

  // A click on any language link (they all carry hreflang) saves the choice.
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[hreflang]') : null;
    if (!a) return;
    var l = norm(a.getAttribute('hreflang'));
    if (!l) return;
    set(KEY_EXACT, l);
    set(KEY_SHARED, sharedValue(l));
  }, true);
})(typeof window !== 'undefined' ? window : globalThis);
