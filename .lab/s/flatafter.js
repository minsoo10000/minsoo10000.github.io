module.exports = async h => {
  await h.go('/games/auto-battle/'); await h.wait(3000); await h.shot('ember-title');
  await h.press('#btnPlay'); await h.wait(700); await h.shot('ember-banner');
  await h.go('/games/night-stall/'); await h.wait(3000); await h.shot('night-title');
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.press('#play'); await h.wait(800); await h.press('#launch'); await h.wait(2500);
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.shot('sky-saved-title');
};
