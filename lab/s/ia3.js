// the sheets, after some progress made by the engine itself
module.exports = async ({ open, sleep }) => {
  const p = await open('/games/idle-adventure/', { v: 'p' }); await p.tap('#titleGo', { wait: 500 });
  const close = async () => { for (let k = 0; k < 8; k++) { const id = await p.evaluate(() => { const o = [...document.querySelectorAll('[id^=ov]')].find(e => e.getClientRects().length); if (!o) return ''; const b = [...o.querySelectorAll('button')].filter(e => e.getClientRects().length && !e.disabled); (b.find(e => /primary|main|go/.test(e.className)) || b[b.length - 1] || {}).click?.(); return o.id; }); if (!id) break; await p.ff(300); } };
  for (let i = 0; i < 60; i++) { await p.evaluate(() => document.getElementById('btnMain').click()); await p.ff(6000); await close(); }
  await sleep(1200); await p.shot('later'); await p.ui('later'); console.log(await p.evaluate(() => JSON.stringify({ s: IAUI.d().stage, h: Object.keys(IAUI.d().heroes).length })));
  for (let k = 0; k < 6; k++) { await close(); await p.tap('.dock button >> nth=' + k, { wait: 1500 }); await p.shot('dock' + k); await p.ui('dock' + k); await p.evaluate(() => { const o = [...document.querySelectorAll('[id^=ov]')].find(e => e.getClientRects().length); const x = o && [...o.querySelectorAll('button')].find(b => /닫기|×|✕/.test((b.getAttribute('aria-label') || '') + b.innerText)); x && x.click(); }); await sleep(400); }
};
