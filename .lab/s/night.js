module.exports = async h => {
  await h.go('/games/night-stall/'); await h.wait(3000); await h.shot('title'); await h.dump('title');
  if ('#main') { await h.tap('#main'); await h.wait(2500); await h.shot('start'); await h.dump('start'); await h.wait(6000); await h.shot('later'); await h.dump('later'); }
};
