module.exports = async h => {
  await h.go('/games/auto-battle/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1500); await h.press('#btnAuto'); await h.press('#btnSpeed');
  let n = 0;
  for (let i = 0; i < 160; i++) {
    await h.wait(1500);
    await h.press('#btnFlare');
    if (await h.vis('#btnTutOk')) { await h.press('#btnTutOk'); }
    if (await h.vis('.ocard')) { if (n++ < 3) { await h.shot('offer' + n); await h.dump('offer' + n); } await h.press('.ocard'); await h.wait(600); continue; }
    if (await h.vis('#btnChestTake')) { await h.shot('chest'); await h.press('#btnChestTake'); continue; }
    if (await h.vis('#btnResHome, #btnAgain, #btnRetry')) { await h.wait(2500); await h.shot('result'); await h.dump('result'); break; }
    if (i % 25 === 12) await h.shot('f' + i);
  }
  await h.press('#btnResCamp'); await h.wait(1000); await h.shot('camp'); await h.dump('camp');
};
