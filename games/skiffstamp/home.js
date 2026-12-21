import {say} from './i18n.js';
// Retired boat checkpoints remain stored/exportable; only the current flight game is launched.
document.documentElement.lang=say('en','ko');
document.title=say('Moonlight Airmail · Distance Flight','달빛 우편선 · 비행기 멀리 날리기');
document.querySelector('meta[name="description"]').content=say('Pull, release and catch golden wind gates. Upgrade your aircraft and chase your best flight distance.','비행기를 당겨 날리고 황금 기류 고리를 잡아요. 기체를 업그레이드해 더 먼 비행 기록에 도전하세요.');
document.getElementById('hangar-title').textContent=say('A little farther.','조금 더 멀리.');
document.getElementById('hangar-controls').textContent=say('Pull the aircraft down-left, then release. Catch a golden ring when it overlaps the plane. Space also catches; P pauses.','비행기를 왼쪽 아래로 당겼다가 놓으세요. 황금 고리가 비행기에 겹치면 기류 잡기! 스페이스로도 잡고 P로 쉬어요.');
document.getElementById('hangar-note').textContent=say('LOCAL FLIGHT SAVES · NO ADS','비행 진행은 기기에 저장돼요 · 광고 없음');
try { const a=document.getElementById('gamebox-back');if(window.top===window.self&&!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone&&/^(localhost|127\.0\.0\.1|minsoo10000\.github\.io)$/.test(location.hostname)){a.hidden=false;a.lastElementChild.textContent=say('Game Box','게임 상자');} }catch{}
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
