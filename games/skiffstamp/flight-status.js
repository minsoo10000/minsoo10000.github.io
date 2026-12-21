// Presentation only: never forecasts lift, changes flight state, or awards progress.
export function flightGoal(distance,best){
 const isRecord=best>0,target=isRecord?best:500,displayed=Math.floor(distance);
 return{isRecord,target,left:Math.ceil(target-displayed),reached:isRecord?displayed>target:displayed>=target};
}
export function lowAltitudeAdvice(gate){
 // Only an already-open catch window supports an immediate action. Do not
 // promise that a distant ring is reachable from a low, descending flight.
 return gate?.open?['LOW ALTITUDE · ring overlapping: catch now!','낮은 고도 · 고리가 겹쳤어요! 지금 기류를 잡아요.']:['LOW ALTITUDE · gliding toward landing. Catch only when a ring overlaps.','낮은 고도 · 착륙을 향해 활공 중이에요. 고리가 겹칠 때만 잡을 수 있어요.'];
}
