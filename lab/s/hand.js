// watches the dice hand badge through a fight, frame by frame
module.exports = async ({ open, sleep, ov }) => {
  const p = await open('/dice-dungeon/');
  const tap = s => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && !x.disabled); if (e) { e.click(); return true; } return false; }, s);
  await tap('#playBtn'); await sleep(1500); await tap('.coach button, #coachSkip');
  await p.evaluate(() => { const seen = new Set(); const look = () => { const h = document.getElementById('handb'); if (h) { const r = h.getBoundingClientRect(), s = getComputedStyle(h); if (r.width > 8) { const k = [h.className.replace(/ h-\w+/, ''), Math.round(h.offsetWidth / 10) * 10, Math.round(h.offsetHeight / 4) * 4, s.position, s.flexWrap].join('|'); if (!seen.has(k)) { seen.add(k); console.error('HAND ' + k + ' ' + h.innerText.replace(/\s+/g, ' ')); } } } requestAnimationFrame(look); }; look(); });
  p.on('console', m => { if (/^HAND/.test(m.text())) console.log(m.text()); });
  for (let i = 0; i < 12; i++) { await tap('#autoPlace'); await sleep(1600); await p.shot('h' + i, 60); if (!(await tap('#endBtn'))) break; await sleep(120); await p.shot('e' + i, 60); await sleep(2500); }
};
