/* Game box ads: breaks only, never during play. Off until /games/ads-config.js says
 * window.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-…' }. A missing config file means off.
 * Uses Google's H5 Games Ads (Ad Placement API: adBreak / adConfig) and an optional display slot
 * on result screens. No rewarded ads, nothing that gates progress. */
(function (root) {
  'use strict';
  var KINDS = { death: 1, next: 1, result: 1 };
  var GAP = 180000, GRACE = 180000;            // at most one break every 3 minutes, none in the first 3
  var started = Date.now(), last = 0, loaded = false, playing = false, hooks = {};
  function cfg() {
    var c = root.GAMEBOX_ADS;
    return c && c.enabled === true && /^ca-pub-\d{10,20}$/.test(String(c.client || '')) ? c : null;
  }
  function load(c) {
    if (loaded || !root.document) return;
    loaded = true;
    var s = root.document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(c.client);
    s.setAttribute('data-ad-frequency-hint', '180s');
    root.document.head.appendChild(s);
    root.adsbygoogle = root.adsbygoogle || [];
    root.adBreak = root.adConfig = function (o) { root.adsbygoogle.push(o); };
    root.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }
  var A = {
    log: [],                                   // every break the game asked for (tests read this)
    // the game says when real play is on screen; breaks are refused while it is
    setPlaying: function (b) { playing = !!b; },
    isPlaying: function () { return playing; },
    // pause/resume audio around an ad
    hooks: function (h) { hooks = h || {}; },
    enabled: function () { return !!cfg(); },
    breakAt: function (kind, name, now) {
      now = now || Date.now();
      A.log.push({ kind: kind, name: name, playing: playing, at: now });
      var c = cfg();
      if (!c || playing || !KINDS[kind]) return false;
      if (now - started < GRACE || (last && now - last < GAP)) return false;
      last = now;
      load(c);
      try {
        root.adBreak({
          type: 'next', name: String(name || kind).slice(0, 40),
          beforeAd: function () { if (root.GameMusic) root.GameMusic.hold(true); if (hooks.pause) hooks.pause(); },
          afterAd: function () { if (root.GameMusic) root.GameMusic.hold(false); if (hooks.resume) hooks.resume(); }
        });
      } catch (e) { return false; }
      return true;
    },
    // an optional display unit, for result and game-over screens only; hidden when ads are off
    slot: function (el) {
      if (!el) return false;
      var c = cfg();
      if (!c || playing) { el.innerHTML = ''; el.style.display = 'none'; el.classList.remove('on'); return false; }
      load(c);
      el.style.display = 'block'; el.classList.add('on');
      if (!el.firstChild) {
        var ins = root.document.createElement('ins');
        ins.className = 'adsbygoogle'; ins.style.display = 'block';
        ins.setAttribute('data-ad-client', c.client);
        if (c.slot) ins.setAttribute('data-ad-slot', String(c.slot));
        ins.setAttribute('data-ad-format', 'auto'); ins.setAttribute('data-full-width-responsive', 'true');
        el.appendChild(ins);
        try { (root.adsbygoogle = root.adsbygoogle || []).push({}); } catch (e) { /* */ }
      }
      return true;
    },
    _reset: function (t) { started = t != null ? t : Date.now(); last = 0; playing = false; A.log = []; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
  else root.GameAds = A;
})(typeof window !== 'undefined' ? window : this);
