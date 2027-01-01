module.exports = async h => {
  await h.go('/games/night-stall/'); await h.wait(3000); await h.shot('title'); await h.press('#main'); await h.wait(3000); await h.shot('start');
  if ('night' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
