module.exports = async ({ open, sleep }) => {
  const p = await open('/games/idle-adventure/', { v: 'p', wait: 4000 });
  await p.tap('#titleGo', { wait: 4000 }); await p.shot('start'); await p.ui('start');
  for (let i = 0; i < 4; i++) { await sleep(8000); await p.shot('t' + i); }
  await p.ui('mid');
};
