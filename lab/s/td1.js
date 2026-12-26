module.exports = async ({ open, sleep, arg }) => {
  const p = await open('/games/tower-defense/', { v: 'p', wait: 4000 });
  await p.tap('#btnPlay', { wait: 4000 }); await p.shot('start'); await p.ui('start');
  for (let i = 0; i < 5; i++) { await sleep(5000); await p.shot('t' + i); }
  await p.ui('mid');
};
