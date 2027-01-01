module.exports = async ({ open, sleep, arg, ov }) => {
  const url = arg === 'dd' ? '/dice-dungeon/' : arg === 'hub' ? '/games/' : '/games/' + arg + '/';
  const p = await open(url); await p.shot('title'); await p.ui('title');
};
