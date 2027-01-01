module.exports = async h => {
  await h.go('/games/tower-defense/'); await h.wait(3000); await h.shot('title'); await h.press('#btnPlay'); await h.wait(3000); await h.shot('start');
  if ('tower-defense' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
