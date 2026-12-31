// a party of four stuck in front of the first keeper: the everyday screen of the first hour
module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/idle-adventure/', { v: arg || 'p' }); await p.tap('#titleGo', { wait: 500 });
  await p.evaluate(() => { for (let i = 0; i < 90; i++) { const G = IAUI.G(); for (let k = 0; k < 500; k++) IA.step(G, .1); document.getElementById('btnMain').click(); } });
  const close = async () => { for (let k = 0; k < 12; k++) { const id = await p.evaluate(() => { const o = [...document.querySelectorAll('[id^=ov]')].find(e => e.getClientRects().length); if (!o) return ''; const b = [...o.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.disabled); const x = b.find(e => /반가워|닫기|확인|좋아|×|✕/.test(e.innerText + (e.getAttribute('aria-label') || ''))) || b[b.length - 1]; x && x.click(); return o.id + ':' + (x && x.innerText); }); if (!id) break; console.log(id); await p.ff(1200); } };
  await sleep(500); await close(); await p.ff(2500); await close(); await sleep(1500); await p.shot('play'); console.log(await p.evaluate(() => [...document.querySelectorAll('#app > *')].filter(e => e.getClientRects().length && !/^ov/.test(e.id)).map(e => { const r = e.getBoundingClientRect(); return (e.id || e.className) + ' ' + Math.round(r.top) + '+' + Math.round(r.height); }).join(' | ')));
  await p.tap('.dock button >> nth=3', { wait: 1500 }); await p.shot('camp');
};
