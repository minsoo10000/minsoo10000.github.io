/* 작은 게임 상자 — ad breaks, off unless the site turns them on.
 * window.GameAds.breakAt(kind, name)  kind: 'death' | 'next' | 'result'. Shows a Google H5 Games Ads break (Ad Placement API)
 *   only when ../ads-config.js sets window.GAMEBOX_ADS = { enabled: true, client: 'ca-pub-...' }. A missing file means no ads.
 * window.GameAds.slot(el)  an optional display unit, used only on result screens (needs GAMEBOX_ADS.slot).
 * Rules kept here so no game can break them: never while a run is being played (setPlaying), none in the first 3 minutes,
 * at most one break every 3 minutes, sound paused while an ad shows, never a reward ad, never anything that gates progress.
 */
(function (root) {
  'use strict';
  var FIRST_MS = 180000, GAP_MS = 180000;
  function make(win, clock) {
    win = win || {}; clock = clock || function () { return Date.now(); };
    var cfg = win.GAMEBOX_ADS && typeof win.GAMEBOX_ADS === 'object' ? win.GAMEBOX_ADS : {};
    var on = cfg.enabled === true && /^ca-pub-\d{6,20}$/.test(String(cfg.client || ''));
    var t0 = clock(), last = -Infinity, playing = false, loaded = false, showing = false, pauseFns = [], resumeFns = [], log = [];
    var first = typeof cfg.firstMs === 'number' && cfg.firstMs >= FIRST_MS ? cfg.firstMs : FIRST_MS;
    var gap = typeof cfg.gapMs === 'number' && cfg.gapMs >= GAP_MS ? cfg.gapMs : GAP_MS;
    function load() {
      if (loaded || !on || !win.document) return; loaded = true;
      win.adsbygoogle = win.adsbygoogle || [];
      win.adBreak = win.adConfig = function (o) { win.adsbygoogle.push(o); };
      try {
        var s = win.document.createElement('script');
        s.async = true; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.client);
        s.setAttribute('crossorigin', 'anonymous'); s.setAttribute('data-ad-frequency-hint', Math.round(gap / 1000) + 's');
        if (cfg.test) s.setAttribute('data-adbreak-test', 'on');
        win.document.head.appendChild(s);
        win.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
      } catch (e) { on = false; }
    }
    var api = {
      get enabled() { return on; },
      // the game says when a run is being played; no break can start then
      setPlaying: function (v) { playing = !!v; },
      onPause: function (f) { if (typeof f === 'function') pauseFns.push(f); },
      onResume: function (f) { if (typeof f === 'function') resumeFns.push(f); },
      // true when a break was asked for (the ad network may still choose to show nothing)
      breakAt: function (kind, name) {
        var now = clock(), why = !on ? 'off' : playing ? 'playing' : showing ? 'showing' : now - t0 < first ? 'early' : now - last < gap ? 'gap' :
          ['death', 'next', 'result'].indexOf(kind) < 0 ? 'kind' : '';
        log.push({ kind: kind, at: now - t0, shown: !why, why: why }); if (log.length > 20) log.shift();
        if (why) return false;
        load(); last = now; showing = true;
        try {
          win.adBreak({ type: 'next', name: String(name || kind).slice(0, 40),
            beforeAd: function () { if (root.GameMusic) root.GameMusic.hold(true); pauseFns.forEach(function (f) { try { f(); } catch (e) { } }); },
            afterAd: function () { if (root.GameMusic) root.GameMusic.hold(false); resumeFns.forEach(function (f) { try { f(); } catch (e) { } }); },
            adBreakDone: function () { showing = false; } });
        } catch (e) { showing = false; return false; }
        return true;
      },
      // a display unit inside el (result screens only); el stays hidden when ads are off
      slot: function (el) {
        if (!el) return false;
        if (!on || !cfg.slot || playing) { if (el.classList) el.classList.add('hidden'); return false; }
        if (el.dataset && el.dataset.filled) return true;
        load();
        try {
          el.innerHTML = '<ins class="adsbygoogle" style="display:block" data-ad-client="' + String(cfg.client).replace(/[^\w-]/g, '') + '" data-ad-slot="' + String(cfg.slot).replace(/\D/g, '') + '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
          (win.adsbygoogle = win.adsbygoogle || []).push({});
          if (el.dataset) el.dataset.filled = '1'; if (el.classList) el.classList.remove('hidden');
        } catch (e) { return false; }
        return true;
      },
      _log: log
    };
    return api;
  }
  var GA = make(root);
  GA.make = make; GA.FIRST_MS = FIRST_MS; GA.GAP_MS = GAP_MS;
  if (typeof module !== 'undefined' && module.exports) module.exports = GA;
  root.GameAds = GA;
})(typeof window !== 'undefined' ? window : this);
