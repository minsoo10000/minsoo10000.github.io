module.exports = async h => {
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.press('#play'); await h.wait(1000); await h.press('#launch');
  for (let i = 0; i < 100; i++) { await h.wait(2000); if (await h.ev(() => { const r = document.querySelector('#result'); return !!r && r.getClientRects().length > 0 && getComputedStyle(r).visibility !== 'hidden'; })) break; }
  await h.wait(1500); await h.shot('result'); await h.dump('result');
  await h.press('#result button'); await h.wait(1500); await h.shot('after'); await h.dump('after');
};
