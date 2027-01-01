module.exports = async h => {
  await h.go('/dice-dungeon/'); await h.wait(3000); await h.shot('title'); await h.press('#playBtn'); await h.wait(3000); await h.shot('start');
  if ('dice' === 'sky') { await h.press('#launch'); await h.wait(2500); await h.shot('fly'); }
};
