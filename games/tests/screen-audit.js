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
    const lid = +getComputedStyle(e).webkitLineClamp > 0 ? e.getBoundingClientRect() : null;   // the lines past a line-clamp are cut on purpose, and are not looked for
    let seen = 0, all = 0, by = null; for (const r of rs) for (let i = 0; i < 5; i++) { const m = Math.min(1.5, r.width / 2), x = Math.min(r.right - m, Math.max(r.left + m, r.left + r.width * (.06 + .22 * i))), y = r.top + r.height / 2; if (x < 0 || x > W || y < 0 || y > H || lid && (y < lid.top || y > lid.bottom)) continue; all++; const h = document.elementFromPoint(x, y); if (!h || h === e || e.contains(h) || h.contains(e)) seen++; else by = h; }
    if (!seen && all && getComputedStyle(e).pointerEvents !== 'none') continue;   // lies under an open window
    const y = scrolls(e, true), x = scrolls(e, false);
    // a word broken inside ("Continu / e") or a level cut from its number ("Lv / 0") (round 18)
    for (const m of n.nodeValue.matchAll(/Lv\.? ?\d+|[A-Za-z]{4,}/g)) { const w = document.createRange(); w.setStart(n, m.index); w.setEnd(n, m.index + m[0].length); const at = [...w.getClientRects()].filter(r => r.width > 1); if (at.length > 1 && at[at.length - 1].top - at[0].top > at[0].height * .6) add('broken word', e, n.nodeValue, 'at "' + m[0] + '"'); }
    if (e.namespaceURI !== 'http://www.w3.org/2000/svg') for (const r of rs) words.push([e, n.nodeValue, r]);
    if (seen < all && !y && !x && by && getComputedStyle(e).pointerEvents !== 'none') add('covered', e, n.nodeValue, 'by ' + name(by));
    if (!x && (b.left < -1 || b.right > W + 1)) add('past the side', e, n.nodeValue); if (!y && !(+getComputedStyle(e).webkitLineClamp > 0) && (b.top < -1 || b.bottom > H + 1)) add('past the edge', e, n.nodeValue, Math.round(b.top) + '..' + Math.round(b.bottom) + ' of ' + H);
    const btn = e.closest('button'); if (btn) { const r = btn.getBoundingClientRect(), s = getComputedStyle(e); if (!/ellipsis/.test(s.textOverflow) && !(+s.webkitLineClamp > 0) && !y && (b.right > r.right + 1.5 || b.left < r.left - 1.5 || b.bottom > r.bottom + 2 || b.top < r.top - 2)) add('spills out of its button', e, n.nodeValue, [b.top - r.top, r.bottom - b.bottom].map(Math.round).join('/')); }
  }
  for (const b of document.querySelectorAll('button,a[href]')) { const r = b.getBoundingClientRect(); if (r.width < 3 || r.height < 3 || !shown(b) || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue; const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + 3)), h = document.elementFromPoint(x, y); if (!h || !(h === b || b.contains(h))) continue;
    if (!scrolls(b, true) && (r.top < -1 || r.bottom > H + 1) || !scrolls(b, false) && (r.left < -1 || r.right > W + 1)) add('button past the edge', b, b.innerText || b.getAttribute('aria-label') || '', [r.left, r.top, r.right, r.bottom].map(Math.round).join()); }
  // two texts on one spot, or a text lying on a button it does not belong to. Only the part a box lets through counts, the
  // letters fill about the middle 70% of their line, and what an open window covers is no fault.
  const clip = (e, r) => { const q = { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'inline' || !/hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY)) continue; const b = x.getBoundingClientRect(); q.left = Math.max(q.left, b.left); q.right = Math.min(q.right, b.right); q.top = Math.max(q.top, b.top); q.bottom = Math.min(q.bottom, b.bottom); } return q; };
  const cut = (e, r) => { const h = r.height * .15; return clip(e, { left:r.left, right:r.right, top:r.top+h, bottom:r.bottom-h }); };
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  const all = document.createElement('style'); all.textContent = '*{pointer-events:auto!important}'; document.head.append(all);   // so that a window is found over the parts nobody can tap as well
  const onTop = (q, ...own) => { const h = document.elementFromPoint(Math.min(W - 1, Math.max(0, (q.left + q.right) / 2)), Math.min(H - 1, Math.max(0, (q.top + q.bottom) / 2))); return !h || own.some(e => e.contains(h) || h.contains(e)); };
  const veil = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const r = x.getBoundingClientRect(), s = getComputedStyle(x); if (r.width > W * .9 && r.height > H * .9 && (s.backgroundImage !== 'none' || !/, 0\)$|^transparent$/.test(s.backgroundColor) || /blur/.test(s.backdropFilter))) return x; } return null; };   // the darkened sheet an open window stands on
  const lines = words.map(([e, t, r]) => [e, t, cut(e, r)]).filter(w => w[2].right - w[2].left > 2 && w[2].bottom - w[2].top > 2);
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) { const a = lines[i], b = lines[j]; if (a[0] !== b[0] && meet(a[2], b[2]) && veil(a[0]) === veil(b[0]) && onTop(a[2], a[0], b[0]) && onTop(b[2], a[0], b[0])) add('runs into other words', a[0], a[1], 'and ' + name(b[0]) + ' "' + short(b[1]) + '"'); }
  // Use the visible button plate too: a scrolled-out recipe has no plate beneath its sibling Next label.
  const buttons = [...document.querySelectorAll('button')].map(b => [b, b.getBoundingClientRect()]).filter(([b, r]) => r.width > 20 && r.height > 20 && r.width * r.height < W * H * .3 && shown(b) && onTop(r, b) && (s => s.backgroundImage !== 'none' || !/, 0\)$|^transparent$/.test(s.backgroundColor))(getComputedStyle(b))).map(([b, r]) => [b, clip(b, r)]);   // (a bare word with a wide touch area is a word, not a plate)
  for (const [e, text, q] of lines) for (const [b, r] of buttons) if (!b.contains(e) && !e.contains(b) && meet(q, r) && veil(e) === veil(b) && onTop(q, e, b)) add('lies on a button', e, text, name(b));
  all.remove();
  return out;
};
