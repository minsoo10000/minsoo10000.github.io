module.exports = async h => {
  await h.go('/games/skiffstamp/'); await h.wait(3000); await h.shot('title'); await h.dump('title');
  if ('#play') { await h.tap('#play'); await h.wait(2500); await h.shot('start'); await h.dump('start'); await h.wait(6000); await h.shot('later'); await h.dump('later'); }
};
