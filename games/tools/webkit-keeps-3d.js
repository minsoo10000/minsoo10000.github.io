// Loaded into every browser test by run-browser-tests.js (node --require). The CI machines have no graphics card, so WebKit
// draws 3D far too slowly and the games would rightly switch to the flat picture in the middle of a test. A test must not
// change pictures halfway: in WebKit the 3D layer is told to stay (window.G3D_FORCE, the kernel's own test switch).
// A test that asks for ?flat still gets the flat picture, and leaving 3D is tested in tests/3d.browser.cjs (Chromium).
'use strict';
const Module = require('module'), load = Module._load, done = new WeakSet();
const stay = () => { window.G3D_FORCE = true; };
Module._load = function (name) {
  const lib = load.apply(this, arguments);
  if (/(^|[\\/])playwright(-core)?$/.test(name) && lib && lib.webkit && !done.has(lib.webkit)) {
    done.add(lib.webkit);
    const launch = lib.webkit.launch.bind(lib.webkit);
    lib.webkit.launch = async (...options) => {
      const browser = await launch(...options), context = browser.newContext.bind(browser), page = browser.newPage.bind(browser);
      browser.newContext = async (...o) => { const c = await context(...o); await c.addInitScript(stay); return c; };
      browser.newPage = async (...o) => { const p = await page(...o); await p.addInitScript(stay); return p; };
      return browser;
    };
  }
  return lib;
};
