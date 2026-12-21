// Read-only status; deliberately independent of the Hub backup/import allowlist.
const NightStatus={best(get){try{if(this.inspect(get)!=='localFound')return 0;const raw=get('nst.director.save')??get('nst.management.save')??get('nst.save');const s=JSON.parse(raw);return globalThis.NSTSave.valid(s,globalThis.NSTEngine.restore)&&Number.isSafeInteger(s.stats.maxReached)&&s.stats.maxReached>0?s.stats.maxReached:0;}catch{return 0;}},inspect(get){
 try {
  const current=get('nst.director.save');
  const primary=current??get('nst.management.save')??get('nst.save');
  if(primary==null)return 'localNone';
  if(!primary)return 'localUnavailable';
  if(primary.length>1000000)return 'localUnavailable';
  const value=JSON.parse(primary);
  if(value&&value.v!=null&&![0,1].includes(value.v))return 'localUnavailable';
  const adapted={getItem(k){if(k==='nst.save')return primary;const suffix=k.slice('nst.save'.length);return get('nst.director.save'+suffix)??(current==null?(get('nst.management.save'+suffix)??get(k)):null);}};
  const s=globalThis.NSTSave.read(adapted,globalThis.NSTEngine.restore);
  if(s.blocked)return 'localUnavailable';
  const progress=s.tour||s.pending||s.dailyPending||s.stats.nights>0||s.stats.best>0||s.stats.maxReached>0||s.stars?.some(n=>n>0)||s.daily?.completed?.length||s.daily?.claimed?.length||s.meta?.shards>0||Object.values(s.meta?.lv||{}).some(n=>n>0);
  return progress?'localFound':'localNone';
 }catch{return 'localUnavailable';}
}};
