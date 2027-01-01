module.exports = async h => {
  await h.go('/games/idle-adventure/'); await h.wait(3000); await h.shot('title'); await h.press('#titleGo'); await h.wait(3000); await h.shot('start');
  if ('idle' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
