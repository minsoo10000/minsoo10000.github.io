module.exports = async h => {
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.press('#play'); await h.wait(1000); await h.press('#launch'); await h.wait(3000);
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.shot('resume-title');
  await h.press('#play'); await h.wait(1500); await h.shot('resumed');
  for (let i = 0; i < 60; i++) { await h.wait(2000); if (await h.vis('#result button')) break; if (await h.vis('#gifts button')) await h.press('#gifts button'); }
  await h.wait(1500); await h.shot('result'); await h.dump('result');
  await h.press('#result button'); await h.wait(1500); await h.shot('after'); await h.dump('after');
  await h.go('/games/skiffstamp/'); await h.wait(1500); await h.shot('title2'); await h.press('#book'); await h.wait(1200); await h.shot('book'); await h.dump('book');
};
