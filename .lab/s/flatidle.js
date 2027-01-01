module.exports = async h => { await h.go('/games/idle-adventure/'); await h.wait(3000); await h.shot('idle-title'); };
