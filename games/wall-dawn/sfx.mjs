/* Short sounds made on the spot with Web Audio. Without it, or when sound is off, every call does nothing. */
let ac = null, out = null, on = true;
const last = {};
export function setSound(v) { on = !!v; }
export function wake() {
  if (!on) return;
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!ac) { ac = new Context(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  } catch { ac = null; }
}
function tone(freq, to, dur, type, vol, delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, vol, freq, delay = 0) {
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(out); src.start(ac.currentTime + delay);
}
const SOUNDS = {
  build: () => { tone(190, 90, .12, 'triangle', .35); hiss(.08, .18, 1800); },
  upgrade: () => { [523, 659, 784].forEach((f, i) => tone(f, f, .16, 'triangle', .22, i * .07)); hiss(.1, .12, 3000); },
  evolve: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, .28, 'triangle', .22, i * .08)); },
  deny: () => tone(150, 110, .16, 'square', .1),
  arrow: () => tone(900, 420, .05, 'triangle', .06),
  cannon: () => { tone(110, 40, .28, 'sine', .42); hiss(.22, .25, 900); },
  frost: () => tone(1500, 2100, .18, 'sine', .05),
  zap: () => { tone(1800, 240, .09, 'sawtooth', .07); hiss(.05, .1, 5000); },
  bell: () => { [392, 587, 784].forEach((f, i) => tone(f, f * .995, 1.4, 'sine', .22 - i * .05)); tone(196, 192, 1.8, 'triangle', .2); },
  hit: () => hiss(.06, .13, 700),
  break: () => { hiss(.4, .4, 1200); tone(120, 40, .35, 'sawtooth', .16); },
  die: () => tone(520, 900, .09, 'sine', .1),
  night: () => { tone(220, 196, .9, 'sawtooth', .09); tone(110, 98, 1.1, 'triangle', .25); },
  boss: () => { [98, 92, 87].forEach((f, i) => tone(f, f * .8, .5, 'sawtooth', .18, i * .32)); },
  dawn: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, f, .6, 'sine', .2, i * .14)); },
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .34, 'triangle', .22, i * .15)); },
  lose: () => { [330, 262, 196].forEach((f, i) => tone(f, f * .96, .5, 'triangle', .22, i * .22)); }
};
const GAP = { zap: 140, arrow: 90, hit: 110, die: 70, frost: 400, cannon: 160, break: 200 };
export function play(name) {
  if (!on || !ac || ac.state !== 'running' || !SOUNDS[name]) return;
  const now = performance.now();
  if (now - (last[name] || 0) < (GAP[name] || 40)) return;
  last[name] = now;
  try { SOUNDS[name](); } catch { /* a sound is never worth an error */ }
}
