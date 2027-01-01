module.exports = async h => { h.page.setDefaultTimeout(120000); await h.go('/games/auto-battle/'); await h.wait(25000); await h.shot('title'); };
