// Loaded into every browser test by run-browser-tests.js (node --require). The CI machines have no graphics card, so WebKit
// draws 3D many times too slowly: clicks time out, and the games rightly switch to the flat picture in the middle of a test.
// So a test gets one picture from start to end: WebKit looks like a browser without WebGL 2 and draws flat, and the tests
// listed under "webkit3d" in tests/browser-tests.json, which are about the 3D picture, keep 3D (window.G3D_FORCE, the kernel's
// own test switch). Chromium decides by itself, and leaving 3D is tested in tests/3d.browser.cjs.
'use strict';
const Module = require('module'), load = Module._load, done = new WeakSet();
const picture = process.env.WEBKIT_3D === '1' ? () => { window.G3D_FORCE = true; } : () => { Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined, configurable: true }); };
Module._load = function (name) {
  const lib = load.apply(this, arguments);
  if (/(^|[\\/])playwright(-core)?$/.test(name) && lib && lib.webkit && !done.has(lib.webkit)) {
    done.add(lib.webkit);
    const launch = lib.webkit.launch.bind(lib.webkit);
    lib.webkit.launch = async (...options) => {
      const browser = await launch(...options), context = browser.newContext.bind(browser), page = browser.newPage.bind(browser);
      browser.newContext = async (...o) => { const c = await context(...o); await c.addInitScript(picture); return c; };
      browser.newPage = async (...o) => { const p = await page(...o); await p.addInitScript(picture); return p; };
      return browser;
    };
  }
  return lib;
};
