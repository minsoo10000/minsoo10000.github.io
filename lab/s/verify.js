// before (main, under /old) and after (this branch) for each fix
const panel = async (p, sleep) => {
  await p.tap('#btnPlay', { wait: 1500 }); await p.tap('#bSummon', { wait: 700 }); await p.tap('#bSummon', { wait: 900 });
  const pt = await p.evaluate(() => { const b = document.querySelector('#board').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
  let on = false; for (let y = .1; y < .95 && !on; y += .07) for (let x = .08; x < .95 && !on; x += .09) { await p.mouse.click(pt.x + pt.w * x, pt.y + pt.h * y); await sleep(40); on = await p.evaluate(() => document.querySelector('#towerPanel').classList.contains('on')); }
  await sleep(600);
};
module.exports = async ({ open, sleep, arg }) => {
  for (const [tag, pre] of [['before', '/old'], ['after', '']]) {
    if (arg === 'dd') {
      const p = await open(pre + '/dice-dungeon/', { wait: 4000, init: "window.__fly=[];const A=Element.prototype.animate;Element.prototype.animate=function(k,o){if(this.className==='flyer'){const m=/translate\\((-?[\\d.]+)px, ?(-?[\\d.]+)px\\)/.exec(k[k.length-1].transform);window.__fly.push([parseFloat(this.style.left)+20+ +m[1],parseFloat(this.style.top)+20+ +m[2]].map(Math.round));}return A.call(this,k,o);};" });
      await p.tap('#playBtn', { wait: 2000 }); await p.tap('#coachSkip', { t: 2000 });
      let done = 0;
      for (let i = 0; i < 40 && done < 2; i++) {
        if (await p.vis('.door')) { await p.tap('.door'); await p.ff(2500); }
        if (await p.vis('.opt')) { await p.tap('.opt', { t: 500 }); await p.ff(2500); continue; }
        const n = await p.evaluate(() => document.querySelectorAll('#cards [data-card]').length);
        if (n >= 5 && await p.vis('#dice .die')) {
          await sleep(900);
          const r = await p.evaluate(() => { const die = [...document.querySelectorAll('#dice .die')].findIndex(d => !d.classList.contains('used')); document.querySelectorAll('#dice .die')[die].click(); const c = [...document.querySelectorAll('#cards [data-card]')].find(c => c.classList.contains('ok') || !c.classList.contains('no') && !c.classList.contains('used')); const q = c.getBoundingClientRect(); window.__fly = []; window.__hold = 1; c.click(); return { n: document.querySelectorAll('#cards [data-card]').length, card: [q.left, q.top, q.right, q.bottom].map(Math.round), fly: window.__fly }; });
          console.log('FLY ' + tag, JSON.stringify(r));
          for (let k = 0; k < 3; k++) { await p.evaluate(() => window.__step(70)); await p.shot(tag + '-die-' + k); }
          await p.hold(0); done++; await sleep(1200);
        }
        await p.tap('#autoPlace', { t: 300, wait: 400 }); await p.tap('#endBtn', { t: 300, wait: 300 }); await p.ff(3000);
      }
      await p.context().close();
    }
    if (arg === 'td') { const p = await open(pre + '/games/tower-defense/', { wait: 3500 }); await panel(p, sleep); await p.shot(tag + '-panel');
      console.log('PANEL ' + tag, JSON.stringify(await p.evaluate(() => { const s = document.querySelector('#tpStats'), h = document.querySelector('#towerPanel .ph').getBoundingClientRect(); return { sh: s.scrollHeight, ch: s.clientHeight, cls: s.className, head: Math.round(h.height), pips: document.querySelector('#tpPips').textContent, seg: document.querySelector('#tpSeg').innerText.replace(/\n/g, ' ') }; })));
      await p.evaluate(() => { const s = document.querySelector('#tpStats'); s.scrollTop = 999; const d = document.querySelector('#tpDetails'); d.scrollTop = 999; }); await sleep(500); await p.shot(tag + '-panel-end'); await p.context().close(); }
    if (arg === 'sk') { const p = await open(pre + '/games/skiffstamp/', { wait: 3500 }); await p.tap('#play', { wait: 1200 }); await p.hold(1);
      await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && /발사|날리기|Launch/.test(b.innerText)); b && b.click(); });
      for (let i = 0; i < 16; i++) { await p.evaluate(() => window.__step(100)); if (i > 6) await p.shot(tag + '-ring' + i, 70); }
      await p.hold(0);
      for (let i = 0; i < 60; i++) { if (await p.vis('#result')) break; if (await p.vis('#pick')) await p.tap('#pick button', { t: 500 }); await p.ff(4000); await sleep(300); }
      await sleep(3500); await p.shot(tag + '-result'); await p.context().close(); }
    if (arg === 'ia') { const p = await open(pre + '/games/idle-adventure/', { wait: 3500 }); await p.tap('#titleGo', { wait: 1500 }); await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.getClientRects().length && /^(귀환|Go home)/.test(b.innerText.trim())).click()); await sleep(2500); await p.shot(tag + '-home'); await p.context().close(); }
    if (arg === 'ns') { const p = await open(pre + '/games/night-stall/', { wait: 3500 }); await p.tap('#main', { wait: 1500 }); await p.shot(tag + '-ns0');
      for (let i = 1; i < 9; i++) { await p.ff(2300); await sleep(500); await p.shot(tag + '-ns' + i, 85); } await p.context().close(); }
  }
};
