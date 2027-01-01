// watches the dice hand badge through a fight, frame by frame
module.exports = async ({ open, sleep, ov }) => {
  const p = await open('/dice-dungeon/');
  const tap = s => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && !x.disabled); if (e) { e.click(); return true; } return false; }, s);
  await tap('#playBtn'); await sleep(1500); await tap('#coachSkip, .coach button');
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /건너뛰기|Skip/.test(x.innerText)); if (b) b.click(); });
  p.on('console', m => { if (/^HAND/.test(m.text())) console.log(m.text()); });
  await p.evaluate(() => { const seen = new Set(); const look = () => { const h = document.getElementById('handb'); if (h && h.offsetWidth) { const s = getComputedStyle(h), b = h.querySelector('b'); const k = [h.className.replace(/ h-\w+/, ''), Math.round(h.offsetWidth / 20) * 20, h.offsetHeight > 30 ? 'tall' + h.offsetHeight : 'low', s.position, s.flexWrap, b && b.offsetHeight > 22 ? 'BROKEN' : ''].join('|'); if (!seen.has(k)) { seen.add(k); console.error('HAND ' + k + ' pw' + h.parentElement.offsetWidth + ' ' + h.innerText.replace(/\s+/g, ' ')); } } requestAnimationFrame(look); }; look(); });
  for (let i = 0; i < 30; i++) { if (await tap('button.die:not(.used):not(:disabled)')) { await sleep(150); if (!(await tap('button.card:not(.used):not(:disabled)'))) await tap('#endBtn'); } else await tap('#endBtn'); await sleep(700); if (i % 5 === 1) await p.shot('h' + i, 60); }
};
