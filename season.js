// Fast regular season. Each week runs one full V5.5A game, then replays it in about 2.5 seconds.
const gameTime=2400,betweenGames=650;
let squad,career,busy=false,auto=false,timer;
try{const s=JSON.parse(localStorage[draftKey]);if(s.series?.length===4&&slots.every(k=>s.roster[k]?.p))squad=s}catch{}
function save(){try{localStorage[runKey]=JSON.stringify(career)}catch{}}
function openSeason(){
 // Same key as day.js, so the playoffs pick up this exact squad and season.
 const key=JSON.stringify([squad.series,squad.roster,squad.strategy,squad.def]);
 try{career=JSON.parse(localStorage[runKey])}catch{}
 if(career?.key!==key)career={key,seeds:[],wins:1};
 if(typeof records!=='undefined')career.id??=records.id();
 career.season??={schedule:playoffs.schedule(squad.conf,squad.series),seeds:[],scores:[]};
 save()
}
function nextWeek(){return career.season.scores.length}
function weekGame(i){
 const s=career.season,seed=s.seeds[i]??=Math.floor(Math.random()*4294967296);
 return playoffGame(slots.map(k=>squad.roster[k].p),s.schedule[i],+squad.strategy,+squad.def,seed,true,-1,'season')
}
function showBoard(i,score,final=false){
 const y=career.season.schedule[i];
 $('week').textContent='Week '+(i+1);
 $('board').innerHTML=[['ring.webp',squadName(squad)],['helmets/'+pool[y].helmet+'.webp',y+' '+pool[y].ab]].map(([src,name],j)=>
  '<div class="'+(final&&score[j]>score[1-j]?'won':'')+'"><img alt="" src="'+src+'">'+name+'<b>'+score[j]+'</b></div>').join('')
}
function showSchedule(){
 const s=career.season,done=s.scores.length-(busy?1:0);
 $('schedule').innerHTML=s.schedule.map((y,i)=>{
  const g=i<done?s.scores[i]:null,won=g&&g[0]>g[1];
  return '<li class="'+(g?won?'w':'l':i===done?'now':'')+'"><span>'+(i+1)+'</span><img alt="" src="helmets/'+pool[y].helmet+'.webp"><div>'+y+' '+pool[y].team+'<small>'+playoffs.teams[y].conference+'</small></div><b>'+(g?(won?'W ':'L ')+g.join('–'):'')+'</b></li>'
 }).join('')
}
function status(){
 const r=seasonRecord(career),done=r.games===seasonGames;
 $('record').textContent=r.wins+'–'+r.losses;
 $('newDraft').hidden=!r.losses||auto;
 $('auto').hidden=done||r.games===seasonGames-1&&!auto;
 $('auto').textContent=auto?'Pause':'Play all weeks';
 $('go').hidden=done&&r.losses>0;
 $('go').disabled=false;
 $('go').textContent=done?'Start playoffs':r.games?'Play Week '+(r.games+1):'Kick off';
 showSchedule();
 return r
}
function result(){
 const i=nextWeek()-1,g=career.season.scores[i],y=career.season.schedule[i],r=status(),won=g[0]>g[1];
 showBoard(i,g,true);$('period').textContent='FINAL';$('clock').firstElementChild.style.width='100%';
 $('play').textContent=r.games===seasonGames?(r.losses?'Final record '+r.wins+'–'+r.losses+'.':'17–0! You earned the top seed and a first-round bye. Three wins to 20–0.'):
  won?(r.losses?'Win. '+r.wins+'–'+r.losses+' on the season.':'Win. Still perfect at '+r.wins+'–0.'):
  i===r.firstLoss?'The '+y+' '+pool[y].team+' end the perfect season. Draft again or play out the schedule.':'Loss. '+r.wins+'–'+r.losses+' on the season.'
}
function playWeek(){
 if(busy||nextWeek()>=seasonGames)return;
 const i=nextWeek(),g=weekGame(i);
 // Save the final before the replay, so a reload cannot change a result.
 career.season.scores.push(g.score);save();
 busy=true;
 $('go').textContent='Final score';$('newDraft').hidden=true;$('play').textContent='';showSchedule();showBoard(i,[0,0]);
 let n=0;const wait=gameTime/g.events.length;
 (function step(){
  if(n===g.events.length)return endWeek();
  const e=g.events[n++];
  $('period').textContent=(e.period<5?'Q'+e.period:'OT')+' · '+Math.floor(e.seconds/60)+':'+String(e.seconds%60).padStart(2,'0');
  $('board').querySelectorAll('b').forEach((b,j)=>b.textContent=e.score[j]);
  $('clock').firstElementChild.style.width=100*n/g.events.length+'%';
  timer=setTimeout(step,wait)
 })()
}
// Only finished or abandoned seasons are saved to a profile.
function record(leaving){if(typeof records!=='undefined')records.saveSolo(squad,career,true,leaving)}
function endWeek(){
 clearTimeout(timer);busy=false;
 const r=seasonRecord(career);
 // Stop the run at the first loss so the player can choose to redraft.
 if(r.games===seasonGames||r.firstLoss===r.games-1)auto=false;
 if(r.games===seasonGames)record();
 result();
 if(auto)timer=setTimeout(playWeek,betweenGames)
}
$('go').onclick=()=>{
 if(busy)return endWeek();
 clearTimeout(timer);
 if(nextWeek()===seasonGames){location.href='game-day.html?mode=20-0#playoffs';return}
 playWeek()
};
$('auto').onclick=()=>{
 auto=!auto;
 if(auto){if(!busy){clearTimeout(timer);playWeek()}}
 else if(!busy){clearTimeout(timer);status()}
 $('auto').textContent=auto?'Pause':'Play all weeks'
};
$('newDraft').onclick=()=>{
 record(true);
 try{localStorage.removeItem(draftKey);localStorage.removeItem(runKey)}catch{}
 location.replace(draftPage)
};
if(!squad)location.replace(draftPage);
else{
 openSeason();
 const conf=squad.conf;
 $('split').textContent='11 '+conf+' and 6 '+playoffs.other(conf)+' opponents. '+plans[squad.strategy]+' · '+defPlans[squad.def]+'.';
 if(nextWeek())result();
 else{status();showBoard(0,[0,0]);$('period').textContent='PREGAME';$('play').textContent='Win all 17 to earn a first-round bye.'}
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
