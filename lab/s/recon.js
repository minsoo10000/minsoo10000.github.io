// title screen of one game as a first-time visitor: picture + what can be pressed
module.exports = async ({ open, sleep, arg }) => {
  const urls = { hub: '/games/', dd: '/dice-dungeon/', td: '/games/tower-defense/', ia: '/games/idle-adventure/', ab: '/games/auto-battle/', bb: '/games/bounce-brigade/', ns: '/games/night-stall/', sk: '/games/skiffstamp/' };
  const p = await open(urls[arg], { wait: 4000 });
  await p.shot('title'); await p.ui('title');
};
