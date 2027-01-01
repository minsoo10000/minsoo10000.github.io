// play each game for a while, the way a newcomer would, and keep pictures of what comes up
exports.limit = 230000;
exports.runs = ['td:phone:ko', 'idle:phone:ko', 'ab:phone:ko'];
const play = {
  async td(x) {
    const p = x.page;
    await x.tap('#btnPlay'); await x.wait(800); await x.tap('#tipSkip');
    for (let i = 0; i < 95; i++) {
      for (const id of ['#wbookClose', '#rewardOk', '.modal.on .primary', '.overlay.on .primary']) { const el = p.locator(id).first(); if (await el.isVisible().catch(() => false)) { await x.shot('popup'); await el.click().catch(() => {}); await x.wait(500); } }
      if (i === 2) { await x.tap('#waveAuto'); await x.tap('#bSpeed'); }
      await p.keyboard.press('s'); await p.keyboard.press('m'); if (i % 5 === 4) await p.keyboard.press('Space');
      await x.wait(1500);
      if (i % 9 === 3) await x.shot('t' + i);
      if (await p.locator('#result.on, #over.on, .result.on').first().isVisible().catch(() => false)) break;
    }
    await x.shot('end'); await x.list('end');
    // a merged lantern's card and the codex
    await x.text(/계속|다음|Next|Continue/); await x.wait(1500); await x.shot('after');
  },
  async idle(x) {
    const p = x.page;
    await x.tap('#titleGo');
    for (let i = 0; i < 110; i++) {
      await x.wait(1300);
      const m = p.locator('#btnMain');
      if (await m.isVisible().catch(() => false)) await m.click({ timeout: 700 }).catch(async () => { await x.shot('blocked' + i); const bs = await x.buttons(); const b = bs.find(b => /받기|확인|좋아|계속|닫기|✕|Claim|OK|Got|Continue/i.test(b.t)) || bs.find(b => b.primary) || bs[0]; if (b) await x.press(b); });
      if (i % 10 === 5) await x.shot('t' + i);
    }
    await x.list('end');
    for (const name of [/동료/, /가방/, /캠프/, /귀환/, /도감/]) { if (await x.text(name)) { await x.wait(900); await x.shot('menu'); await p.keyboard.press('Escape'); await x.wait(500); } }
  },
  async ab(x) {
    const p = x.page;
    await x.tap('#btnPlay'); await x.wait(500); await x.tap('#btnAuto'); await x.tap('#btnSpeed');
    for (let i = 0; i < 100; i++) {
      await x.wait(1600);
      const card = p.locator('#offer.on .card, #offer.on button.pick, .offer.on .card').first();
      if (await card.isVisible().catch(() => false)) { await x.shot('offer' + i); await card.click().catch(() => {}); continue; }
      if (await p.locator('#result.on, #over.on').first().isVisible().catch(() => false)) break;
      const bs = await x.buttons(); const lv = bs.find(b => /Lv |new|강화|새 /i.test(b.t) && b.h > 70); if (lv) await x.press(lv);
      if (i % 9 === 4) await x.shot('t' + i);
    }
    await x.shot('end'); await x.list('end');
    await p.mouse.wheel(0, 900); await x.wait(600); await x.shot('end-scrolled');
  },
};
exports.play = async x => { await x.open(); await play[x.game](x); };
