(function (root) {
  'use strict';
  // This adapter never loads a SDK, changes saves, or grants currency.
  var hooks = {}, attached = null, muteSource = null, desiredPlaying = false;
  var pending = null, seen = new Map(), claimed = new Set();
  var rewardNames = ['night_double', 'relight', 'daily_crate'];
  var breakNames = ['between_nights', 'tour_end'];
  function safe(fn) { try { return typeof fn === 'function' ? fn.apply(null, Array.prototype.slice.call(arguments, 1)) : undefined; } catch (_) { return undefined; } }
  function ga() {
    var a = root.GameAds;
    if (!a || typeof a.enabled !== 'function') return null;
    if (attached !== a) {
      attached = a;
      if (typeof a.hooks === 'function') a.hooks({pause: started, resume: ended});
    }
    if (root.CG && muteSource !== root.CG && typeof root.CG.onMute === 'function') {
      muteSource = root.CG;
      root.CG.onMute(function (value) { safe(hooks.mute, !!value); });
    }
    return a;
  }
  function enabled(a) {
    try { return !!a && a.enabled() === true && !(a.adblocked && a.adblocked()) && !(root.CG && root.CG.usable && !root.CG.usable()); } catch (_) { return false; }
  }
  function caps() {
    var a = ga(), on = root.NST_ADS_ENABLED === true && enabled(a), busy = !!pending;
    try { busy = busy || !!(a && a.busy && a.busy()); } catch (_) { busy = true; }
    return {enabled: on, rewarded: on && typeof a.rewarded === 'function', interstitial: on && typeof a.breakAt === 'function', busy: busy};
  }
  function valid(ctx) {
    return !!ctx && Number.isFinite(ctx.night) && ctx.night >= 4 && Number.isFinite(ctx.playSec) && ctx.playSec >= 180 && typeof ctx.tourId === 'string' && ctx.tourId.length > 0 && ctx.tourId.length <= 120 && typeof ctx.breakId === 'string' && ctx.breakId.length > 0 && ctx.breakId.length <= 120;
  }
  function key(ctx) { return JSON.stringify([ctx.tourId, ctx.breakId]); }
  function remember(ctx) {
    var k = key(ctx), value = seen.get(k);
    if (!value) { value = {offered: new Set(), attempted: new Set(), transition: false}; seen.set(k, value); }
    while (seen.size > 128) seen.delete(seen.keys().next().value);
    return value;
  }
  function claim(name, ctx) {
    return JSON.stringify(name === 'relight' ? [name, ctx.tourId] : name === 'daily_crate' ? [name, ctx.day || ctx.tourId] : [name, ctx.tourId, ctx.night]);
  }
  function eligible(name, ctx) {
    if (!valid(ctx) || desiredPlaying || pending || rewardNames.indexOf(name) < 0) return false;
    var c = caps();
    if (!c.rewarded || c.busy || claimed.has(claim(name, ctx))) return false;
    if (name === 'night_double' && (ctx.mode === 'daily' || (Number.isFinite(ctx.lastDoubleNight) && ctx.lastDoubleNight > 0 && ctx.night - ctx.lastDoubleNight < 3))) return false;
    if (name === 'relight' && (ctx.mode === 'daily' || ctx.relightUsed === true)) return false;
    if (name === 'daily_crate' && (ctx.crateFree === false || ctx.crateAd === true)) return false;
    var entry = remember(ctx);
    if (entry.attempted.has(name) || entry.transition) return false;
    try { return entry.offered.has(name) || (typeof ga().canOffer === 'function' && ga().canOffer(name) === true); } catch (_) { return false; }
  }
  function offer(name, ctx) {
    if (!eligible(name, ctx)) return false;
    var entry = remember(ctx);
    if (!entry.offered.has(name)) {
      entry.offered.add(name);
      safe(ga().offerShown, name);
    }
    return true;
  }
  function started() {
    if (!pending || pending.done) return;
    pending.started = true;
    if (pending.timer != null) { root.clearTimeout(pending.timer); pending.timer = null; }
    // cg-core emits mute itself, including the settings override.
    if (!muteSource) safe(hooks.mute, true);
  }
  function ended() { if (!muteSource) safe(hooks.mute, false); }
  function request(type, name, ctx, cb) {
    var a = ga(), p = {done: false, started: false, timer: null, wasPlaying: false};
    pending = p;
    p.wasPlaying = safe(hooks.pause) === true;
    safe(a.setPlaying, false);
    function finish(ok, error) {
      if (p.done) return;
      p.done = true;
      if (p.timer != null) root.clearTimeout(p.timer);
      p.timer = null;
      if (pending === p) pending = null;
      if (ok === true && type === 'rewarded') {
        claimed.add(claim(name, ctx));
        while (claimed.size > 512) claimed.delete(claimed.values().next().value);
      }
      // Do not infer that finishing an advertisement means the night should run.
      safe(hooks.resume, p.wasPlaying);
      var m = root.CG && typeof root.CG.muted === 'function' ? safe(root.CG.muted) : false;
      safe(hooks.mute, !!m);
      safe(a.setPlaying, desiredPlaying);
      safe(cb, ok === true, error || null);
    }
    p.timer = root.setTimeout(function () { if (!p.started) finish(false, {code: 'timeout'}); }, 12000);
    try {
      if (type === 'rewarded') a.rewarded(name, finish);
      else if (a.breakAt('night-stall', name, finish) === false) finish(false, {code: 'unavailable'});
    } catch (_) { finish(false, {code: 'error'}); }
    return true;
  }
  var api = {
    bind: function (next) { hooks = next || {}; ga(); if (root.CG && root.CG.muted) safe(hooks.mute, !!safe(root.CG.muted)); return api; },
    playing: function (value) { desiredPlaying = !!value; var a = ga(); if (a) safe(a.setPlaying, desiredPlaying && !pending); },
    happy: function () { var a = ga(); if (enabled(a) && !pending) safe(a.happy); },
    capabilities: caps,
    offer: offer,
    rewarded: function (name, ctx, cb) {
      if (!offer(name, ctx)) { safe(cb, false, {code: 'unavailable'}); return false; }
      remember(ctx).attempted.add(name);
      return request('rewarded', name, ctx, cb);
    },
    transition: function (name, ctx, cb) {
      var c = caps();
      if (!valid(ctx) || desiredPlaying || c.busy || !c.interstitial || breakNames.indexOf(name) < 0) { safe(cb, false, {code: 'unavailable'}); return false; }
      var entry = remember(ctx);
      if (entry.transition || entry.offered.size || !!ctx.offeredReward || (name === 'tour_end' && ctx.relightUsed === true)) { safe(cb, false, {code: 'suppressed'}); return false; }
      entry.transition = true;
      return request('midgame', name, ctx, cb);
    }
  };
  root.NSTAds = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
