// Small synth sounds. The pitch climbs with the combo on a five-note scale, so a good run plays its own tune.
let ac = null, out = null, on = true; const NOTES = [0, 2, 4, 7, 9];
function ready() { if (!on) return false; try { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); out = ac.createGain(); out.gain.value = .3; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination); } if (ac.state !== 'running') ac.resume(); return true; } catch { return false; } }
function tone(f0, f1, d, type, v, at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .03); }
function air(d, f0, f1, v) { const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(f0, ac.currentTime); f.frequency.exponentialRampToValueAtTime(f1, ac.currentTime + d); g.gain.value = v; s.connect(f); f.connect(g); g.connect(out); s.start(); }
const note = n => 392 * Math.pow(2, (NOTES[n % 5] + 12 * Math.floor(n / 5)) / 12);
const S = {
  launch() { air(.7, 300, 2400, .8); tone(220, 660, .35, 'triangle', .25); },
  ring(n, fine) { const f = note(Math.min(12, n)); tone(f, f, .22, 'triangle', .3); tone(f * 2, f * 2, .3, 'sine', .1, .03); if (fine) tone(f * 3, f * 3, .35, 'sine', .1, .06); },
  letter(n) { const f = note(Math.min(12, n)); tone(f, f, .12, 'square', .07); tone(f * 1.5, f * 1.5, .16, 'triangle', .2, .06); },
  star() { air(.9, 500, 5200, .7); [0, 2, 4, 6, 8].forEach((k, i) => tone(note(k), note(k), .3, 'triangle', .22, i * .05)); },
  miss() { tone(230, 170, .16, 'sine', .14); }, whiff() { air(.12, 900, 500, .16); }, bounce() { tone(160, 560, .3, 'sine', .35); },
  stop() { [0, 2, 4, 5].forEach((k, i) => tone(note(k), note(k), .38, 'triangle', .24, i * .09)); }, pick() { [4, 7, 9].forEach((k, i) => tone(note(k), note(k), .3, 'sine', .22, i * .06)); },
  land() { air(.4, 700, 180, .5); tone(196, 131, .35, 'sine', .25); }, buy() { tone(note(3), note(3), .1, 'square', .06); tone(note(6), note(6), .22, 'triangle', .24, .06); }, no() { tone(180, 160, .12, 'sine', .15); },
  record() { [0, 2, 4, 5, 7, 9].forEach((k, i) => tone(note(k), note(k), .5, 'triangle', .22, i * .08)); }, tick() { tone(980, 980, .03, 'sine', .05); }
};
export const play = (k, ...a) => { if (ready()) try { S[k](...a); } catch { /* a sound never stops the game */ } };
export const setSound = b => { on = b; if (!b && ac) ac.suspend(); };
