module.exports = async ({ open, sleep }) => {
  const p = await open('/games/tower-defense/', { wait: 3500 });
  await p.tap('#btnPlay', { wait: 1500 });
  for (let i = 0; i < 4; i++) { await p.tap('#bSummon', { wait: 700, t: 1500 }); }
  const b = await p.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  let found = false;
  for (let y = b[1] + 20; y < b[1] + b[3] && !found; y += 22) for (let x = b[0] + 20; x < b[0] + b[2] && !found; x += 24) {
    await p.mouse.click(x, y); await sleep(40);
    found = await p.evaluate(() => { const m = document.getElementById('tpMerge'); return !!(m && m.getClientRects().length && !m.disabled); });
  }
  console.log('FOUND ' + found);
  const dump = async l => console.log('PANEL ' + l + ' ' + JSON.stringify(await p.evaluate(() => { const s = document.getElementById('tpStats'), d = document.getElementById('tpDetails'); const r = s.getBoundingClientRect(); const m = s.querySelector('.merge-planning'); return { h: r.height, sh: s.scrollHeight, st: s.scrollTop, cls: s.className, dst: d.scrollTop, dh: d.getBoundingClientRect().height, dsh: d.scrollHeight, cs: getComputedStyle(s).overflow, html: s.innerHTML.length, mh: m && m.getBoundingClientRect().toJSON(), tp: document.getElementById('towerPanel').getBoundingClientRect().height }; })));
  await sleep(100); await p.shot('a'); await dump('a');
  await sleep(1500); await p.shot('b'); await dump('b');
  await sleep(3500); await p.shot('c'); await dump('c');
  await p.tap('#callBtn', { wait: 2500 }); await p.shot('d'); await dump('d');
};
