// the companion game after a while, on its side and on a computer; then the joining screen
module.exports = async ({ open, sleep }) => {
  for (const v of ['l', 'd', 'p']) { const p = await open('/games/idle-adventure/', { v, dpr: v === 'd' ? 1 : 2 }); await p.tap('#titleGo', { wait: 500 }); await sleep(2500); await p.shot(v + 'first');
    let j = 0; for (let i = 0; i < 40; i++) { await p.evaluate(() => { const G = IAUI.G(); for (let k = 0; k < 300; k++) IA.step(G, .1); document.getElementById('btnMain').click(); }); await p.ff(300); if (v === 'p' && !j && await p.vis('#ovJoin')) { j = 1; await p.ff(3000); await sleep(1200); await p.shot('join'); }
      await p.evaluate(() => { const o = [...document.querySelectorAll('[id^=ov]')].find(e => e.getClientRects().length); if (!o) return; const b = [...o.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.disabled); const x = b.find(e => /반가워|닫기|확인|좋아|×|✕/.test(e.innerText + (e.getAttribute('aria-label') || ''))) || b[b.length - 1]; x && x.click(); }); }
    await p.ff(2500); await sleep(1500); await p.shot(v + 'mid'); await p.context().close(); }
};
