module.exports = async h => {
  await h.go('/games/bounce-brigade/'); await h.wait(3000); await h.shot('title'); await h.press('#btnPlay'); await h.wait(3000); await h.shot('start');
  if ('bounce' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
