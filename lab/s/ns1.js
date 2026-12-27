module.exports = async ({ open, sleep }) => {
  const p = await open('/games/night-stall/', { v: 'p', wait: 4000 });
  await p.tap('#main', { wait: 3000 }); await p.shot('start'); await p.ui('start');
  for (let i = 0; i < 5; i++) { await sleep(7000); await p.shot('t' + i); } await p.ui('mid');
};
