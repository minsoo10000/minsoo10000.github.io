module.exports = async h => {
  // lose on purpose: stand still and watch what the game says
  await h.go('/games/tower-defense/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1500); await h.press('#tipSkip'); await h.press('#bSpeed'); await h.press('#bSpeed');
  for (let i = 0; i < 60; i++) { await h.press('#callBtn'); await h.wait(1500); if (await h.vis('#result button, #btnRetry, #over button')) break; if (await h.ev(() => /게임 오버|무너|졌|다시|Try again|fell|lost/i.test((document.querySelector('.screen.on, .overlay.on') || {}).innerText || ''))) break; }
  await h.wait(2500); await h.shot('td-lose'); await h.dump('td-lose');
  await h.go('/dice-dungeon/'); await h.wait(2000); await h.press('#playBtn'); await h.wait(2000); await h.press('#coachSkip');
  for (let i = 0; i < 30; i++) { if (await h.vis('#ov.on #againBtn, #ov.on #reviveBtn, #ov.on #homeBtn')) break; await h.press('#endBtn'); await h.wait(2600); }
  await h.wait(2000); await h.shot('dice-lose'); await h.dump('dice-lose');
  await h.go('/games/auto-battle/'); await h.wait(1500); await h.press('#btnPlay'); await h.wait(1000); await h.press('#btnSpeed');
  for (let i = 0; i < 150; i++) { await h.wait(1500); if (await h.vis('#btnTutOk')) await h.press('#btnTutOk'); if (await h.vis('.ocard')) { await h.press('.ocard'); continue; } if (await h.vis('#btnRetry, #btnResHome, #btnGiveUp')) break; if (i === 10 || i === 40) { await h.press('#btnPause'); await h.wait(800); await h.shot('ember-pause' + i); await h.press('#btnResume'); } if (await h.ev(() => !!document.querySelector('#play .leap, #teach:not([hidden])'))) await h.press('#btnFlare'); }
  await h.wait(2000); await h.shot('ember-end'); await h.dump('ember-end');
};
