'use strict';
// gift.js and 3d/ are shared by the games: they live beside them and are copied into the page
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(f==='gift.js'||f.startsWith('3d/')?path.join(root,'..',f):path.join(root,'src',f),'utf8');
const files=['gift.js','path.js','economy.js','content.js','daily.js','service-flow.js','engine.js','i18n.js','save.js','audio.js','ads.js','art.js','3d/load.js','3d/props.js','market3d.js','stage.js','render.js','desk.js','ui.js'];
function source(){return files.map(read).join('\n').replace(/<\/script/gi,'<\\/script');}
function html(){return read('index.template.html').replace('/*CSS*/',()=>read('style.css')).replace('/*JS*/',source).replace('</body>',()=>read('pages-nav.html')+'</body>');}
const CG_OUT=process.env.CG_OUT||(fs.existsSync('/mnt/project-files/crazygames')?'/mnt/project-files/crazygames/night-stall':path.join(root,'dist-cg'));
function crazygames(out){return require('../../crazygames/cg-build').make({html:read('index.template.html').replace('/*CSS*/',()=>read('style.css')),js:source(),out:out===null?null:out||CG_OUT,title:'Night Stall Tour',kernel:read('3d/g3d.js'),autoStart:{keys:['nst.director.save','nst.management.save','nst.save'],click:'#main'},css:'@media(min-width:1500px) and (min-height:860px){#panel{zoom:1.35}}',inline:{'../music.js':fs.readFileSync(path.join(root,'../music.js'),'utf8')}});}
function status(){return '(function(root){const globalThis={};\n'+['path.js','economy.js','content.js','service-flow.js','engine.js','save.js'].map(read).join('\n')+'\n'+read('hub-status.js')+'\nroot.NightStatus=NightStatus;if(typeof module!=="undefined")module.exports=NightStatus;})(typeof window!=="undefined"?window:globalThis);\n';}
if(require.main===module){if(process.argv.includes('--crazygames')){const h=crazygames();console.log('wrote',path.join(CG_OUT,'index.html'),(Buffer.byteLength(h)/1024).toFixed(1)+' KB');}else {fs.writeFileSync(path.join(root,'index.html'),html());fs.writeFileSync(path.join(root,'../hub/night-status.js'),status());}}
module.exports={html,crazygames,files,status};

