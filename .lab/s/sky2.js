module.exports = async h => {
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.press('#play'); await h.wait(1200);
  for (let round = 0; round < 3; round++) {
    await h.drag(h.w * 0.35, h.h * 0.65, h.w * 0.2, h.h * 0.74, round === 0 ? async () => h.shot('pull') : null);
    for (let i = 0; i < 22; i++) {
      await h.wait(700); if (i % 3 === 0 && round === 0) await h.shot('r' + round + '-' + i);
      await h.at(h.w * 0.6, h.h * 0.45);
      if (await h.vis('#again, #retry, #next, .result button, #resultPanel button')) break;
    }
    await h.wait(3000); await h.shot('after' + round); await h.dump('after' + round);
    for (const s of ['#again', '#retry', '#next', '.result button.primary', 'button.primary', '#play']) if (await h.press(s)) break;
    await h.wait(1200); await h.shot('next' + round); await h.dump('next' + round);
  }
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.shot('home2'); await h.press('#stamps, #bookBtn, #stampBook'); await h.wait(900); await h.shot('stampbook'); await h.dump('stampbook');
};
