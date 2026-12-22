/* 내가 모닥불 — soft sounds. Synthesized with WebAudio, no files, quiet by design, rate-limited so swarms stay calm. */
(function (root) {
  'use strict';
  var ctx = null, master = null, on = true, last = {};
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  function ensure() {
    if (!on) return null;
    try {
      if (!ctx) {
        var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { return null; }
    return ctx;
  }
  function gate(k, ms) { var n = Date.now(); if (last[k] && n - last[k] < ms) return false; last[k] = n; return true; }
  function note(step, dur, vol, delay, type, base) {
    var c = ensure(); if (!c) return;
    var f = (base || 330) * Math.pow(2, SCALE[Math.max(0, Math.min(SCALE.length - 1, step))] / 12);
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function hush(dur, vol, freq, delay) {
    var c = ensure(); if (!c) return;
    var n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = freq || 900; g.gain.value = vol || 0.2;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start(c.currentTime + (delay || 0));
  }
  root.EKA = {
    set: function (v) { on = !!v; if (!on && ctx && ctx.state === 'running') ctx.suspend(); },
    unlock: function () { ensure(); },
    pause: function () { if (ctx && ctx.state === 'running') ctx.suspend(); },
    hit: function (crit) { if (gate('hit', 70)) note(crit ? 6 : 3, 0.07, crit ? 0.09 : 0.05, 0, 'triangle', 660); },
    // a kill soon after another climbs one step each time, so a sweep of the field rises like a scale
    kill: function (n) { if (gate('kill', 60)) { hush(0.09, 0.08, 1600); if (n > 1) note(Math.min(9, n - 2), 0.1, 0.045, 0, 'triangle', 520); } },
    perfect: function () { [7, 9].forEach(function (s, i) { note(s, 0.35, 0.09, i * 0.06, 'sine', 660); }); },
    // a chest grade climbing a step; the last step rings a little longer
    grade: function (i, top) { note(Math.min(9, 1 + i * 2), top ? 0.4 : 0.14, top ? 0.09 : 0.06, 0, top ? 'triangle' : 'sine', 520); },
    record: function () { [4, 7, 9].forEach(function (s, i) { note(s, 0.4, 0.08, i * 0.08, 'triangle', 440); }); },
    coin: function () { if (gate('coin', 90)) note(7, 0.12, 0.05, 0, 'sine', 880); },
    lvl: function () { note(4, 0.25, 0.1); note(7, 0.3, 0.09, 0.07); },
    pick: function () { note(5, 0.2, 0.1); note(9, 0.35, 0.08, 0.08); },
    syn: function () { [2, 5, 7, 9].forEach(function (s, i) { note(s, 0.6, 0.09, i * 0.07); }); },
    wave: function (boss) { if (boss) { note(0, 0.9, 0.12, 0, 'triangle', 165); note(2, 0.9, 0.1, 0.25, 'triangle', 165); } else note(4, 0.35, 0.08, 0, 'triangle'); },
    clear: function () { note(5, 0.3, 0.08); note(7, 0.4, 0.07, 0.1); },
    hurt: function () { if (gate('hurt', 250)) hush(0.15, 0.12, 400); },
    flare: function () { hush(0.4, 0.16, 700); },
    nova: function () { if (gate('nova', 200)) hush(0.22, 0.07, 1100); },
    revive: function () { [0, 4, 7, 12].forEach(function (s, i) { note(Math.min(9, s / 2 | 0), 0.7, 0.1, i * 0.1); }); },
    win: function () { [0, 2, 4, 7, 9].forEach(function (s, i) { note(s, 1.0, 0.1, i * 0.13); }); },
    // a chest: one rising note per reward as it is revealed, higher each time; 5 rewards end on a little fanfare
    chest: function (i, n) { note(Math.min(9, 2 + i * 2), 0.32, 0.1, 0, 'triangle', 440); if (i === n - 1 && n >= 3) [4, 7, 9].forEach(function (s, k) { note(s, 0.6, 0.08, 0.12 + k * 0.09, 'sine', 660); }); },
    // the moves of evolved weapons, each with a voice of its own
    move: function (id) {
      if (!gate('move' + id, 300)) return;
      if (id === 'bolt') { [9, 7, 9].forEach(function (s, i) { note(s, 0.35, 0.07, i * 0.04, 'triangle', 660); }); hush(0.25, 0.06, 3000); }
      else if (id === 'orbit') [4, 5, 7, 9].forEach(function (s, i) { note(s, 0.14, 0.05, i * 0.035, 'triangle', 520); });
      else if (id === 'nova') { hush(0.45, 0.13, 600); note(0, 0.5, 0.1, 0, 'triangle', 165); }
      else if (id === 'chain') { hush(0.12, 0.12, 4200); hush(0.4, 0.09, 380); note(9, 0.09, 0.05, 0, 'sawtooth', 330); }
      else if (id === 'frost') [9, 7, 5, 9].forEach(function (s, i) { note(s, 0.5, 0.045, i * 0.05, 'sine', 880); });
      else if (id === 'mortar') { for (var i = 0; i < 4; i++) hush(0.3, 0.1, 420 + i * 60, i * 0.13); note(0, 0.7, 0.09, 0.45, 'triangle', 110); }
      else if (id === 'thorn') { hush(0.3, 0.07, 1500); note(2, 0.25, 0.06, 0.05, 'triangle', 262); note(5, 0.3, 0.05, 0.12, 'triangle', 262); }
    },
    evolve: function () { hush(0.5, 0.14, 1400); [0, 4, 7, 9].forEach(function (s, i) { note(s, 0.9, 0.11, 0.1 + i * 0.1, 'triangle', 330); }); },
    lose: function () { [4, 2, 0].forEach(function (s, i) { note(s, 0.9, 0.08, i * 0.18, 'triangle'); }); }
  };
})(typeof window !== 'undefined' ? window : this);
