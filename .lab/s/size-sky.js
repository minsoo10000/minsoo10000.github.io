module.exports = async h => {
  await h.go('/games/skiffstamp/'); await h.wait(3000); await h.shot('title'); await h.press('#play'); await h.wait(3000); await h.shot('start');
  if ('sky' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
