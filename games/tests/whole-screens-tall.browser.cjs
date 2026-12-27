'use strict';
// The same everyday screens in the two windows that joined in round 17: a tall phone without the browser's bars, and a low upright tablet.
// A file of its own, so that neither run comes near the runner's time limit.
process.env.SCREENS = 'tall';
require('./whole-screens.browser.cjs');
