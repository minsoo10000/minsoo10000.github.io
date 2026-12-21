'use strict';
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
const files=['path.js','economy.js','content.js','daily.js','engine.js','i18n.js','save.js','audio.js','ads.js','art.js','render.js','ui.js'];
function source(){return files.map(read).join('\n').replace(/<\/script/gi,'<\\/script');}
function html(){return read('index.template.html').replace('/*CSS*/',()=>read('style.css')).replace('/*JS*/',source).replace('</body>',()=>read('pages-nav.html')+'</body>');}
function crazygames(out){return require('../../crazygames/cg-build').make({html:read('index.template.html').replace('/*CSS*/',()=>read('style.css')),js:source(),out:out===null?null:out||path.join(root,'dist-cg'),title:'Night Stall Tour'});}
if(require.main===module){if(process.argv.includes('--crazygames'))crazygames();else fs.writeFileSync(path.join(root,'index.html'),html());}
module.exports={html,crazygames,files};

