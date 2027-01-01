module.exports = async h => {
  await h.go('/games/night-stall/'); await h.wait(1500); await h.press('#main'); await h.wait(1500); await h.shot('open');
  for (let i = 0; i < 90; i++) {
    await h.wait(1500);
    if (h.phone) { const c = await h.ev(() => { const s = window.NightStall.state().run; return (s.customers || []).slice(0, 2).map(c => [c.x, c.y]); }); const b = await h.box('#scene'); if (c.length && b) { const dims = await h.ev(() => [window.NightStall.state().run.width || 0, window.NightStall.state().run.height || 0]); h.say('customers ' + JSON.stringify(c) + ' dims ' + dims + ' scene ' + JSON.stringify(b)); } await h.press('#interact'); }
    await h.page.keyboard.press('q'); if (i % 4 === 3) await h.page.keyboard.press('b');
    if (i % 12 === 2) { await h.shot('n' + i); await h.dump('n' + i); }
    if (await h.ev(() => document.querySelector('#panel').open)) {
      await h.shot('panel' + i); await h.dump('panel' + i);
      const kind = await h.ev(() => document.querySelector('#panel').dataset.kind);
      if (kind === 'result') { await h.press('#rumors button'); await h.press('#planChoices button'); await h.wait(500); await h.shot('panelb' + i); }
      await h.press('#main'); await h.wait(1200);
    }
  }
};
