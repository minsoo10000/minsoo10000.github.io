module.exports = async h => {
  const sets = {
    '/games/tower-defense/': ['#btnMap', '#btnShop', '#btnGuide', '#btnSettings'],
    '/games/auto-battle/': ['#btnCamp', '#btnCodex', '#btnDaily', '#btnSettings', '#btnDrill'],
    '/games/bounce-brigade/': ['#btnMap', '#btnShop', '#btnDex', '#btnSettings', '#btnDaily'],
    '/dice-dungeon/': ['#stPlay', '#codexBtn', '#achBtn', '#helpBtn', '#setBtn', 'button[aria-label="Map"]'],
    '/games/idle-adventure/': [],
  };
  for (const [u, list] of Object.entries(sets)) {
    const n = u.split('/').filter(Boolean).pop();
    for (const s of list) { await h.go(u); await h.wait(1500); if (await h.press(s)) { await h.wait(1200); await h.shot(n + s.replace(/\W+/g, '')); } }
  }
  await h.go('/games/'); await h.wait(1500); await h.page.screenshot({ path: 'lab-out/menus-' + h.prof + '-99-hub-full.jpg', fullPage: true, type: 'jpeg', quality: 70 });
  await h.press('#book'); await h.wait(900); await h.shot('hub-book');
};
