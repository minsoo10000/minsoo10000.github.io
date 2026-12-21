export const KO=(()=>{try{return (localStorage.getItem('gamebox:lang')||navigator.language||'en').toLowerCase().startsWith('ko')}catch{return (navigator.language||'en').startsWith('ko')}})();
export const say=(en,ko)=>KO?ko:en;
export function localize(){
 document.documentElement.lang=KO?'ko':'en';document.title=say('Moonlight Airmail · Distance Flight','달빛 우편선 · 비행기 멀리 날리기');
 const map={sound:['Sound off','소리 끔'],pause:['Pause','일시정지'],play:['Begin the voyage →','항해 시작 →'],resume:['Continue voyage','항해 이어하기'],'resume-daily':['Continue daily','일일 항로 이어하기'],how:['Controls','조작법'],restart:['Restart chart','항로 다시 시작'],'next-label':['NEXT DISCOVERY','다음 목적지'],'n-deliveries':['DELIVERIES','배달'],'n-score':['SCORE','점수'],'n-hull':['HULL','남은 기회'],'daily-title':["Today's tide chart",'오늘의 조류 지도'],'home-eyebrow':['A ONE-GESTURE NIGHT VOYAGE','당겨서 떠나는 달빛 항해'],'home-pitch':['Pull back your mailboat. Glide through the tide. Choose a safe crossing or a postmark detour.','우편선을 뒤로 당겼다가 놓으세요. 안전하게 건널지, 우표를 거쳐 보너스를 얻을지 선택해요.'],'home-note':['NO ADS · LOCAL SAVES ONLY','광고 없음 · 이 기기에만 저장'],'collection':['Route-book collection','항로 수집 기록']};
 for(const [id,pair]of Object.entries(map)){const e=document.getElementById(id);if(e)e.textContent=say(...pair)}
 document.querySelector('#home h1').innerHTML=say('Carry a little<br><em>light.</em>','작은 빛을<br><em>전해요.</em>');
 document.getElementById('scene').setAttribute('aria-label',say('Pull back from the boat and release. Arrow keys aim, Space launches, P pauses.','배를 뒤로 당겼다가 놓으세요. 방향키로 조준, 스페이스로 발사, P로 일시정지해요.'));
 document.getElementById('brand').setAttribute('aria-label',say('Moonlight Airmail home','달빛 우편선 처음 화면'));
 document.getElementById('pause').setAttribute('aria-label',say('Pause game','게임 일시정지'));
}
