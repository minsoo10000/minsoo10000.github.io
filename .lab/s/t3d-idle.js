module.exports = async h => { h.page.setDefaultTimeout(120000); await h.go('/games/idle-adventure/'); await h.wait(25000); await h.shot('title'); };
