/* 모닥불 원정대 — soft sounds. Synthesized with WebAudio, no files, quiet, and thinned so a busy fight never gets noisy.
 * Starts only after a tap (Safari rule). */
(function (root) {
  'use strict';
  var ctx = null, master = null, on = true, last = {};
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  function ensure() {
    if (!on) return null;
    try {
      if (!ctx) { var AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null; ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { return null; }
    return ctx;
  }
  function gate(k, gap) { var c = ensure(); if (!c) return null; var t = c.currentTime; if (last[k] && t - last[k] < gap) return null; last[k] = t; return c; }
  function note(c, step, dur, vol, delay, type) {
    var f = 330 * Math.pow(2, SCALE[Math.max(0, Math.min(SCALE.length - 1, step))] / 12);
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function thump(c, vol) {
    var n = Math.floor(c.sampleRate * 0.08), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = vol; s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  root.IAA = {
    set: function (v) { on = !!v; },
    // an ad break pauses every sound, then lets it go on
    pause: function () { try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) { } },
    resume: function () { try { if (ctx && on && ctx.state === 'suspended') ctx.resume(); } catch (e) { } },
    ember: function () { var c = gate('ember', 0.4); if (c) [5, 7, 9, 12].forEach(function (s, i) { note(c, Math.min(9, s - 3), 0.3, 0.08, i * 0.06, 'triangle'); }); },
    unlock: function () { ensure(); },
    hit: function (crit) { var c = gate('hit', 0.09); if (c) { thump(c, crit ? 0.5 : 0.28); if (crit) note(c, 7, 0.15, 0.08, 0, 'triangle'); } },
    coin: function () { var c = gate('coin', 0.12); if (c) { note(c, 7, 0.12, 0.08, 0, 'triangle'); note(c, 9, 0.18, 0.06, 0.05, 'triangle'); } },
    heal: function () { var c = gate('heal', 0.25); if (c) note(c, 5, 0.35, 0.06); },
    skill: function () { var c = gate('skill', 0.2); if (c) { note(c, 3, 0.25, 0.08, 0, 'triangle'); note(c, 5, 0.3, 0.07, 0.06, 'triangle'); } },
    chest: function () { var c = gate('chest', 0.5); if (c) [4, 6, 8].forEach(function (s, i) { note(c, s, 0.4, 0.09, i * 0.08); }); },
    boss: function () { var c = gate('boss', 1); if (c) { note(c, 0, 0.8, 0.1, 0, 'triangle'); note(c, 2, 0.8, 0.08, 0.2, 'triangle'); } },
    // every fused companion has a short tune of its own: once in full when it is born, then its first notes with each skill
    mix: function (tune, full) {
      var c = gate(full ? 'mixborn' : 'mix', full ? 1 : 0.7); if (!c || !tune) return;
      var gap = full ? 0.13 : 0.075, n = full ? tune.length : 4; if (!full) thump(c, 0.5);
      for (var i = 0; i < n; i++) { note(c, tune[i], full ? 0.7 : 0.4, 0.1, i * gap, 'triangle'); note(c, Math.max(0, tune[i] - 3), full ? 0.8 : 0.4, 0.045, i * gap + 0.02); }
      if (full) [0, 4, 7].forEach(function (s) { note(c, s, 1.8, 0.05, tune.length * gap); });
    },
    rise: function () { var c = gate('rise', 1); if (c) for (var i = 0; i < 10; i++) note(c, i, 0.22, 0.035 + i * 0.005, i * 0.13, 'triangle'); },
    join: function () { var c = gate('join', 1); if (c) [3, 5, 7, 9].forEach(function (s, i) { note(c, s, 0.6, 0.09, i * 0.1); }); },
    cheer: function () { var c = gate('cheer', 0.8); if (c) [2, 4, 7, 9].forEach(function (s, i) { note(c, s, 0.35, 0.08, i * 0.07, 'triangle'); }); },
    soft: function () { var c = gate('soft', 0.6); if (c) { note(c, 4, 0.5, 0.06); note(c, 2, 0.6, 0.05, 0.15); } }
  };
})(this);
