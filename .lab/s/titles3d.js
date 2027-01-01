module.exports = async h => {
  for (const u of ['/games/tower-defense/', '/games/idle-adventure/', '/games/auto-battle/', '/games/bounce-brigade/', '/games/night-stall/', '/dice-dungeon/']) { await h.go(u); await h.wait(9000); await h.shot(u.split('/').filter(Boolean).pop()); }
};
