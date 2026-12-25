module.exports = async ({ open, sleep, arg }) => {
  if (arg === 'ab') { const p = await open('/games/auto-battle/', { v: 'p', wait: 3500 }); const b = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(q => /야영지/.test(q.textContent) && q.getClientRects().length); b && b.click(); return !!b; }); console.log(b); await sleep(900); await p.shot('camp'); }
};
