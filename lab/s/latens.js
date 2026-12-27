// arg = night to jump to
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/night-stall/', { v: 'p' }); await p.tap('#main', { wait: 500 }); let shots = 0;
  for (const n of (arg || '9+16').split('+').map(Number)) { await p.evaluate(n => NightStall._jump(n), n); await sleep(300); let dlg = 0;
    for (let i = 0; i < 60 && shots < 22; i++) { await p.ff(3000); await p.ff(50); if ([1, 8, 16].includes(i)) { await sleep(700); await p.shot('n' + n + 'i' + i); shots++; } if (await p.vis('#panel #main')) { if (dlg++ < 2) { await p.ff(900); await sleep(700); await p.shot('n' + n + 'panel'); shots++; await p.ui('panel'); const more = await p.evaluate(() => { const l = [...document.querySelectorAll('#panel summary,#panel [aria-expanded]')]; l.forEach(e => e.click()); const s = document.querySelector('#panel'); const q = [s, ...s.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 30 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (q) q.scrollTop = 1e5; return !!q; }); if (more) { await sleep(500); await p.shot('n' + n + 'panelb'); shots++; } } break; } } }
};
