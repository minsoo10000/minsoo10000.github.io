'use strict';
// A clipped recipe is not painted under its sibling Next button. Real exposed overlap must still fail.
const A = require('node:assert/strict'), pw = require(process.env.PLAYWRIGHT_PATH || 'playwright-core'), audit = require('./screen-audit.js');
(async () => {
  for (const engine of (process.env.BROWSERS || 'chromium,webkit').split(',')) {
    const b = await pw[engine].launch({ headless:true });
    try {
      const p = await b.newPage({ viewport:{ width:390, height:844 } });
      await p.setContent('<style>body{margin:0}#rail{position:absolute;left:0;top:40px;width:210px;height:50px;overflow:hidden}#recipe{position:absolute;left:130px;top:0;width:140px;height:44px;background:#234;border:0}#next{position:absolute;left:220px;top:40px;width:44px;height:44px;border:0;background:#678;color:white;font:12px Arial;z-index:2}</style><div id="rail"><button id="recipe" aria-label="Recipe"></button></div><button id="next">Next</button>');
      A.deepEqual(await p.evaluate(audit), [], 'a fully clipped sibling cannot cover Next');
      await p.evaluate(() => { document.getElementById('rail').style.overflow='visible'; });
      A.ok((await p.evaluate(audit)).some(x => x.includes('lies on a button #next') && x.includes('#recipe')), 'an actually exposed sibling overlap is detected');
      await p.evaluate(() => { const r=document.getElementById('rail');r.style.overflow='hidden';r.style.width='240px'; });
      A.ok((await p.evaluate(audit)).some(x => x.includes('lies on a button #next') && x.includes('#recipe')), 'partly exposed overlap is still detected');
      await p.evaluate(() => { document.getElementById('rail').style.width='210px'; });
      A.deepEqual(await p.evaluate(audit), [], 'clipping again restores a genuinely clear label');
      await p.setContent('<style>body{margin:0;font:16px Arial}button{width:120px;overflow-wrap:anywhere}</style><button>Continue</button>'); A.deepEqual(await p.evaluate(audit), [], 'a whole word is no fault');
      await p.evaluate(() => { document.querySelector('button').style.width = '58px'; }); A.ok((await p.evaluate(audit)).some(x => x.startsWith('broken word')), 'a word broken inside its button is detected');
      console.log('PASS clipped buttons negative/positive/partial/restored', engine);
    } finally { await b.close(); }
  }
})().catch(e => { console.error(e); process.exitCode=1; });
