module.exports = async ({ open, sleep }) => {
  const p = await open('/dice-dungeon/', { v: 'p', wait: 4000 });
  await p.tap('#playBtn', { wait: 4000 }); await p.shot('start'); await p.ui('start');
  await sleep(3000); await p.shot('t1'); await p.ui('t1');
};
