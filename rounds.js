// Opponents use balanced ratings and the same 17 positions as the draft.
const playoffs=(()=>{
 const rounds=['Wild Card','Divisional','Conference Championship','Super Bowl'];
 const tiers=['T1','T2','T3','T4'];
 const afc=new Set(['NYJ','KC','IND','MIA','PIT','OAK','DEN','BAL','NE']);
 const other=c=>c==='AFC'?'NFC':'AFC';
 const strength=y=>{
  const t=pool[y],grade=p=>p.plans?.[1]??p.o;
  const best=pos=>t.players.filter(p=>p.p===pos).sort((a,b)=>grade(b)-grade(a));
  const [qb]=best('QB'),[rb,...backs]=best('RB'),[wr1,wr2,...wide]=best('WR'),[te,...ends]=best('TE');
  const flex=[...backs,...wide,...ends].sort((a,b)=>grade(b)-grade(a))[0];
  const lineup=[qb,rb,wr1,wr2,te,flex,best('OL')[0],best('DL')[0],...best('LB').slice(0,3),...best('CB').slice(0,2),best('FS')[0],best('SS')[0],best('K')[0],best('P')[0]];
  const sum=(list,w)=>list.reduce((s,p,i)=>s+grade(p)*w[i],0);
  const off=sum(lineup.slice(0,7),weights[1]),def=sum(lineup.slice(7,15),defenseWeights);
  const power=(47*(off+def)+400*grade(lineup[15])+200*grade(lineup[16]))/10000;
  return {y,team:t.team,conference:afc.has(t.fr)?'AFC':'NFC',power,off:off/100,def:def/100,lineup};
 };
 const teams=Object.fromEntries(years.map(y=>[y,strength(y)]));
 const groups={};
 for(const c of ['AFC','NFC']){
  const ranked=Object.values(teams).filter(t=>t.conference===c).sort((a,b)=>a.power-b.power||a.y-b.y);
  groups[c]=tiers.map(()=>[]);
  ranked.forEach((t,i)=>{t.tier=Math.floor(i*4/ranked.length);groups[c][t.tier].push(t.y)});
 }
 // Rows represent the prior tier. Entries are relative weights, not win odds.
 const paths=[
 [[60,30,10,0]],
 [[25,50,20,5],[0,50,40,10],[0,0,60,40]],
 [[0,40,50,10],[0,20,50,30],[0,0,50,50],[0,0,0,100]],
 [null,[0,0,1,2],[0,0,1,8],[0,0,0,1]]
 ];
 function draw(conf,random=Math.random){
  let previous=0;
  const series=[];
  for(let i=0;i<4;i++){
   const weights=paths[i][previous];
   let n=random()*weights.reduce((a,b)=>a+b,0);
   previous=weights.findIndex(w=>(n-=w)<0);
   const choices=groups[i===3?other(conf):conf][previous].filter(y=>!series.includes(y));
   series.push(choices[Math.floor(random()*choices.length)]);
  }
  return series
 }
 // 17 different champions, 11 from your conference and 6 from the other.
 // Playoff opponents are held back so the bracket never repeats the schedule.
 function schedule(conf,skip=[],random=Math.random){
  const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list};
  const from=(c,n)=>shuffle(years.filter(y=>teams[y].conference===c&&!skip.includes(y))).slice(0,n);
  return shuffle([...from(conf,11),...from(other(conf),6)])
 }
 return {rounds,tiers,groups,teams,paths,draw,other,schedule}
})();
function routeCard(series){
 return '<div class="bracket">'+series.map((y,i)=>{
 const t=playoffs.teams[y];
 return `<div class="fixture t${t.tier+1}"><img src="helmets/${pool[y].helmet}.webp" alt=""><div><small>${t.conference} · ${playoffs.rounds[i]}</small><strong>${y} ${t.team}</strong></div><div class="power"><small>TIER ${t.tier+1}</small>${t.power.toFixed(2)}</div></div>`
 }).join('')+'</div>'
}
