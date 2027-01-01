module.exports = async h => {
  await h.go('/games/idle-adventure/'); await h.wait(2000); await h.press('#titleGo'); await h.wait(2000);
  for (let i = 0; i < 12; i++) { await h.wait(5000); await h.press('#btnMain'); if (i % 3 === 1) await h.shot('run' + i); for (const s of ['[role=dialog] .btn.primary', '[role=dialog] button[data-act=ok]', '.modal button.primary', '.sheet .card button', 'button[data-act=pick]']) if (await h.press(s)) { await h.wait(700); await h.shot('popup' + i); await h.dump('popup' + i); break; } }
  await h.shot('grown'); await h.dump('grown');
  for (const sh of ['party', 'bag', 'map', 'camp', 'home', 'codex']) { await h.press('[data-act=open][data-sheet=' + sh + ']'); await h.wait(1200); await h.shot(sh); await h.dump(sh); await h.press('[data-act=close]'); await h.wait(500); }
  await h.press('[data-act=hero][data-id=bori]'); await h.wait(900); await h.shot('hero'); await h.dump('hero'); await h.press('[data-act=close]'); await h.wait(500);
  await h.press('#btnSettings'); await h.wait(900); await h.shot('settings'); await h.dump('settings');
};
