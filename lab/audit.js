// what is cut off, covered, squeezed or in the wrong language on the screen right now (runs in the page)
module.exports = () => {
  const out = [], W = innerWidth, H = innerHeight, en = /^en/.test(document.documentElement.lang), name = e => { let s = ''; for (let k = 0; e && k < 3; e = e.parentElement, k++) { s = (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : '')) + (s ? '>' + s : ''); if (e.id) break; } return s; };
  const shown = e => { for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity < .1 || /inset\(50%/.test(s.clipPath)) return false; } return true; };
  const scroller = (e, ax) => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x), o = ax === 'x' ? s.overflowX : s.overflowY; if (/auto|scroll/.test(o) && (ax === 'x' ? x.scrollWidth > x.clientWidth + 1 : x.scrollHeight > x.clientHeight + 1)) return x; } return document.scrollingElement[ax === 'x' ? 'scrollWidth' : 'scrollHeight'] > (ax === 'x' ? W : H) + 1 ? document.scrollingElement : null; };
  const seen = new Set(), add = (k, e, t, x = '') => { const s = k + ' ' + name(e) + ' "' + t.slice(0, 50) + '" ' + x; if (!seen.has(s)) { seen.add(s); out.push(s); } };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, t = n.nodeValue.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (!t || !e || e.checkVisibility && !e.checkVisibility() || /SCRIPT|STYLE|NOSCRIPT|TITLE/.test(e.tagName)) continue;
    const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter(r => r.width > 1 && r.height > 1); if (!rs.length || !shown(e)) continue; const b = g.getBoundingClientRect(); if (b.bottom < 1 || b.top > H - 1 || b.right < 1 || b.left > W - 1) continue;
    const mid = rs[0], hit = (x, y) => document.elementFromPoint(Math.min(W - 1, Math.max(0, x)), Math.min(H - 1, Math.max(0, y)));
    // on top at all? (text on a screen under an open window is not on the screen)
    let vis = 0, tot = 0, cover = null; for (const r of rs) for (let i = 0; i < 5; i++) for (const fy of [.3, .7]) { const x = r.left + r.width * (.06 + .22 * i), y = r.top + r.height * fy; if (x < 0 || x > W || y < 0 || y > H) continue; tot++; const h = hit(x, y); if (!h || h === e || e.contains(h) || h.contains(e)) vis++; else cover = h; }
    if (!tot || !vis) { if (tot && cover && getComputedStyle(e).pointerEvents !== 'none') continue; }
    const st = getComputedStyle(e), pe = st.pointerEvents !== 'none' && !e.closest('[inert]'), sy = scroller(e, 'y'), sx = scroller(e, 'x');
    if (vis && vis < tot && pe && cover && !sy) add('COVERED', e, t, vis + '/' + tot + ' by ' + name(cover));
    if (b.left < -1 && !sx || b.right > W + 1 && !sx) add('OFFSIDE', e, t, Math.round(b.left) + '..' + Math.round(b.right));
    if ((b.top < -1 || b.bottom > H + 1) && !sy) add('OFFEND', e, t, Math.round(b.top) + '..' + Math.round(b.bottom));
    for (let x = e; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); const r = x.getBoundingClientRect(); if (/hidden|clip/.test(s.overflowX) && r.width > 1 && (b.right > r.right + 1.5 || b.left < r.left - 1.5)) { add('CUTX', e, t, 'in ' + name(x) + (s.textOverflow === 'ellipsis' ? ' …' : '')); break; } if (/hidden|clip/.test(s.overflowY) && r.height > 1 && (b.bottom > r.bottom + 3 || b.top < r.top - 3) && !scroller(e, 'y')) { add('CUTY', e, t, 'in ' + name(x)); break; } }
    const btn = e.closest('button,.btn,[role=button]'); if (btn) { const r = btn.getBoundingClientRect(); if (b.right > r.right + 1 || b.left < r.left - 1 || b.bottom > r.bottom + 1 || b.top < r.top - 1) add('SPILL', e, t, 'btn ' + name(btn)); }
    if (+st.fontSize.replace('px', '') < 11) add('TINY', e, t, st.fontSize);
    if (en && /[가-힣]/.test(t) && !/한국어|한글/.test(t)) add('KOREAN', e, t); if (!en && /[A-Za-z]{3,} [A-Za-z]{2,}/.test(t)) add('ENGLISH', e, t);
    if (/undefined|NaN|null|\[object|Infinity|\{\w+\}/.test(t)) add('BADWORD', e, t);
    // one short word alone on the last line
    if (rs.length > 1 && t.length > 14) { const last = rs[rs.length - 1], prev = rs[rs.length - 2]; if (last.top > prev.top + 4 && last.width < parseFloat(st.fontSize) * 1.25) add('ORPHAN', e, t); }
  }
  // two pieces of text on one another
  for (const b of document.querySelectorAll('button,a[href],[role=button],input,select')) { const r = b.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !shown(b) || b.disabled) continue; if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue; const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < 0 || y < 0 || x > W || y > H) { if (!scroller(b, 'y') && !scroller(b, 'x')) add('BTNOFF', b, b.innerText || b.getAttribute('aria-label') || ''); continue; } const h = document.elementFromPoint(x, y); if (!(h && (b === h || b.contains(h) || h.contains(b)))) continue;
    if ((r.left < -1 || r.right > W + 1) && !scroller(b, 'x') || (r.top < -1 || r.bottom > H + 1) && !scroller(b, 'y')) add('BTNEDGE', b, b.innerText || b.getAttribute('aria-label') || '', [r.left, r.top, r.right, r.bottom].map(Math.round).join()); if (Math.min(r.width, r.height) < 30) add('SMALLBTN', b, b.innerText || b.getAttribute('aria-label') || '', Math.round(r.width) + 'x' + Math.round(r.height)); if (!(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.title && b.tagName === 'BUTTON') add('NONAME', b, ''); }
  return out;
};
