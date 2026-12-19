/* 통통 원정대 — soft sounds. Synthesized with WebAudio, no files, quiet by design. Starts only after a tap.
 * Hits climb a pentatonic scale while a volley goes on, so a good shot sounds like a little tune, never a crash. */
(function (root) {
  'use strict';
  var ctx = null, master = null, on = true, last = 0;
  var SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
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
  function note(step, dur, vol, delay, type, base) {
    var c = ensure(); if (!c) return;
    var f = (base || 330) * Math.pow(2, SCALE[Math.max(0, Math.min(SCALE.length - 1, step))] / 12);
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  // a pitch that keeps climbing for as long as a volley keeps hitting: never wraps back to the bottom, just climbs more slowly
  function penta(i) { return Math.floor(i / 5) * 12 + [0, 2, 4, 7, 9][i % 5]; }
  function rise(n, top) { return Math.floor(top * (1 - 1 / (1 + Math.max(0, n) / 20))); }
  function tone(semis, dur, vol, delay, type, base) {
    var c = ensure(); if (!c) return;
    var f = (base || 330) * Math.pow(2, semis / 12), t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function thud(dur, vol, freq) {
    var c = ensure(); if (!c) return;
    var n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = freq || 900; g.gain.value = vol || 0.2;
    s.buffer = buf; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function gate(ms) { var t = Date.now(); if (t - last < ms) return false; last = t; return true; }
  root.BBA = {
    set: function (v) { on = !!v; },
    hold: function (h) { try { if (ctx) { if (h) ctx.suspend(); else ctx.resume(); } } catch (e) {} },
    unlock: function () { ensure(); },
    shoot: function () { note(0, 0.12, 0.1, 0, 'triangle', 220); },
    returned: function () { note(0, 0.12, 0.045, 0, 'sine', 220); note(7, 0.16, 0.035, 0.035, 'sine', 220); },
    hit: function (combo) { if (!gate(28)) return; tone(penta(rise(combo, 17)), 0.16, 0.12, 0, 'triangle'); },
    kill: function (combo) { tone(penta(rise(combo, 15) + 2), 0.25, 0.14); thud(0.08, 0.12, 1600); },
    // 50, 100, 200 ... hits in one volley: a bright chord, a little higher each time
    chord: function (k) { var r = Math.min(14, 2 * k); [0, 4, 7, 12].forEach(function (s, i) { tone(r + s, 0.5, 0.09, i * 0.03, 'triangle', 440); }); },
    trick: function () { [0, 7, 12, 16].forEach(function (s, i) { tone(s, 0.25, 0.09, i * 0.05, 'triangle', 523); }); },
    shield: function () { if (!gate(40)) return; note(7, 0.1, 0.07, 0, 'square', 440); },
    slot: function (m) { if (m < 2 || !gate(70)) return; note(m === 3 ? 12 : 9, 0.14, m === 3 ? 0.09 : 0.06, 0, 'triangle', 523); },
    gift: function () { [0, 4, 7, 12, 16].forEach(function (s, i) { note(s, 0.3, 0.09, i * 0.05, 'triangle', 523); }); },
    coin: function () { note(9, 0.12, 0.1); note(12, 0.18, 0.09, 0.06); },
    orb: function () { note(4, 0.2, 0.12); note(7, 0.25, 0.1, 0.05); note(11, 0.3, 0.08, 0.1); },
    boom: function () { thud(0.35, 0.22, 500); },
    zap: function () { note(10, 0.15, 0.08, 0, 'sawtooth', 220); note(12, 0.12, 0.06, 0.04, 'sawtooth', 220); },
    freeze: function () { if (!gate(40)) return; note(11, 0.3, 0.06, 0, 'sine', 660); },
    hurt: function () { note(2, 0.35, 0.12, 0, 'triangle', 165); note(0, 0.45, 0.1, 0.1, 'triangle', 165); },
    step: function () { thud(0.12, 0.08, 300); },
    pick: function () { note(4, 0.3, 0.12); note(7, 0.4, 0.1, 0.08); },
    boss: function () { [0, 2, 4, 7, 9, 12].forEach(function (s, i) { note(s, 0.7, 0.1, i * 0.08); }); thud(0.5, 0.2, 400); },
    clear: function () { [0, 4, 7, 12].forEach(function (s, i) { note(s, 0.8, 0.1, i * 0.12); }); },
    star: function () { [7, 9, 12].forEach(function (s, i) { note(s, 0.3, 0.1, i * 0.05, 'triangle', 440); }); },
    crunch: function (n) { if (!gate(22)) return; thud(0.06, 0.1, 1800 + Math.min(10, n) * 120); tone(penta(rise(n, 14) + 3), 0.1, 0.07, 0, 'square', 330); },
    end: function () { [7, 4, 2, 0].forEach(function (s, i) { note(s, 0.9, 0.08, i * 0.16); }); }
  };
})(typeof window !== 'undefined' ? window : this);
