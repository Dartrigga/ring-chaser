// Host-side rules for Play with Friends. No network or page access, so it can be tested alone.
const room=(()=>{
 const limit=12,confs=['AFC','NFC'];
 // CPU strength by seed. A player seeded 2–7 meets T1/T2/T3 in the Wild Card about as often as in Playoffs.
 const seedTier=[null,3,2,1,1,0,0,0];
 const shuffle=(a,r)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const create=code=>({code,draft:0,phase:'lobby',next:1,players:[],field:null,rounds:[]});
 const player=(s,id)=>s.players.find(p=>p.id===id);
 // Two players never share a name. The second Sam becomes Sam 2.
 function unique(s,base,self){
  let label=base,n=2;
  while(s.players.some(p=>p!==self&&p.name.toLowerCase()===label.toLowerCase()))label=base.slice(0,21)+' '+n++;
  return label
 }
 function rename(s,id,name){
  const p=player(s,id);
  if(!p||p.user||s.phase!=='lobby'||typeof name!=='string'||!name.trim())return false;
  p.name=unique(s,squadName({teamName:name}),p);p.named=true;return true
 }
 // A profile name replaces the typed name. One profile can only hold one spot.
 function setUser(s,id,user){
  const p=player(s,id);if(!p||s.phase!=='lobby')return false;
  const ok=typeof user==='string'&&/^[A-Za-z0-9_]{3,16}$/.test(user)&&!s.players.some(q=>q!==p&&q.user?.toLowerCase()===user.toLowerCase())?user:null;
  if((p.user||null)===ok)return false;
  p.user=ok;if(ok){p.name=unique(s,ok,p);p.named=true}
  return true
 }
 function join(s,secret,name){
  const old=s.players.find(p=>p.secret===secret);
  if(old)return {id:old.id};
  if(typeof secret!=='string'||secret.length<12)return {error:'Could not join. Try again.'};
  if(s.phase!=='lobby')return {error:'That room already started its draft.'};
  if(s.players.length>=limit)return {error:'That room is full.'};
  const named=!!String(name||'').trim(),label=unique(s,named?squadName({teamName:name}):'Player '+s.next);
  const id='p'+s.next++;
  s.players.push({id,secret,name:label,named,up:false});
  return {id}
 }
 function leave(s,id){
  if(s.phase==='lobby')s.players=s.players.filter(p=>p.id!==id);
  // Leaving mid-draft returns that player's picks to the pool.
  const p=player(s,id);if(p&&s.phase==='draft'&&!p.squad){p.left=true;p.picks={}}
 }
 // Everyone picks a name first. The first player is the host, who is ready by pressing Start.
 const ready=(s,p)=>p.named&&(p===s.players[0]||!!p.up);
 function setReady(s,id,on){const p=player(s,id);if(p&&s.phase==='lobby')p.up=!!on&&p.named}
 // A CPU team for one seat. Avoid repeat seasons and, when possible, repeat franchises.
 function cpu(s,conf,seed,rand){
  const taken=confs.flatMap(c=>s.field[c]).filter(t=>t?.y).map(t=>t.y),here=s.field[conf].filter(t=>t?.y).map(t=>pool[t.y].fr);
  const free=playoffs.groups[conf].flat().filter(y=>!taken.includes(y));
  const tier=free.filter(y=>playoffs.teams[y].tier===seedTier[seed]);
  const fresh=list=>list.filter(y=>!here.includes(pool[y].fr));
  const choices=[fresh(tier),tier,fresh(free),free].find(l=>l.length);
  return {y:choices[Math.floor(rand()*choices.length)]}
 }
 function start(s,rand=Math.random){
  if(s.phase!=='lobby'||s.players.length<2||!s.players.every(p=>ready(s,p)))return false;
  s.draft++;s.phase='draft';s.key=Array.from({length:24},()=>Math.floor(rand()*16).toString(16)).join('');s.rounds=[];s.field={AFC:Array(8).fill(null),NFC:Array(8).fill(null)};
  const seeds={AFC:shuffle([2,3,4,5,6,7],rand),NFC:shuffle([2,3,4,5,6,7],rand)};
  for(const p of shuffle(s.players.slice(),rand)){
   let conf=confs[rand()<.5?0:1];if(!seeds[conf].length)conf=conf==='AFC'?'NFC':'AFC';
   p.conf=conf;p.seed=seeds[conf].pop();p.squad=null;p.picks={};p.left=false;p.watched=-1;p.out=false;
   s.field[conf][p.seed]={id:p.id}
  }
  for(const c of confs)for(let i=1;i<=7;i++)s.field[c][i]??=cpu(s,c,i,rand);
  return true
 }
 const fits=(p,k)=>k==='FLEX'?['RB','WR','TE'].includes(p.p):['FS','SS'].includes(k)?['FS','SS'].includes(p.p):k.replace(/\d$/,'')===p.p;
 const pick=([y,i])=>pool[y].players.concat(pool[y].legacy||[])[i];
 const taken=s=>s.players.flatMap(p=>Object.values(p.picks||{}).map(r=>[pickKey(r[0],pick(r)),p.name]));
 // First claim to reach the host wins. Repeating a claim you already hold succeeds again.
 function claim(s,id,slot,ref){
  const p=player(s,id);
  if(s.phase!=='draft'||!p||p.squad||p.left||!slots.includes(slot))return false;
  if(!Array.isArray(ref)||!Object.hasOwn(pool,ref[0])||!Number.isInteger(ref[1]))return false;
  const who=pick(ref);if(!who||!fits(who,slot))return false;
  const held=p.picks[slot];if(held)return held[0]===+ref[0]&&held[1]===ref[1];
  const key=pickKey(ref[0],who);
  if(taken(s).some(([k])=>k===key))return false;
  p.picks[slot]=[+ref[0],ref[1]];return true
 }
 const picks=(s,id)=>player(s,id)?.picks||{};
 function submit(s,id,q){
  const p=player(s,id);
  if(s.phase!=='draft'||!p||p.squad||!q||![0,1,2].includes(q.strategy)||![0,1,2].includes(q.def)||!slots.every(k=>p.picks[k]))return false;
  p.squad={refs:slots.map(k=>p.picks[k]),strategy:q.strategy,def:q.def};
  return true
 }
 const team=(s,t)=>s.field[t.conf][t.seed];
 function side(s,t){
  const f=team(s,t);
  if(f.y)return {cpu:true,lineup:playoffs.teams[f.y].lineup,o:profiles[f.y].o,d:profiles[f.y].d};
  const q=player(s,f.id).squad;
  return {cpu:false,lineup:q.refs.map(pick),o:q.strategy,d:q.def}
 }
 // Same V5.5A game as Playoffs. Only a CPU team facing a person gets the playoff rating bonus.
 function simulate(s,r,g,detail=true){
  const a=side(s,g.a),b=side(s,g.b),bonus=[3,4,6,7][r];
  const run=formGame([a.lineup,b.lineup],[a.o,b.o],[a.d,b.d],g.key,detail,1.15,[a.cpu&&!b.cpu?bonus:0,b.cpu&&!a.cpu?bonus:0]);
  run.lineups=[a.lineup,b.lineup];run.plans=[[a.o,a.d],[b.o,b.d]];
  return run
 }
 const winner=g=>g.score[0]>g.score[1]?g.a:g.b;
 function pairs(s){
  const r=s.rounds.length;
  if(r===0)return confs.flatMap(c=>[[2,7],[3,6],[4,5]].map(([a,b])=>[{conf:c,seed:a},{conf:c,seed:b}]));
  const alive=c=>s.rounds[r-1].map(winner).filter(t=>t.conf===c);
  if(r===3)return [[alive('AFC')[0],alive('NFC')[0]]];
  return confs.flatMap(c=>{
   // The top seed returns from its bye against the lowest seed left.
   const left=(r===1?[{conf:c,seed:1}]:[]).concat(alive(c)).sort((x,y)=>x.seed-y.seed);
   return r===1?[[left[0],left[3]],[left[1],left[2]]]:[[left[0],left[1]]]
  })
 }
 function playRound(s,rand){
  const r=s.rounds.length;s.began=Date.now();
  s.rounds.push(pairs(s).map(([a,b])=>{
   const g={a,b,key:Math.floor(rand()*4294967296)};
   g.score=simulate(s,r,g,false).score;return g
  }))
 }
 // Anyone without a finished squad is replaced by a champion so one person cannot stall the room.
 function begin(s,rand=Math.random){
  if(s.phase!=='draft'||!s.players.some(p=>p.squad))return false;
  for(const p of s.players)if(!p.squad){s.field[p.conf][p.seed]=null;s.field[p.conf][p.seed]=cpu(s,p.conf,p.seed,rand);p.out=true}
  s.phase='play';playRound(s,rand);return true
 }
 function advance(s,rand=Math.random){
  if(s.phase!=='play'||s.rounds.length>=4)return false;
  playRound(s,rand);return true
 }
 function watched(s,id){const p=player(s,id);if(p&&s.phase==='play')p.watched=s.rounds.length-1}
 // Players in the current round who have not finished watching.
 function waiting(s){
  if(s.phase==='draft')return s.players.filter(p=>!p.squad&&!p.left).map(p=>p.id);
  if(s.phase!=='play')return [];
  const r=s.rounds.length-1,ids=s.rounds[r].flatMap(g=>[g.a,g.b]).map(t=>team(s,t).id).filter(Boolean);
  return ids.filter(id=>player(s,id).watched<r)
 }
 // ---- Live scores for players who are out. Everyone still playing sees nothing early.
 const lines=new Map(),pace=1600;
 function timeline(s,r,g){
  if(!lines.has(g.key)){
   if(lines.size>40)lines.clear();
   lines.set(g.key,simulate(s,r,g).events.map(e=>[e.score[0],e.score[1],e.side==null?'HALFTIME':(e.period<5?'Q'+e.period:'OT'+(e.period-4))+' '+Math.floor(e.seconds/60)+':'+String(e.seconds%60).padStart(2,'0'),String(e.msg).slice(0,90)]))
  }
  return lines.get(g.key)
 }
 const people=(s,g)=>[g.a,g.b].map(t=>team(s,t).id).filter(Boolean);
 // A player's screen reports how many plays it has shown.
 function progress(s,id,r,n){
  if(s.phase!=='play'||r!==s.rounds.length-1||!Number.isInteger(n)||n<0)return false;
  const g=s.rounds[r].find(g=>people(s,g).includes(id));if(!g)return false;
  g.at=Math.max(g.at||0,Math.min(n,timeline(s,r,g).length));return true
 }
 // Out means no game this round, or a loss the player has already watched.
 function eliminated(s,id){
  if(s.phase!=='play')return false;
  const r=s.rounds.length-1,g=s.rounds[r].find(g=>people(s,g).includes(id));
  return !g||player(s,id).watched>=r&&team(s,winner(g)).id!==id
 }
 // One entry per game: plays shown, plays in all, both scores, clock, last play.
 // CPU games run on a clock. A game whose players are all offline moves one play per call.
 function live(s,online=()=>true,now=Date.now()){
  const r=s.rounds.length-1;
  return {r,games:s.rounds[r].map(g=>{
   const list=timeline(s,r,g),ids=people(s,g);
   if(!ids.length)g.at=Math.max(g.at||0,Math.floor((now-s.began)/pace));
   else if(ids.some(id=>player(s,id).watched>=r))g.at=list.length;
   else if(!ids.some(online))g.at=(g.at||0)+1;
   const n=g.at=Math.max(0,Math.min(g.at||0,list.length)),e=list[n-1];
   return [n,list.length,...(e||[0,0,'',''])]
  })}
 }
 function lobby(s){
  s.phase='lobby';s.field=null;s.rounds=[];
  for(const p of s.players){delete p.conf;delete p.seed;p.squad=null;p.picks={};p.out=false;p.up=false}
  s.players=s.players.filter(p=>!p.left)
 }
 // The version of the room every player may see. No secrets, squads or random keys.
 function view(s,online=()=>true){
  return {code:s.code,draft:s.draft,run:s.key||null,phase:s.phase,waiting:waiting(s),field:s.phase==='play'?s.field:null,taken:s.phase==='draft'?taken(s):[],
   players:s.players.map(p=>({id:p.id,name:p.name,user:p.user||null,conf:p.conf??null,seed:p.seed??null,ready:s.phase==='lobby'?ready(s,p):!!p.squad,named:!!p.named,host:p===s.players[0],left:!!p.left,picks:Object.keys(p.picks||{}).length,out:!!p.out,online:!!online(p.id)})),
   rounds:s.rounds.map(games=>games.map(({a,b,score})=>({a,b,score})))}
 }
 const card=p=>({p:p.p,n:p.n,number:p.number??null});
 // The full event log, trimmed to what the game-day animations need.
 function detail(s,r,i){
  const g=s.rounds[r]?.[i];if(!g)return null;
  const {lineups,...run}=simulate(s,r,g);
  return {...run,events:run.events.map(e=>({...e,player:e.player?card(e.player):null})),teams:lineups.map(l=>l.map(card))}
 }
 function flip(g){
  const sw=a=>[a[1],a[0]];
  return {...g,winner:1-g.winner,score:sw(g.score),halfScore:sw(g.halfScore),q3Score:sw(g.q3Score),poss:sw(g.poss),stats:sw(g.stats),teams:sw(g.teams),plans:sw(g.plans),
   events:g.events.map(e=>({...e,score:sw(e.score),side:e.side==null?null:1-e.side,...(e.scoredBy==null?{}:{scoredBy:1-e.scoredBy})}))}
 }
 return {create,join,leave,rename,setUser,setReady,start,claim,picks,submit,begin,advance,watched,waiting,lobby,view,detail,flip,winner,simulate,progress,eliminated,live,limit}
})();
