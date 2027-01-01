module.exports = async h => {
  await h.go('/games/bounce-brigade/'); await h.wait(3000); await h.shot('title'); await h.dump('title');
  if ('#btnPlay') { await h.tap('#btnPlay'); await h.wait(2500); await h.shot('start'); await h.dump('start'); await h.wait(6000); await h.shot('later'); await h.dump('later'); }
};
