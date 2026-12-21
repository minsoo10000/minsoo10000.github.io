import {say} from './i18n.js';
// Retired boat checkpoints remain stored/exportable; only the current flight game is launched.
document.documentElement.lang=say('en','ko');
document.getElementById('hangar-title').textContent=say('A little farther.','조금 더 멀리.');
document.getElementById('hangar-controls').textContent=say('Pull the aircraft down-left, then release. Keyboard controls and pause are available in flight.','비행기를 왼쪽 아래로 당겼다가 놓으세요. 비행 화면에서 키보드 조준과 일시정지를 사용할 수 있어요.');
document.getElementById('hangar-note').textContent=say('LOCAL FLIGHT SAVES · NO ADS','비행 진행은 기기에 저장돼요 · 광고 없음');
try { const a=document.getElementById('gamebox-back');if(window.top===window.self&&!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone&&/^(localhost|127\.0\.0\.1|minsoo10000\.github\.io)$/.test(location.hostname)){a.hidden=false;a.lastElementChild.textContent=say('Game Box','게임 상자');} }catch{}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
