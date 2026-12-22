(function (g) {
  'use strict';
  const NOTES = [261.63, 293.66, 329.63, 392, 440, 392, 329.63, 293.66];
  const BEAT = 60000 / 80 / 2;
  let ctx = null, enabled = false, playing = false, forcedMute = false;
  let music = true, sfx = true, timer = null, note = 0, salePitch = 0;
  const voices = new Set();
  const hidden = () => !!(g.document && g.document.hidden);
  const audible = () => enabled && playing && !forcedMute && !hidden();
  function clearVoices() {
    for (const v of [...voices]) {
      try { v.osc.stop(); } catch (_) {}
      try { v.osc.disconnect(); v.gain.disconnect(); } catch (_) {}
      voices.delete(v);
    }
  }
  function silence() {
    if (timer !== null) { g.clearTimeout(timer); timer = null; }
    clearVoices();
    if (ctx && typeof ctx.suspend === 'function') {
      try { Promise.resolve(ctx.suspend()).catch(() => {}); } catch (_) {}
    }
  }
  function context(create) {
    if (ctx || !create) return ctx;
    // Only explicit enable/resume calls may unlock Web Audio, never the scheduler.
    if (g.navigator && g.navigator.userActivation && !g.navigator.userActivation.hasBeenActive) return null;
    const Audio = g.AudioContext || g.webkitAudioContext;
    if (!Audio) return null;
    try { ctx = new Audio(); } catch (_) { ctx = null; }
    return ctx;
  }
  function pluck(frequency, duration, volume, type) {
    if (!ctx || ctx.state !== 'running' || !audible() || voices.size >= 16) return;
    let osc, gain, voice;
    try {
      osc = ctx.createOscillator(); gain = ctx.createGain();
      osc.type = type || 'sine'; osc.frequency.value = frequency;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      voice = { osc, gain }; voices.add(voice);
      osc.onended = () => {
        voices.delete(voice);
        try { osc.disconnect(); gain.disconnect(); } catch (_) {}
      };
      osc.start(now); osc.stop(now + duration + .01);
    } catch (_) {
      if (voice) voices.delete(voice);
      if (osc) try { osc.disconnect(); } catch (_) {}
      if (gain) try { gain.disconnect(); } catch (_) {}
    }
  }
  // The shared soft score (../music.js) plays when the page has it; it keeps humming quietly between nights.
  function score() {
    const m = g.GameMusic; if (!m) return;
    if (enabled) m.start('stall');
    m.mood(playing ? 'play' : 'menu'); m.sound(enabled && music && !forcedMute);
  }
  function pulse() {
    timer = null;
    if (g.GameMusic) return;
    if (!audible() || !music || !ctx || ctx.state !== 'running') return;
    // One short original pentatonic note, no long lookahead queue to survive a pause.
    pluck(NOTES[note++ % NOTES.length] / 2, .23, .012, 'triangle');
    timer = g.setTimeout(pulse, BEAT);
  }
  function wake(create) {
    if (!audible()) { silence(); return; }
    const a = context(create);
    if (!a) return;
    try {
      Promise.resolve(a.resume()).then(() => {
        if (!audible()) { silence(); return; }
        if (music && timer === null && a.state === 'running') pulse();
      }).catch(() => {});
    } catch (_) {}
  }
  const api = {
    enable(value) {
      enabled = !!value;
      if (enabled) { playing = true; wake(true); } else silence();
      score();
    },
    stop() { playing = false; silence(); score(); },
    resume() { playing = true; wake(true); score(); },
    settings(value) {
      if (!value || typeof value !== 'object') return;
      if (typeof value.music === 'boolean') music = value.music;
      if (typeof value.sfx === 'boolean') sfx = value.sfx;
      // Settings must not create a context or override paused state.
      silence(); if (ctx) wake(false);
      score();
    },
    mute(value) { forcedMute = !!value; if (forcedMute) silence(); else if (ctx) wake(false); score(); },
    event(kind, opts) {
      if (!sfx || !audible() || !ctx) return;
      const p = opts && Number.isFinite(opts.pitch) ? Math.max(0, Math.min(7, Math.floor(opts.pitch))) : null;
      switch (kind) {
        case 'step': pluck(110, .055, .006, 'triangle'); break;
        case 'sale': {
          const semitone = p === null ? salePitch++ % 8 : p;
          pluck(659.25 * Math.pow(2, semitone / 12), .14, .03); break;
        }
        case 'pickup': pluck(440, .09, .018); pluck(554.37, .12, .012); break;
        case 'serve': pluck(880, .08, .014); break;
        case 'upgrade': pluck(523.25, .20, .025); pluck(783.99, .24, .018); break;
        case 'star': pluck(659.25, .28, .025); pluck(987.77, .34, .018); break;
        case 'lost': pluck(196, .15, .012); break;
        case 'chapter': pluck(523.25, .4, .022); pluck(659.25, .38, .015); pluck(783.99, .42, .015); break;
      }
    },
    tone() { api.event('sale'); }
  };
  if (g.document && typeof g.document.addEventListener === 'function') {
    g.document.addEventListener('visibilitychange', () => { if (hidden()) api.stop(); });
  }
  if (typeof g.addEventListener === 'function') {
    g.addEventListener('blur', api.stop);
    g.addEventListener('pagehide', api.stop);
  }
  g.NSTAudio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
