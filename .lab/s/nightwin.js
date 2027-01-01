module.exports = async h => {
  await h.go('/games/night-stall/'); await h.wait(1500); await h.press('#main'); await h.wait(1500); await h.press('#interact'); await h.page.evaluate(() => document.activeElement && document.activeElement.blur());
  let panels = 0;
  for (let i = 0; i < 220; i++) {
    await h.wait(1500);
    await h.page.keyboard.press('q'); if (i % 3 === 2) await h.page.keyboard.press('b');
    if (await h.ev(() => document.querySelector('#panel').open)) {
      await h.wait(1200); panels++; await h.shot('panel' + i); await h.dump('panel' + i);
      const kind = await h.ev(() => document.querySelector('#panel').dataset.kind);
      if (kind === 'result') { await h.press('#planChoices button'); await h.press('#rumors button'); await h.wait(700); await h.shot('panelb' + i); await h.ev(() => document.querySelector('#panel').scrollTo(0, 99999)); await h.ev(() => document.querySelector('#panelBody') && document.querySelector('#panelBody').scrollTo(0, 99999)); await h.wait(400); await h.shot('panelc' + i); }
      if (panels >= 3) break;
      await h.press('#main'); await h.wait(1500); await h.shot('night' + panels); await h.page.evaluate(() => document.activeElement && document.activeElement.blur());
    }
  }
};
