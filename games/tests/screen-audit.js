// What is cut off, covered, on top of other words or outside the window on the page right now. Runs inside the page: page.evaluate(audit).
// Used by whole-screens.browser.cjs; returns one line for every fault, [] when all is well.
// Text inside a scrolling box may be cut by that box (the player scrolls), and text ending in "…" on purpose is no fault.
'use strict';
module.exports = () => {
  const out = [], W = innerWidth, H = innerHeight, short = s => s.replace(/\s+/g, ' ').trim().slice(0, 40);
  const name = e => { let s = ''; for (let k = 0; e && k < 3; e = e.parentElement, k++) { s = (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : '')) + (s ? '>' + s : ''); if (e.id) break; } return s; };
  const shown = e => { if (e.checkVisibility && !e.checkVisibility()) return false; for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .1 || /inset\(50%/.test(s.clipPath) || (x.offsetWidth <= 1 && x.offsetHeight <= 1 && s.position === 'absolute')) return false; } return true; };
  const scrolls = (e, y) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (/auto|scroll/.test(y ? s.overflowY : s.overflowX) && (y ? x.scrollHeight > x.clientHeight + 1 : x.scrollWidth > x.clientWidth + 1)) return true; } const d = document.scrollingElement; return y ? d.scrollHeight > H + 1 : false; };
  const add = (kind, e, text, more) => { const s = kind + ' ' + name(e) + ' "' + short(text) + '" ' + (more || ''); if (!out.includes(s)) out.push(s); };
  const words = [];   // every line of text that is really in sight, to find two that run into each other (round 9)
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || !e || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)) continue;
    const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter(r => r.width > 1 && r.height > 1), b = g.getBoundingClientRect(); if (!rs.length || b.bottom < 1 || b.top > H - 1 || b.right < 1 || b.left > W - 1 || !shown(e)) continue;
    // (the browser rounds a point down to a whole pixel, so stay 1.5 px off the edge or a narrow ★ is "covered" by its neighbour)
    let seen = 0, all = 0, by = null; for (const r of rs) for (let i = 0; i < 5; i++) { const m = Math.min(1.5, r.width / 2), x = Math.min(r.right - m, Math.max(r.left + m, r.left + r.width * (.06 + .22 * i))), y = r.top + r.height / 2; if (x < 0 || x > W || y < 0 || y > H) continue; all++; const h = document.elementFromPoint(x, y); if (!h || h === e || e.contains(h) || h.contains(e)) seen++; else by = h; }
    if (!seen && all && getComputedStyle(e).pointerEvents !== 'none') continue;   // lies under an open window
    const y = scrolls(e, true), x = scrolls(e, false);
    if (e.namespaceURI !== 'http://www.w3.org/2000/svg') for (const r of rs) words.push([e, n.nodeValue, r]);
    if (seen < all && !y && !x && by && getComputedStyle(e).pointerEvents !== 'none') add('covered', e, n.nodeValue, 'by ' + name(by));
    if (!x && (b.left < -1 || b.right > W + 1)) add('past the side', e, n.nodeValue); if (!y && (b.top < -1 || b.bottom > H + 1)) add('past the edge', e, n.nodeValue, Math.round(b.top) + '..' + Math.round(b.bottom) + ' of ' + H);
    const btn = e.closest('button'); if (btn) { const r = btn.getBoundingClientRect(), s = getComputedStyle(e); if (!/ellipsis/.test(s.textOverflow) && !y && (b.right > r.right + 1.5 || b.left < r.left - 1.5 || b.bottom > r.bottom + 2 || b.top < r.top - 2)) add('spills out of its button', e, n.nodeValue, [b.top - r.top, r.bottom - b.bottom].map(Math.round).join('/')); }
  }
  for (const b of document.querySelectorAll('button,a[href]')) { const r = b.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || !shown(b) || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue; const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + 3)), h = document.elementFromPoint(x, y); if (!h || !(h === b || b.contains(h))) continue;
    if (!scrolls(b, true) && (r.top < -1 || r.bottom > H + 1) || !scrolls(b, false) && (r.left < -1 || r.right > W + 1)) add('button past the edge', b, b.innerText || b.getAttribute('aria-label') || '', [r.left, r.top, r.right, r.bottom].map(Math.round).join()); }
  // two texts on one spot, or a text lying on a button it does not belong to (a line box is taller than its letters: 4 px of overlap is no fault)
  const meet = (a, b, d) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > d && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.max(d, .3 * Math.min(a.height, b.height));
  const stacked = (e, f) => { const top = (g, r) => { const h = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2))); return h && !(g.contains(h) || h.contains(g)) && getComputedStyle(g).pointerEvents !== 'none'; }; return top(e[0], e[2]) || top(f[0], f[2]); };   // one of them lies under an open window
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i], b = words[j]; if (a[0] === b[0] || !meet(a[2], b[2], 4) || stacked(a, b)) continue; add('runs into other words', a[0], a[1], 'and ' + name(b[0]) + ' "' + short(b[1]) + '"'); }
  const buttons = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); if (r.width < 20 || r.height < 20 || r.width * r.height > W * H * .3 || !shown(b)) return false; const h = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2))); return h && b.contains(h); });
  for (const [e, text, r] of words) for (const b of buttons) if (!b.contains(e) && !e.contains(b) && meet(r, b.getBoundingClientRect(), 4)) add('lies on a button', e, text, name(b));
  return out;
};
