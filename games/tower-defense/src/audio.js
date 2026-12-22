/* 등불 정원 — tiny WebAudio synth. On by default (Settings and the speaker button turn it off); the synth is created by the first sound after a tap, as browsers require. */
(function (root) {
  'use strict';
  var ac = null, master = null, on = false, last = {}, noiseBuf = null;
  function init() {
    if (ac) return true;
    try { return make(); } catch (e) { ac = null; return false; }   // no sound card, or a browser that refuses: play on in silence
  }
  function make() {
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.32; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, freq, vol, delay) {
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(); s.buffer = noiseBuf;
    var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 800;
    var g = ac.createGain(); g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }
  var SFX = {
    fire_spark: function () { tone(900, 500, 0.06, 'triangle', 0.06); },
    fire_mortar: function () { tone(160, 70, 0.15, 'sine', 0.25); noise(0.08, 600, 0.08); },
    fire_needle: function () { tone(1800, 900, 0.08, 'sine', 0.08); },
    fire_hive: function () { tone(420, 380, 0.05, 'sawtooth', 0.02); },
    fire_frost: function () { tone(1400, 2200, 0.15, 'sine', 0.04); },
    boom: function () { noise(0.25, 500, 0.25); tone(90, 40, 0.25, 'sine', 0.3); },
    // kills close together climb in pitch (n = kills in a row), capped so it never gets shrill
    kill: function (n) { var f = 520 * Math.pow(1.06, Math.min(12, n || 0)); tone(f, f * 0.5, 0.09, 'square', 0.05); if (n >= 5 && n % 5 === 0) tone(f * 2, f * 2.2, 0.12, 'triangle', 0.06, 0.03); },
    combo: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, f * 1.01, 0.16, 'triangle', 0.12, i * 0.07); }); tone(2349, 2637, 0.3, 'sine', 0.05, 0.28); },
    crit: function () { tone(1600, 700, 0.07, 'square', 0.05); noise(0.05, 3000, 0.05); },
    bossdie: function () { noise(0.8, 300, 0.4); tone(200, 40, 0.8, 'sawtooth', 0.15); },
    leak: function () { tone(220, 110, 0.3, 'sawtooth', 0.15); tone(160, 80, 0.35, 'square', 0.08, 0.05); },
    build: function () { tone(500, 800, 0.08, 'triangle', 0.15); tone(800, 1100, 0.1, 'triangle', 0.12, 0.06); },
    upgrade: function () { [660, 880, 1320].forEach(function (f, i) { tone(f, f * 1.01, 0.12, 'triangle', 0.14, i * 0.06); }); },
    coin: function () { tone(1200, 1600, 0.08, 'square', 0.06); tone(1600, 2000, 0.1, 'square', 0.05, 0.05); },
    wave: function () { tone(330, 330, 0.25, 'triangle', 0.15); tone(440, 440, 0.35, 'triangle', 0.15, 0.18); },
    boss: function () { tone(110, 100, 0.8, 'sawtooth', 0.15); tone(116, 106, 0.8, 'sawtooth', 0.12); },
    clear: function () { [523, 659, 784].forEach(function (f, i) { tone(f, f, 0.18, 'triangle', 0.12, i * 0.08); }); },
    win: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { tone(f, f, 0.22, 'triangle', 0.14, i * 0.11); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, f * 0.98, 0.3, 'triangle', 0.14, i * 0.18); }); },
    tap: function () { tone(700, 700, 0.03, 'sine', 0.05); },
    // a summon pops like an egg; better stars ring higher and longer
    summon: function (g) { var up = 1; if (g && typeof g === 'object') { up = Math.pow(2, (g.step || 0) / 12); g = g.g; } g = Math.min(6, g || 1); noise(0.05, 2500, 0.06); [0, 1, 2].slice(0, Math.min(3, g)).forEach(function (k) { var f = 600 * up * Math.pow(1.25, k + g - 1); tone(f, f * 1.02, 0.1 + g * 0.02, 'triangle', 0.1, 0.04 + k * 0.06); }); },
    // praise: a bright little two-note chime
    praise: function () { tone(880, 880, 0.09, 'triangle', 0.09, 0); tone(1320, 1330, 0.14, 'triangle', 0.08, 0.07); },
    merge: function (g) { var f = 440 * Math.pow(2, Math.min(24, (g || 2) * 2) / 12); tone(f * 0.5, f, 0.12, 'sine', 0.14); tone(f, f * 1.5, 0.16, 'triangle', 0.1, 0.08); },
    // every upgrade climbs one step of a pentatonic scale; the scale climbs forever by wrapping each two octaves
    kup: function (lvl) {
      var SC = [0, 2, 4, 7, 9], n = Math.max(0, (lvl || 1) - 1) % 10, f = 392 * Math.pow(2, (Math.floor(n / 5) * 12 + SC[n % 5]) / 12);
      tone(f, f * 1.01, 0.12, 'triangle', 0.13); tone(f * 2, f * 2.02, 0.1, 'sine', 0.05, 0.04);
      if (lvl % 5 === 0) [1.25, 1.5, 2].forEach(function (m, i) { tone(f * m, f * m, 0.18, 'triangle', 0.1, 0.1 + i * 0.07); });
    },
    // a legend arrives: a rising fanfare, one step higher for every tier
    legend: function (tier) {
      var up = Math.pow(1.122, (tier || 1) - 1);
      noise(1.2, 1800, 0.12); tone(110 * up, 55 * up, 1.2, 'sawtooth', 0.08);
      [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f * up, f * up * 1.01, 0.5, 'triangle', 0.1, 0.25 + i * 0.09); });
      tone(2093 * up, 2093 * up, 0.9, 'sine', 0.07, 0.85);
    },
    // a wonder is born: a breath, a low swell and a bright run that ends on its own chord
    unique: function (type) {
      var root0 = { starfall: 587, beequeen: 523, icejail: 698, goblin: 466, rainbow: 659, thorn: 494, honey: 554, bigsun: 622, whirl: 440, reaper: 415, fox: 740, bell: 784 }[type] || 523;
      noise(0.7, 1400, 0.1); tone(root0 / 4, root0 / 8, 0.9, 'sine', 0.22);
      [1, 1.25, 1.5, 2, 2.5, 3].forEach(function (m, i) { tone(root0 * m, root0 * m * 1.005, 0.4, 'triangle', 0.1, 0.18 + i * 0.075); });
      [2, 2.5, 3, 4].forEach(function (m) { tone(root0 * m, root0 * m, 1.1, 'sine', 0.045, 0.68); });
    },
    w_icejail: function () { [2093, 2637, 3136, 3520].forEach(function (f, i) { tone(f, f * 0.98, 0.35, 'sine', 0.05, i * 0.03); }); noise(0.4, 7000, 0.09); },
    w_shatter: function () { noise(0.16, 8000, 0.16); tone(2600, 1300, 0.12, 'triangle', 0.06); tone(3400, 1900, 0.1, 'square', 0.025, 0.03); },
    w_starfall: function () { [0, 0.13, 0.26, 0.39, 0.52].forEach(function (d, i) { tone(2400 - i * 180, 500, 0.4, 'sine', 0.05, d); }); },
    w_goblin: function () { tone(180, 420, 0.35, 'sawtooth', 0.09); tone(420, 760, 0.3, 'triangle', 0.09, 0.12); noise(0.5, 1800, 0.1); },
    w_whirl: function () { tone(240, 900, 0.5, 'sine', 0.13); tone(360, 1200, 0.45, 'sine', 0.06, 0.05); noise(0.6, 1200, 0.14); },
    w_bell: function () { [[523, 0.16], [1046, 0.09], [1567, 0.06], [2217, 0.035]].forEach(function (p) { tone(p[0], p[0] * 0.995, 1.5, 'sine', p[1]); }); },
    w_bow: function (n) { var f = 660 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, (n || 1) - 1)] / 12); tone(f, f * 1.01, 0.12, 'triangle', 0.07); },
    w_reap: function () { noise(0.12, 5000, 0.08); tone(900, 240, 0.16, 'triangle', 0.08); },
    w_soul: function () { [330, 440, 660].forEach(function (f, i) { tone(f, f * 1.02, 0.5, 'sine', 0.09, i * 0.09); }); },
    w_thorn: function () { tone(700, 180, 0.08, 'square', 0.05); noise(0.07, 2600, 0.12); },
    w_jackpot: function () { for (var i = 0; i < 9; i++) tone(1200 + (i % 4) * 260, 1800 + (i % 4) * 260, 0.09, 'square', 0.045, i * 0.055); [784, 988, 1319, 1568].forEach(function (f, i) { tone(f, f, 0.3, 'triangle', 0.1, 0.1 + i * 0.07); }); },
    w_gift: function () { [880, 1175, 1480, 1760].forEach(function (f, i) { tone(f, f * 1.01, 0.14, 'triangle', 0.09, i * 0.06); }); },
    sk_chain: function () { noise(0.35, 6000, 0.16); [0, 0.06, 0.12, 0.2].forEach(function (d) { tone(1400 + Math.random() * 900, 200, 0.12, 'square', 0.05, d); }); },
    sk_burst: function () { noise(0.6, 4000, 0.12); [784, 1175, 1568, 2349].forEach(function (f, i) { tone(f, f * 1.02, 0.6, 'triangle', 0.08, i * 0.03); }); },
    sk_time: function () { tone(880, 220, 1.2, 'sine', 0.12); [0, 0.3, 0.6, 0.9].forEach(function (d) { tone(1760, 1760, 0.05, 'square', 0.05, d); }); },
    sk_stomp: function () { tone(70, 30, 0.8, 'sine', 0.4); noise(0.7, 300, 0.4); tone(140, 60, 0.4, 'sawtooth', 0.1, 0.05); },
    great: function () { [1047, 1319, 1568, 2093].forEach(function (f, i) { tone(f, f * 1.01, 0.14, 'triangle', 0.09, 0.12 + i * 0.05); }); noise(0.2, 5000, 0.04, 0.1); }
  };
  var GAP = { w_shatter: 0.05, w_bow: 0.03, w_reap: 0.08, w_thorn: 0.08, w_starfall: 0.4, w_goblin: 0.4, w_whirl: 0.3, w_icejail: 0.3, w_bell: 0.5, w_soul: 0.3, w_gift: 0.3, sk_chain: 0.3, sk_burst: 0.3, sk_time: 0.3, sk_stomp: 0.3, kup: 0.04, summon: 0.04, crit: 0.08, fire_spark: 0.07, fire_hive: 0.12, fire_needle: 0.06, fire_mortar: 0.08, fire_frost: 0.2, kill: 0.04, boom: 0.06 };
  // a page may not make sound before the first tap or key; asking earlier only fills the console with warnings
  function awake() { var u = root.navigator && root.navigator.userActivation; return !!ac || !u || u.hasBeenActive; }
  var Audio = {
    get on() { return on; },
    set: function (v) {
      on = !!v;
      if (on && ac && ac.state === 'suspended') ac.resume();
      return on;
    },
    play: function (name, arg) {
      if (!on || !SFX[name] || !awake() || !init()) return;
      if (ac.state === 'suspended') { ac.resume(); return; }
      var now = ac.currentTime;
      if (GAP[name] && last[name] && now - last[name] < GAP[name]) return;
      last[name] = now;
      try { SFX[name](arg); } catch (e) { /* ignore */ }
    },
    suspend: function () { if (ac && ac.state === 'running') ac.suspend(); },
    resume: function () { if (ac && on && ac.state === 'suspended') ac.resume(); }
  };
  root.LGA = Audio;
})(typeof window !== 'undefined' ? window : this);
