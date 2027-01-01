// turning the phone in the middle of play, and screens of other sizes
const URLS = { dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
module.exports = async ({ open, sleep, arg, ov }) => {
  const p = await open(URLS[arg]);
  const tap = s => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length && !x.disabled); if (e) { e.click(); return true; } return false; }, s).catch(() => false);
  const size = async (w, h, label) => { await p.setViewportSize({ width: w, height: h }); await sleep(900); await p.ff(700); await sleep(400); await p.shot(label, 60); };
  await tap('#playBtn, #btnPlay, #titleGo, #main, #play'); await sleep(900); await p.ff(2500);
  await tap('.coach button, #coachSkip, #btnSkipTip, .tip button, #tipSkip'); await tap('#autoPlace, #bSummon, #btnMain'); await sleep(500); await p.ff(2000);
  await size(390, 664, 'a-portrait'); await size(844, 340, 'b-turned'); await size(390, 664, 'c-back'); await size(768, 954, 'd-tablet'); await size(1024, 698, 'e-tabletwide'); await size(1920, 960, 'f-big'); await size(320, 533, 'g-tiny');
};
