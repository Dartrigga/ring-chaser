// Builds a saved run from a finished game and turns saved runs into statistics. No network or page access.
const records=(()=>{
 const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
 const grade=(p,s)=>p.plans?.[p.defense?s.def:s.strategy]??p.o;
 function overall(s){
  let sum=0;
  slots.forEach((k,i)=>{sum+=(i<7?.47*weights[s.strategy][i]:i<15?.47*defenseWeights[i-7]:i===15?4:2)*grade(s.roster[k].p,s)});
  return Math.min(99,Math.round(sum/100))
 }
 const everyone=y=>pool[y].players.concat(pool[y].legacy||[]);
 const picks=s=>slots.map(k=>{const {y,p}=s.roster[k];return [+y,everyone(y).findIndex(q=>q.n===p.n&&q.p===p.p)]});
 // One game is [round, opponent, points for, points against]. Round -1 is the regular season.
 // An opponent is a season such as 1985, @username for a profile, or ?name for a guest.
 function make(mode,squad,games,vs=[]){
  const won=games.filter(g=>g[2]>g[3]),sum=i=>games.reduce((n,g)=>n+g[i],0);
  return {mode,conf:squad.conf==='NFC'?'NFC':'AFC',ovr:overall(squad),wins:won.length,losses:games.length-won.length,
   title:won.some(g=>g[0]===3),pf:sum(2),pa:sum(3),vs,data:JSON.stringify({g:games,p:picks(squad)})}
 }
 const seasonGamesOf=career=>(career.season?.scores||[]).map((s,i)=>[-1,+career.season.schedule[i],s[0],s[1]]);
 // Null until the run is over. A 20–0 season that ended early only counts once the player moves on.
 function solo(squad,career,season,leaving=false){
  if(!squad||!career)return null;
  const games=season?seasonGamesOf(career):[],scores=career.scores||[];
  scores.forEach((s,r)=>{if(s)games.push([r,+squad.series[r],s[0],s[1]])});
  const r=season?seasonRecord(career):null,title=scores[3]&&scores[3][0]>scores[3][1];
  if(!(career.loss||title||season&&r.losses&&(leaving||r.games===17))||!games.length)return null;
  return make(season?'season':'playoffs',squad,games)
 }
 // Saving must never get in the way of the game, so every failure ends here.
 async function saveSolo(squad,career,season,leaving){
  try{return !!career?.id&&!!cloud.account()&&await cloud.save(career.id,solo(squad,career,season,leaving))}catch{return false}
 }
 // The room view plus my own roster. Null until I have lost or won it all.
 function fromRoom(view,meId,squad,seen){
  const me=view.players.find(p=>p.id===meId);if(!me?.user||me.out||view.phase!=='play'||!view.run)return null;
  const who=t=>view.field[t.conf][t.seed],games=[];let over=false;
  view.rounds.forEach((round,r)=>round.forEach(g=>{
   const side=who(g.a).id===meId?0:who(g.b).id===meId?1:-1;if(side<0||!seen(r))return;
   const foe=who(side?g.a:g.b),p=foe.id&&view.players.find(q=>q.id===foe.id),s=side?[g.score[1],g.score[0]]:g.score;
   games.push([r,p?(p.user?'@'+p.user.toLowerCase():'?'+p.name):+foe.y,s[0],s[1]]);
   if(s[0]<s[1]||r===3)over=true
  }));
  if(!over)return null;
  const vs=view.players.filter(p=>p.user&&p.id!==meId&&!p.out).map(p=>p.user.toLowerCase());
  return make('friends',squad,games,vs)
 }
 // ---- Reading saved runs back ------------------------------------------
 // Anything another player saved is untrusted, so rebuild it from known-good parts.
 function open(run){
  let d;try{d=JSON.parse(run.data)}catch{return null}
  if(!d||!Array.isArray(d.g)||!Array.isArray(d.p))return null;
  const score=n=>Number.isInteger(n)&&n>=0&&n<200;
  const games=d.g.slice(0,20).filter(g=>Array.isArray(g)&&[-1,0,1,2,3].includes(g[0])&&score(g[2])&&score(g[3])&&
   (Number.isInteger(g[1])?Object.hasOwn(pool,g[1]):/^@[a-z0-9_]{3,16}$/.test(g[1])||typeof g[1]==='string'&&g[1][0]==='?')).map(g=>({r:g[0],foe:g[1],f:g[2],a:g[3],won:g[2]>g[3]}));
  const team=d.p.slice(0,17).map(x=>Array.isArray(x)&&Object.hasOwn(pool,x[0])?{y:String(x[0]),p:everyone(x[0])[x[1]]}:null).filter(x=>x?.p);
  const playoff=games.filter(g=>g.r>=0);
  return {id:run.id,at:run.at||0,mode:['season','friends'].includes(run.mode)?run.mode:'playoffs',conf:run.conf==='NFC'?'NFC':'AFC',ovr:Math.min(99,Math.max(0,+run.ovr||0)),
   vs:(Array.isArray(run.vs)?run.vs:[]).filter(n=>/^[a-z0-9_]{3,16}$/.test(n)),games,team,playoff,
   title:playoff.some(g=>g.r===3&&g.won),depth:playoff.length?Math.max(...playoff.map(g=>g.r+(g.won?1:0))):-1,
   wins:games.filter(g=>g.won).length,losses:games.filter(g=>!g.won).length}
 }
 function streaks(list){let best=0,now=0;for(const w of list){now=w?now+1:0;best=Math.max(best,now)}return {best,now}}
 function summary(saved){
  const runs=saved.map(open).filter(Boolean).sort((a,b)=>a.at-b.at),games=runs.flatMap(r=>r.games.map(g=>({...g,run:r})));
  const post=games.filter(g=>g.r>=0),margin=g=>g.f-g.a,wins=games.filter(g=>g.won),losses=games.filter(g=>!g.won);
  const top=(list,f)=>list.reduce((b,g)=>!b||f(g)>f(b)?g:b,null),sum=(l,k)=>l.reduce((n,g)=>n+g[k],0);
  const people=new Map(),teams=new Map(),foes=new Map();
  for(const r of runs)for(const {y,p} of r.team){
   const line=['OL','DL'].includes(p.p);
   if(!line){
    const key=pickKey(y,p),e=people.get(key)||{name:p.n,pos:p.p,picks:0,titles:0,w:0,l:0,years:new Set()};
    e.picks++;e.w+=r.wins;e.l+=r.losses;if(r.title)e.titles++;e.years.add(y);people.set(key,e)
   }
   const t=teams.get(y)||{y,picks:0};t.picks++;teams.set(y,t)
  }
  for(const g of games)if(typeof g.foe==='number'){const e=foes.get(g.foe)||{y:g.foe,w:0,l:0};g.won?e.w++:e.l++;foes.set(g.foe,e)}
  const modes=Object.fromEntries(['playoffs','season','friends'].map(m=>{const l=runs.filter(r=>r.mode===m);return [m,{runs:l.length,titles:l.filter(r=>r.title).length,w:sum(l,'wins'),l:sum(l,'losses')}]}));
  const season=runs.filter(r=>r.mode==='season');
  return {runs,count:runs.length,titles:runs.filter(r=>r.title).length,finals:runs.filter(r=>r.depth>=3).length,
   w:wins.length,l:losses.length,pw:post.filter(g=>g.won).length,pl:post.filter(g=>!g.won).length,
   pf:games.length?sum(games,'f')/games.length:0,pa:games.length?sum(games,'a')/games.length:0,
   streak:streaks(games.map(g=>g.won)),rings:streaks(runs.map(r=>r.title)),
   biggest:top(wins,margin),closest:top(losses,margin),high:top(games,g=>g.f),
   best:top(runs,r=>r.ovr),bestSeason:top(season,r=>r.wins*100-r.losses),perfect:season.filter(r=>r.wins===20&&!r.losses).length,
   exits:[0,1,2,3,4].map(d=>runs.filter(r=>r.depth===d).length),modes,
   conf:Object.fromEntries(['AFC','NFC'].map(c=>[c,{runs:runs.filter(r=>r.conf===c).length,titles:runs.filter(r=>r.conf===c&&r.title).length}])),
   people:[...people.values()].map(e=>({...e,years:[...e.years].sort()})).sort((a,b)=>b.picks-a.picks||b.titles-a.titles||b.w-a.w||a.name.localeCompare(b.name)),
   teams:[...teams.values()].sort((a,b)=>b.picks-a.picks||b.y-a.y),
   nemesis:[...foes.values()].filter(e=>e.l).sort((a,b)=>b.l-a.l||a.w-b.w||b.y-a.y)[0]||null}
 }
 // Both players' saved runs must agree on a game before it counts.
 function versus(mine,theirs,me,them){
  const a=new Map(mine.map(open).filter(r=>r?.mode==='friends'&&r.vs.includes(them)).map(r=>[r.id,r]));
  const b=new Map(theirs.map(open).filter(r=>r?.mode==='friends'&&r.vs.includes(me)).map(r=>[r.id,r]));
  const out={w:0,l:0,pf:0,pa:0,games:[],rooms:0,further:0,behind:0,even:0,waiting:0};
  for(const [id,r] of a){
   const o=b.get(id);if(!o){out.waiting++;continue}
   out.rooms++;r.depth>o.depth?out.further++:r.depth<o.depth?out.behind++:out.even++;
   for(const g of r.games)if(g.foe==='@'+them&&o.games.some(h=>h.foe==='@'+me&&h.r===g.r&&h.f===g.a&&h.a===g.f)){
    g.won?out.w++:out.l++;out.pf+=g.f;out.pa+=g.a;out.games.push({...g,at:r.at})
   }
  }
  out.games.sort((x,y)=>y.at-x.at);return out
 }
 const opponents=saved=>{const m=new Map();for(const r of saved.map(open))if(r)for(const n of r.vs)m.set(n,(m.get(n)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
 return {id,overall,make,solo,saveSolo,fromRoom,open,summary,versus,opponents}
})();
