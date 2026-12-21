'use strict';
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'src',f),'utf8');
const files=['path.js','economy.js','content.js','daily.js','engine.js','i18n.js','save.js','audio.js','ads.js','art.js','render.js','ui.js'];
function source(){return files.map(read).join('\n').replace(/<\/script/gi,'<\\/script');}
function html(){return read('index.template.html').replace('/*CSS*/',()=>read('style.css')).replace('/*JS*/',source).replace('</body>',()=>read('pages-nav.html')+'</body>');}
function crazygames(out){return require('../../crazygames/cg-build').make({html:read('index.template.html').replace('/*CSS*/',()=>read('style.css')),js:source(),out:out===null?null:out||path.join(root,'dist-cg'),title:'Night Stall Tour'});}
function status(){return '(function(root){const globalThis={};\n'+['path.js','economy.js','content.js','engine.js','save.js'].map(read).join('\n')+'\n'+read('hub-status.js')+'\nroot.NightStatus=NightStatus;if(typeof module!=="undefined")module.exports=NightStatus;})(typeof window!=="undefined"?window:globalThis);\n';}
if(require.main===module){if(process.argv.includes('--crazygames'))crazygames();else {fs.writeFileSync(path.join(root,'index.html'),html());fs.writeFileSync(path.join(root,'../hub/night-status.js'),status());}}
module.exports={html,crazygames,files,status};

