// a page clock that can run ahead in one go: __ff(ms) runs frames and timers without anything being painted
(() => {
  const R = { raf: window.requestAnimationFrame.bind(window), now: performance.now.bind(performance), date: Date.now.bind(Date), st: window.setTimeout.bind(window) };
  let skew = 0, id = 1, base = window.__T0 ? window.__T0 - R.date() : 0; const now = () => R.now() + skew, rafs = new Map(), tm = new Map();
  performance.now = now; const D = Date; Date.now = () => D_now(); function D_now() { return Math.round(R.date() + base + skew); }
  window.Date = new Proxy(D, { construct(t, a) { return a.length ? new t(...a) : new t(D_now()); }, apply(t, s, a) { return new t(D_now()).toString(); }, get(t, k) { return k === 'now' ? D_now : Reflect.get(t, k); } });
  const run = f => { try { f(); } catch (e) { console.error('in ff: ' + (e && e.stack || e)); } };
  const frame = () => { const l = [...rafs.values()]; rafs.clear(); const t = now(); for (const f of l) run(() => f(t)); };
  const timers = () => { for (let g = 0; g < 200; g++) { let b = null; for (const x of tm.values()) if (x.at <= now() && (!b || x.at < b.at)) b = x; if (!b) return; if (b.every) b.at = now() + Math.max(4, b.every); else tm.delete(b.id); run(() => typeof b.f === 'function' ? b.f(...b.a) : 0); } };
  window.requestAnimationFrame = f => { rafs.set(id, f); return id++; }; window.cancelAnimationFrame = i => rafs.delete(i);
  window.setTimeout = (f, ms = 0, ...a) => { tm.set(id, { id, f, a, at: now() + (+ms || 0) }); return id++; }; window.setInterval = (f, ms = 0, ...a) => { tm.set(id, { id, f, a, at: now() + (+ms || 0), every: +ms || 4 }); return id++; };
  window.clearTimeout = window.clearInterval = i => tm.delete(i);
  const real = () => { R.raf(real); if (!window.__hold) { timers(); frame(); } }; R.raf(real);
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear', 'bufferSubData']) { const f = C.prototype[k]; if (f) C.prototype[k] = function () { if (k[0] === 'd') window.__calls = (window.__calls || 0) + 1; return f.apply(this, arguments); }; }
  window.__ff = (ms, until) => { window.__nogl = 1; const P = window.G3D && window.G3D.Stage && window.G3D.Stage.prototype; if (P && P.paint && !P.__w) { P.__w = 1; const f = P.paint; P.paint = function () { if (!window.__nogl) return f.apply(this, arguments); }; } const t0 = R.now(); let k = 0; for (; k < Math.ceil(ms / 48); k++) { skew += 48; timers(); frame(); if (k % 5 === 0 && until && until()) break; if (R.now() - t0 > 25000) break; } window.__nogl = 0; return Math.round(R.now() - t0); };
  // one step: ms of game time in 32 ms bites, the last frame is really painted; CSS animations move by the same amount
  window.__step = ms => { window.__ff(Math.max(0, ms - 32)); skew += 32; timers(); frame(); for (const a of document.getAnimations()) { try { a.pause(); a.currentTime = (a.currentTime || 0) + ms; const e = a.effect && a.effect.getComputedTiming(); if (e && e.endTime !== Infinity && a.currentTime >= e.endTime) a.finish(); } catch (e) { } } };
})();
