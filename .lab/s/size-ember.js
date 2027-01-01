module.exports = async h => {
  await h.go('/games/auto-battle/'); await h.wait(3000); await h.shot('title'); await h.press('#btnPlay'); await h.wait(3000); await h.shot('start');
  if ('ember' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
