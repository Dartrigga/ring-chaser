function panel(title,s){return '<section class=box><h2>'+title+'</h2>'+s+'</section>'}
let roster,series=false,round=0,run,clubs,idx=0,playing=false,timer,delay=1100,token=0,career,live;
// Play with Friends hands over one finished game from the host. This page only plays it back.
if(friends)try{live=JSON.parse(sessionStorage.friendsGame)}catch{}
try{const s=JSON.parse(saves()[draftKey]);if(!friends&&s.series?.length===4&&slots.every(k=>s.roster[k]?.p))roster=s}catch{}
if(roster){
 const key=JSON.stringify([roster.series,roster.roster,roster.strategy,roster.def]);
 try{career=JSON.parse(saves()[runKey])}catch{}
 if(career?.key!==key)career={key,seeds:[],wins:perfect?1:0};
 round=Math.min(3,career.wins);series=location.hash==='#playoffs'
}
const options=(arr,sel)=>arr.map(([v,n])=>'<option value="'+v+'" '+(sel==v?'selected':'')+'>'+n+'</option>').join('');
function roundRule(){return career?.seeds?.[round]==null?'5.5A':career.rules?.[round]??1}
function oldRound(){return series&&roundRule()===1}
function opponentPlans(){
 if(oldRound())return 'Balanced · Balanced (original replay)';
 const h=profiles[roster.series[round]];
 return plans[h.o]+' · '+defPlans[h.d]+(roundRule()===4?' · V4 replay':roundRule()==='5.4A'?' · V5.4A replay':'')
}
function setup(){
 pause();token++;run=null;idx=0;
 if(live){
  $('kind').textContent=playoffs.rounds[live.round];$('switcher').hidden=true;
  $('setup').innerHTML='<p>'+live.names.map((n,i)=>n+' · '+plans[live.game.plans[i][0]]+' · '+defPlans[live.game.plans[i][1]]).join('<br>')+'</p>';
  return ready()
 }
 $('kind').textContent=series?playoffs.rounds[round]+(perfect?' · '+(16+round)+'–0':''):'Exhibition';
 $('switcher').textContent=series?'Exhibition':career?.loss?'Back to Squad':roster?'My playoff run':'Draft a team';
 const choices=years.slice().reverse().map(y=>[y,y+' '+pool[y].team]);
 $('setup').innerHTML=series?'<p>'+squadName(roster)+' · '+plans[roster.strategy]+' · '+defPlans[roster.def]+' vs '+roster.series[round]+' '+pool[roster.series[round]].team+' · '+opponentPlans()+'</p>':'<div class=tiles>'+[0,1].map(i=>'<div><label>TEAM '+(i+1)+'<select id=t'+i+'>'+options(choices,i?1985:2024)+'</select></label><div class=pair><label>OFFENSE<select id=o'+i+'>'+options(Object.entries(plans),1)+'</select></label><label>DEFENSE<select id=d'+i+'>'+options(Object.entries(defPlans),1)+'</select></label></div></div>').join('')+'</div>';
 document.querySelectorAll('#setup select').forEach(el=>el.onchange=ready);ready()
}
function ready(){
 $('shareResult').hidden=true;if(typeof records!=='undefined')$('savedNote').hidden=true;championship.clear();$('newDraft').hidden=true;
 pause();token++;idx=0;run=null;
 clubs=live?live.clubs:series?[null,roster.series[round]]:[$('t0').value,$('t1').value];
 $('log').innerHTML='';$('boxscore').innerHTML='';$('period').textContent='PREGAME';
 $('cap').textContent='RING CHASER';$('distance').textContent='KICKOFF';$('note').textContent=live?playoffs.rounds[live.round]:series?playoffs.rounds[round]:'Neutral field';
 $('play').textContent='Watch each drive or jump to the final score.';$('go').textContent='Kick off';$('skip').disabled=false;board([0,0])
}
function ab(i){if(live)return live.names[i];const y=clubs[i];return y?y+' '+pool[y].ab:squadName(roster)}
function board(scores){$('board').innerHTML=clubs.map((y,i)=>'<div><img alt="" src="'+(y?'helmets/'+pool[y].helmet+'.webp':'ring.webp')+'">'+ab(i)+'<b>'+scores[i]+'</b></div>').join('')}
function start(){
 if(live){run={...live.game,neutral:!live.mine};return}
 const teams=clubs.map(y=>y?playoffs.teams[y].lineup:slots.map(k=>roster.roster[k].p));
 let rand=Math.random;
 if(series){
  const rule=roundRule(),legacy=oldRound();
  let seed=career.seeds[round]??=Math.floor(Math.random()*4294967296);
  if(!legacy)(career.rules??=[])[round]=rule;
  save();
  if(!legacy){
   run=playoffGame(teams[0],clubs[1],+roster.strategy,+roster.def,seed,true,rule===4?-1:round,rule);
   run.teams=teams;
   return
  }
  rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 }
 run=football(teams,series?[+roster.strategy,1]:[+$('o0').value,+$('o1').value],series?[+roster.def,1]:[+$('d0').value,+$('d1').value],rand,rand()<.5?0:1);
 run.teams=teams
}
function save(){try{saves()[runKey]=JSON.stringify(career)}catch{}}
function pause(){clearTimeout(timer);playing=false;if(run&&idx<run.events.length)$('go').textContent='Resume'}
function time(e){return (e.period<5?'Q'+e.period:'OT'+(e.period-4))+' · '+Math.floor(e.seconds/60)+':'+String(e.seconds%60).padStart(2,'0')}
function row(e){
 return '<div><strong>'+e.score.join(' – ')+'</strong><b>'+time(e)+(e.side==null?'':' · '+ab(e.side))+'</b><small>'+(e.n?'Start '+(e.yards>50?'opp '+(100-e.yards):'own '+e.yards)+' · ':'')+e.msg+'</small></div>'
}
function finish(){
 pause();const g=run,w=g.winner;if(live?.mine)tellRoom({ring:'at',n:g.events.length}); $('shareResult').hidden=false;
 board(g.score);$('log').innerHTML=g.events.slice().reverse().map(row).join('');
 $('period').textContent=g.ot?'FINAL / OT':'FINAL';$('skip').disabled=true;
 $('cap').textContent=ab(w);$('distance').textContent=live?(live.round===3&&(!w||!live.mine)?'CHAMPIONS':live.mine?(w?'ELIMINATED':'ADVANCE'):'VICTORY'):series?(w?'ELIMINATED':round===3?(perfect?'PERFECT SEASON':'CHAMPIONS'):'ADVANCE'):'VICTORY';
 $('note').textContent=g.score.join(' – ');$('play').textContent='Halftime '+g.halfScore.join(' – ')+' · End Q3 '+g.q3Score.join(' – ')+' · '+(g.deficit?'Winner rallied from '+g.deficit+' down.':'Winner never trailed.');
 if(series){career.id??=typeof records==='undefined'?undefined:records.id();(career.scores??=[])[round]=g.score}
 if(series&&w){
  career.loss={round,score:g.score};save();
  $('newDraft').hidden=false;$('skip').hidden=true
 }else if(series){career.wins=Math.max(career.wins,round+1);save()}
 if(series&&typeof records!=='undefined')records.saveSolo(roster,career,perfect).then(ok=>{if(ok)$('savedNote').hidden=false});
 $('go').textContent=live?'Back to bracket':series?(w?'Back to Squad':round===3?'Play Again':'Next round'):'Play again';
 if(live?.round===3)championship.show(g,ab(w));
 if(series&&round===3)championship.show(g,w?clubs[1]+' '+pool[clubs[1]].team:squadName(roster));
 $('boxscore').innerHTML='<div class=stats>'+g.stats.map((s,i)=>panel(ab(i),'<b>'+g.poss[i]+' possessions</b>'+Object.entries(s).map(([slot,stats])=>'<p><b>'+g.teams[i][slot].n+'</b><small>'+Object.entries(stats).map(([k,v])=>v+' '+k).join(' · ')+'</small></p>').join(''))).join('')+'</div><small>Yards credit successful series to one runner or receiver. These are simplified simulation stats.</small>'
}
async function tick(){
 if(!playing)return;
 if(idx===run.events.length){finish();return}
 const e=run.events[idx++],seq=token;if(live?.mine)tellRoom({ring:'at',n:idx});
 $('period').textContent=time(e);board(e.score);$('cap').textContent=e.side==null?'BREAK':ab(e.scoredBy??e.side);
 $('distance').textContent=e.td?'TOUCHDOWN':e.delta===3?'FIELD GOAL':e.delta===2?'SAFETY':e.side==null?'HALFTIME':e.msg.split(' · ')[0].toUpperCase();
 $('play').textContent=e.msg;$('note').textContent=e.n?e.n+' series':'';
 $('log').insertAdjacentHTML('afterbegin',row(e));
 if(e.td||e.delta===3){
  const enabled=[...document.querySelectorAll('#live button,#live select')].filter(el=>!el.disabled);
  enabled.forEach(el=>el.disabled=true);
  try{await touchdown.play(e.player,$('dancer'),!e.td)}
  finally{enabled.forEach(el=>el.disabled=false)}
  if(seq===token&&playing)tick();
  return
 }
 if(playing)timer=setTimeout(tick,delay)
}
function restartDraft(){
   try{
    // Only clear this run. Another tab may already have started a new draft.
    const saved=JSON.parse(saves()[draftKey]||'null');
    if(saved&&JSON.stringify([saved.series,saved.roster,saved.strategy,saved.def])===career.key)saves().removeItem(draftKey);
    if(JSON.parse(saves()[runKey]||'null')?.key===career.key)saves().removeItem(runKey)
   }catch{}
   location.replace(draftPage)
}
$('newDraft').onclick=restartDraft;
$('go').onclick=()=>{
 if(playing){pause();return}
 if(run&&idx===run.events.length){
  if(live)return tellRoom({ring:'done'});
  if(series&&round===3&&!run.winner){
   return restartDraft()
  }
  if(series){if(run.winner||round===3){location.href=draftPage;return}round++;setup();return}ready()
 }
 if(!run)start();playing=true;$('go').textContent='Pause';tick()
};
const rates=[1100,550,1650];
function showSpeed(){
 $('speed').textContent='Speed ×'+(1650/delay);
 $('speed').title='Change replay speed'
}
try{const stored=Number(localStorage.selectPace);if(rates.includes(stored))delay=stored}catch{}
showSpeed();
$('speed').onclick=()=>{
 delay=rates[(rates.indexOf(delay)+1)%rates.length];showSpeed();
 try{localStorage.selectPace=delay}catch{}
};
$('skip').onclick=()=>{if(!run)start();idx=run.events.length;finish()};
$('switcher').onclick=()=>{if(!roster||(!series&&career?.loss)){location.href=draftPage;return}series=!series;setup()};
if(friends){
 document.documentElement.classList.add('inRoom');
 document.querySelector('.eyebrow').textContent='PLAY WITH FRIENDS / PLAYOFFS'
}
if(perfect){
 document.querySelector('.eyebrow').textContent='20–0 CHALLENGE / PLAYOFFS';
 document.querySelector('.links>a').href=draftPage
}
if(friends&&!live)tellRoom({ring:'done'});
else if(perfect&&(!roster||series&&seasonRecord(career).wins<seasonGames))location.replace(roster?'season.html':draftPage);
else if(series&&career.loss)location.replace(draftPage);
else setup();
window.addEventListener?.('pageshow',e=>{if(e.persisted&&series)location.reload()});

$('shareResult').onclick=openShare;
