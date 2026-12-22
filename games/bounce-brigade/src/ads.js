/* Game box ads, the same small module in every game. Off unless ../ads-config.js sets
   window.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-…', slots: { result: '1234567890' } }.
   A missing config file means no ads at all. Ads use Google's H5 Games Ads (Ad Placement API: adBreak/adConfig).
   Rules kept here so no game can break them:
   - never while a board is being played (the game calls GameAds.playing(true/false))
   - only at breaks: 'death' (knocked out), 'next' (between stages), 'result' (result screen)
   - nothing in the first few minutes, at most one break every ~3 minutes
   - sound is paused while an ad shows, and the game goes on whether or not an ad shows (no reward ads) */
(function (root) {
  'use strict';
  var FIRST_MS = 4 * 60 * 1000, GAP_MS = 3 * 60 * 1000;
  var KIND = { death: 'next', next: 'next', result: 'browse' };
  var st = { playing: false, start: null, last: 0, loaded: false, hooks: { pause: null, resume: null }, log: [] };
  function now() { return api.clock ? api.clock() : Date.now(); }
  function cfg() { var c = root.GAMEBOX_ADS; return c && c.enabled === true && typeof c.client === 'string' && /^ca-pub-\d{6,}$/.test(c.client) ? c : null; }
  function enabled() { return !!cfg(); }
  function load(c) {
    if (st.loaded || !root.document || !root.document.createElement) return;
    st.loaded = true;
    root.adsbygoogle = root.adsbygoogle || [];
    root.adBreak = root.adConfig = function (o) { root.adsbygoogle.push(o); };
    var s = root.document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.setAttribute('data-ad-frequency-hint', Math.round(GAP_MS / 1000) + 's');
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(c.client);
    (root.document.head || root.document.body).appendChild(s);
    root.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }
  function init(o) {
    if (st.start == null) st.start = now();
    if (o) { if (o.pause) st.hooks.pause = o.pause; if (o.resume) st.hooks.resume = o.resume; }
    var c = cfg(); if (c) load(c);
    return enabled();
  }
  function playing(on) { st.playing = !!on; }
  // returns true only when a break was actually asked for
  function breakAt(kind, name) {
    if (st.start == null) st.start = now();
    var c = cfg(), t = now();
    if (!c || !KIND[kind] || st.playing) return false;
    if (t - st.start < FIRST_MS || (st.last && t - st.last < GAP_MS)) return false;
    load(c);
    if (typeof root.adBreak !== 'function') return false;
    st.last = t; st.log.push(kind);
    root.adBreak({ type: KIND[kind], name: String(name || kind),
      beforeAd: function () { if (root.GameMusic) root.GameMusic.hold(true); if (st.hooks.pause) st.hooks.pause(); },
      afterAd: function () { if (root.GameMusic) root.GameMusic.hold(false); if (st.hooks.resume) st.hooks.resume(); } });
    return true;
  }
  // optional display unit, only on result or knocked-out screens, away from buttons
  function slot(el, which) {
    var c = cfg(); if (!c || !el || st.playing || !root.document) return false;
    var id = c.slots && c.slots[which || 'result']; if (!id || !/^\d{6,}$/.test(String(id))) return false;
    if (el.getAttribute && el.getAttribute('data-ad-filled')) return true;
    var ins = root.document.createElement('ins');
    ins.className = 'adsbygoogle'; ins.style.display = 'block';
    ins.setAttribute('data-ad-client', c.client); ins.setAttribute('data-ad-slot', String(id));
    ins.setAttribute('data-ad-format', 'auto'); ins.setAttribute('data-full-width-responsive', 'true');
    el.appendChild(ins); el.setAttribute('data-ad-filled', '1');
    try { (root.adsbygoogle = root.adsbygoogle || []).push({}); } catch (e) {}
    return true;
  }
  var api = { init: init, playing: playing, breakAt: breakAt, slot: slot, enabled: enabled, FIRST_MS: FIRST_MS, GAP_MS: GAP_MS, clock: null,
    _state: st, _reset: function () { st.playing = false; st.start = null; st.last = 0; st.loaded = false; st.log = []; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GameAds = root.GameAds || api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
