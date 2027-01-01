// idle adventure: a while of play, then every tab
module.exports = async ({ open, sleep }) => {
  const p = await open('/games/idle-adventure/', { wait: 3500 });
  await p.tap('#titleGo', { wait: 1500 });
  for (let i = 0; i < 14; i++) { await p.tap('#btnMain', { t: 300, wait: 200 }); for (const s of ['#doneBody button', '#joinBody button', '#heroBody button']) if (await p.vis(s)) await p.tap(s, { t: 300 }); await p.ff(6000); }
  for (const s of ['#joinBody button', '#heroBody button']) if (await p.vis(s)) await p.tap(s, { t: 300 });
  // a stage change, frame by frame
  await p.seq('walk', 5, 500);
  const n = await p.evaluate(() => document.querySelectorAll('.dock button, nav button').length);
  for (const [name, txt] of [['party', '동료|Party'], ['bag', '가방|Bag'], ['map', '지도|Map'], ['camp', '캠프|Camp'], ['home', '귀환|Return|Home'], ['book', '도감|Codex|Book']]) {
    const ok = await p.evaluate(t => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && new RegExp('^(' + t + ')').test(b.innerText.trim())); if (!b) return false; b.click(); return true; }, txt);
    if (!ok) { console.log('NOTAB', name, n); continue; }
    await sleep(900); await p.shot('tab-' + name);
    const more = await p.evaluate(() => { const e = document.querySelector('#sheetBody'); if (!e) return false; const s = [e, e.parentElement, e.parentElement.parentElement].find(x => x && x.scrollHeight > x.clientHeight + 40); if (!s) return false; s.scrollTop = s.scrollHeight; return true; });
    if (more) { await sleep(300); await p.shot('tab-' + name + '-end'); }
    await p.evaluate(() => { const b = [...document.querySelectorAll('#ovSheet button.round, #ovSheet button')].find(b => b.getClientRects().length && /✕|닫기|Close/.test(b.innerText + b.getAttribute('aria-label'))); if (b) b.click(); });
    await sleep(500);
  }
};
