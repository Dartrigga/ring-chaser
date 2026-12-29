// Rule 'season' is V5.5A form with no playoff rating bonus for the opponent.
// Independent form streams, separate from the game RNG. Zero average triangular draws.
function playoffGame(draft,season,o,d,seed,detail=true,round=-1,rule="5.5A"){
 let x=(seed^0x8d317a42)>>>0;
 function roll(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const start=roll()<.5?0:1;
 function f(){x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
 function adjust(team,bonus=0){
  const shared=[4*(f()-f()),4*(f()-f()),0];
  return team.map((p,i)=>{
   const delta=bonus+(round<0&&rule!=='season'?1:1.15)*(shared[i<7?0:i<15?1:2]+(i===0?10:7)*(f()-f()));
   const q={...p,o:p.o+delta};
   if(p.plans)q.plans=p.plans.map(v=>v+delta);
   if(i===6||i===7)q.s=p.s.map((a,j)=>j<2?[a[0],a[1]+delta]:a);
   return q
  })
 }
 const hist=profiles[season];
 return football([adjust(draft),adjust(playoffs.teams[season].lineup,round<0?0:(rule==='5.4A'?[0,1,3,4]:[3,4,6,7])[round])],[o,hist.o],[d,hist.d],roll,start,detail,.80)
}
