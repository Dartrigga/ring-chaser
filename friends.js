// Room page. The host runs room.js here and every player, host included, sees the same view.
let me,hosting,view,link,wire,peers=new Map(),scene='',armed=false,pendingGame=null,notice='';
const read=k=>{try{return JSON.parse(sessionStorage[k]||'null')}catch{return null}};
const write=(k,v)=>{try{v==null?sessionStorage.removeItem(k):sessionStorage[k]=JSON.stringify(v)}catch{}};
const mine=()=>view?.players.find(p=>p.id===me?.id);
const roomKey=()=>view.code+'-'+view.draft;
const seen=()=>{const s=read('friendsSeen');return s?.room===roomKey()?s:{room:roomKey(),rounds:[]}};
const markSeen=r=>{const s=seen();if(!s.rounds.includes(r))s.rounds.push(r);write('friendsSeen',s)};
const teamOf=t=>view.field[t.conf][t.seed];
const teamName=t=>{const f=teamOf(t);return f.y?f.y+' '+pool[f.y].team:view.players.find(p=>p.id===f.id)?.name||'Player'};
const isMine=t=>teamOf(t).id===me.id;
const myGame=r=>view.rounds[r].findIndex(g=>isMine(g.a)||isMine(g.b));
const status=s=>{$('net').textContent=s};

// ---- Host -------------------------------------------------------------
function publish(){
 hosting.rev=(hosting.rev||0)+1;write('friendsHost',hosting);
 const online=new Set([me.id,...peers.values()]);
 const v={...room.view(hosting,id=>online.has(id)),rev:hosting.rev};
 for(const c of peers.keys())c.send({t:'view',view:v});
 accept(v)
}
function hostHears(conn,m){
 if(m.t==='hello'){
  const r=room.join(hosting,m.secret);
  if(r.error)return conn.send({t:'no',why:r.error});
  const changed=room.setUser(hosting,r.id,m.user);
  const back=peers.get(conn)===r.id;
  for(const [c,id] of peers)if(id===r.id&&c!==conn){peers.delete(c);c.close()}
  peers.set(conn,r.id);conn.send({t:'you',id:r.id});
  // A repeat hello only means that player missed an update.
  if(back&&!changed)return conn.send({t:'view',view});
  return publish()
 }
 const id=peers.get(conn);if(id)command(id,m,x=>conn.send(x))
}
function command(id,m,reply){
 if(m.t==='name'){room.rename(hosting,id,m.name);publish();reply({t:'named'})}
 else if(m.t==='ready'){if(m.name)room.rename(hosting,id,m.name);room.setReady(hosting,id,m.on);publish()}
 else if(m.t==='claim'){
  const ok=room.claim(hosting,id,m.slot,m.ref);
  if(ok)publish();
  reply({t:'picks',picks:room.picks(hosting,id),denied:ok?null:{slot:m.slot,ref:m.ref}})
 }else if(m.t==='mine')reply({t:'picks',picks:room.picks(hosting,id),denied:null});
 else if(m.t==='squad'){if(room.submit(hosting,id,m))publish();else reply({t:'badSquad'})}
 else if(m.t==='watched'){room.watched(hosting,id);publish()}
 else if(m.t==='game'){
  const g=Number.isInteger(m.r)&&Number.isInteger(m.i)&&room.detail(hosting,m.r,m.i);
  if(g)reply({t:'game',r:m.r,i:m.i,game:g})
 }else if(m.t==='bye'){room.leave(hosting,id);publish()}
}
function openHost(){
 status('Opening room…');
 wire=net.host(hosting.code,me.token,{
  open(){status('Room open')},down(){status('Reconnecting…')},rev:()=>hosting?.rev??0,
  taken(){
   // Someone else holds this code. Only swap it while nobody has joined.
   if(hosting.players.length>1){status('This room code is in use elsewhere.');return}
   hosting.code=me.code=net.code();write('friendsMe',me);openHost();publish()
  },
  message:hostHears,
  leave(c){if(peers.delete(c))publish()}
 })
}
// ---- Guest ------------------------------------------------------------
function openGuest(){
 status('Connecting…');
 wire=net.join(me.code,{
  open(c){link=c;status('Connected');hello()},
  rev(n){if(!view||n!==view.rev)hello()},
  down(why){
   link=null;status(why==='lost'?'Reconnecting to host…':'Looking for room…');
   if(!view&&why==='missing')quit('No open room has the code '+me.code+'. Check it with your host.');
   else if(!view&&why==='offline')quit('Could not get online. Check your connection and try again.')
  },
  message(m){
   if(m.t==='you'){me.id=m.id;write('friendsMe',me)}
   else if(m.t==='no')quit(m.why);
   else if(m.t==='closed')quit('The host closed the room.');
   else if(m.t==='kicked')quit('The host removed you from the room.');
   else if(m.t==='view'&&validView(m.view))accept(m.view);
   else heard(m)
  }
 })
}
const tellFrame=m=>{if(scene==='draft')$('stageFrame').firstElementChild?.contentWindow?.postMessage(m,location.origin)};
function hello(){link?.send({t:'hello',secret:me.token,user:cloud.account()?.name??null})}
// Reject a malformed view instead of letting it break the page.
function validView(v){
 return v&&Array.isArray(v.players)&&Array.isArray(v.rounds)&&Array.isArray(v.taken)&&Array.isArray(v.waiting)&&['lobby','draft','play'].includes(v.phase)&&
  (v.phase!=='play'||['AFC','NFC'].every(c=>v.field?.[c]?.slice(1).every(t=>t&&(t.id||Object.hasOwn(pool,t.y)))))
}
// Messages can be lost on a bad connection. Repeat anything the host has not acted on yet.
let squad=null,claimed=null,wantReady=null,wantName=null,typing=null;
setInterval(()=>{
 if(!view||hosting||!link)return;
 const p=mine();if(!p)return;
 if(claimed)link.send(claimed);
 if(view.phase==='lobby'&&wantReady!==null&&wantReady!==p.ready)link.send({t:'ready',on:wantReady,name:wantName});
 else if(view.phase==='lobby'&&wantName)link.send({t:'name',name:wantName});
 if(squad?.room===roomKey()&&view.phase==='draft'&&!p.ready)link.send(squad.m);
 if(view.waiting.includes(me.id)&&view.phase==='play'&&seen().rounds.includes(view.rounds.length-1))link.send({t:'watched'});
 if(pendingGame&&!scene)link.send({t:'game',r:pendingGame.r,i:pendingGame.i})
},4000);
function send(m){
 if(hosting)command(me.id,m,heard);
 else if(link)link.send(m);
 else return false;
 return true
}
function heard(m){
 if(m.t==='named'){wantName=null;return}
 if(m.t==='badSquad'){
  if(mine()?.ready)return;squad=null;notice='The host could not read that squad. Reload the page and lock it in again.';closeFrame();draw()}
 else if(m.t==='picks'){
  if(claimed&&(m.picks?.[claimed.slot]||m.denied?.slot===claimed.slot))claimed=null;
  tellFrame({ring:'picks',picks:m.picks,denied:m.denied})
 }
 else if(m.t==='game'&&pendingGame&&m.r===pendingGame.r&&m.i===pendingGame.i&&!scene)showGame(m)
}
// ---- Shared state -----------------------------------------------------
function accept(v){
 if(!hosting&&view&&v.rev<view.rev&&v.draft<=view.draft)return;
 const before=view&&roomKey()+view.phase+view.rounds.length;
 view=v;
 if(v.phase==='draft'){write('friendsTaken',v.taken);tellFrame({ring:'taken'})}
 if(before&&before!==roomKey()+v.phase+v.rounds.length){
  // The host moved on. Earlier rounds are no longer a surprise.
  notice='';claimed=wantReady=wantName=typing=null;for(let r=0;r<v.rounds.length-1;r++)markSeen(r);
  if(scene==='draft'||scene==='game'&&v.phase!=='play'||scene==='game'&&!pendingGame?.replay)closeFrame()
 }
 if(!scene)draw()
}
function openFrame(src,kind){
 scene=kind;$('screen').hidden=$('siteHeader').hidden=true;$('stageFrame').hidden=false;document.body.classList.add('playing');
 const f=document.createElement('iframe');f.title=kind==='draft'?'Draft':'Game day';f.allow='clipboard-write; web-share; autoplay';f.src=src;
 $('stageFrame').replaceChildren(f)
}
function closeFrame(){
 scene='';pendingGame=null;$('stageFrame').replaceChildren();$('stageFrame').hidden=true;$('screen').hidden=$('siteHeader').hidden=false;document.body.classList.remove('playing')
}
function openDraft(){
 const p=mine();write('friendsSeat',{room:roomKey(),conf:p.conf,seed:p.seed,name:p.name});
 openFrame('playoffs.html?mode=friends','draft')
}
function watch(r,i){
 pendingGame={r,i,replay:r<view.rounds.length-1};notice='';
 if(!send({t:'game',r,i})){pendingGame=null;notice='Waiting for the host connection. Try again in a moment.';draw()}
}
function showGame({r,i,game}){
 const g=view.rounds[r]?.[i];if(!g)return;
 const flip=isMine(g.b),side=flip?[g.b,g.a]:[g.a,g.b];
 write('friendsGame',{round:r,mine:isMine(side[0]),names:side.map(t=>{const f=teamOf(t);return f.y?f.y+' '+pool[f.y].ab:teamName(t)}),clubs:side.map(t=>teamOf(t).y||null),game:flip?room.flip(game):game});
 openFrame('game-day.html?mode=friends','game')
}
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==$('stageFrame').firstElementChild?.contentWindow)return;
 if(e.data?.ring==='claim'){claimed={t:'claim',slot:e.data.slot,ref:e.data.ref};send(claimed)}
 else if(e.data?.ring==='draftReady')send({t:'mine'});
 else if(e.data?.ring==='squad'){
  const {strategy,def}=e.data;
  squad={room:roomKey(),m:{t:'squad',strategy,def}};
  if(!send(squad.m))notice='Reconnecting to the host. Your squad will be sent automatically.';
  closeFrame();draw()
 }else if(e.data?.ring==='done'){
  const p=pendingGame;closeFrame();
  if(p){
   const r=view.rounds.length-1;
   if(p.r===r&&(myGame(r)<0||myGame(r)===p.i)){markSeen(r);send({t:'watched'})}
  }
  draw()
 }
});
// ---- Screens ----------------------------------------------------------
function entry(){
 $('roomBar').hidden=true;
 const wanted=net.tidy(new URLSearchParams(location.search).get('code'));
 const hostBox='<div class=box><h2>Host a room</h2><p>We’ll generate a random 4-character code for you to share. Keep this page open while everyone plays, since your device runs the room.</p><button class=primary id=create>Create room</button></div>';
 const joinBox='<form class=box id=joinForm><h2>Join a room</h2><p>Enter the code your friend’s room was given.</p><input id=joinCode aria-label="Room code from your friend" maxlength=4 autocomplete=off autocapitalize=characters spellcheck=false placeholder="CODE"><button class=primary>Join room</button></form>';
 $('screen').innerHTML='<div class=eyebrow>PLAY WITH FRIENDS</div><h1>ONE BRACKET. ONE RING.</h1><p>Everyone drafts a team at the same time, then plays in the same playoff bracket. 2 to '+room.limit+' players.</p>'+
  '<div class=two>'+(wanted?joinBox+hostBox:hostBox+joinBox)+'</div><p id=error role=alert></p>';
 $('joinCode').value=wanted;$('error').textContent=notice;notice='';
 $('joinForm').onsubmit=e=>{
  e.preventDefault();const code=net.tidy($('joinCode').value);
  if(code.length!==4){$('error').textContent='Enter the 4-character room code.';return}
  me={code,token:net.secret()};write('friendsMe',me);enter()
 };
 $('create').onclick=()=>{
  const code=net.code();me={code,token:net.secret(),host:true};
  hosting=room.create(code);me.id=room.join(hosting,me.token).id;write('friendsMe',me);enter()
 }
}
function enter(){
 $('roomBar').hidden=false;$('barCode').textContent=me.code;
 if(me.host){hosting??=read('friendsHost');if(!hosting)return quit('');room.setUser(hosting,me.id,cloud.account()?.name);openHost();publish()}
 else{$('screen').innerHTML='<h1>JOINING '+me.code+'…</h1>';openGuest()}
}
function quit(why=''){
 wire?.stop();wire=link=hosting=view=me=squad=claimed=wantReady=wantName=typing=null;peers=new Map();
 for(const k of ['friendsMe','friendsHost','friendsSeat','friendsGame','friendsSeen','friendsSelect','friendsTaken'])write(k,null);
 notice=why;closeFrame();entry()
}
function people(extra){
 return '<ul class=people>'+view.players.map(p=>'<li class="'+(p.online?'':'off')+'"><span>'+squadName({teamName:p.name})+(p.user?'<small title="Has a profile">★ Profile</small>':'')+(p.host?'<small>Host</small>':'')+(p.id===me.id?'<small>You</small>':'')+(p.left?'<small>Left</small>':p.online?'':'<small>Offline</small>')+'</span>'+extra(p)+'</li>').join('')+'</ul>'
}
function draw(){
 if(!view||!mine())return;
 $('barCode').textContent=view.code;
 const y=window.scrollY;
 ({lobby:drawLobby,draft:drawDraft,play:drawBracket})[view.phase]();
 if(notice)$('screen').insertAdjacentHTML('beforeend','<p role=alert id=error>'+notice+'</p>');
 window.scrollTo(0,y)
}
function inviteURL(){const u=new URL('friends.html',location.href);u.search='?code='+view.code;return u.href}
// The name box lives in the lobby. Text being typed survives every lobby update.
const lastName=()=>{try{return localStorage.friendsName||''}catch{return ''}};
function takeName(){
 const n=(typing??$('myName').value).trim().slice(0,24);
 if(!n){$('nameNote').textContent='Enter your name first.';$('myName').focus();return null}
 try{localStorage.friendsName=n}catch{}
 return n
}
function wireName(){
 const box=$('myName'),save=$('saveName'),p=mine();
 box.value=typing??(p.named?p.name:lastName());
 const check=()=>{save.disabled=!box.value.trim()||p.named&&box.value.trim()===p.name};
 check();
 box.oninput=()=>{typing=box.value;$('nameNote').textContent='';check()};
 $('nameForm').onsubmit=e=>{
  e.preventDefault();const n=takeName();if(!n)return;
  wantName=n;typing=null;box.blur();save.disabled=true;send({t:'name',name:n})
 }
}
function drawLobby(){
 const unready=view.players.filter(p=>!p.ready&&(!hosting||p.id!==me.id));
 const old=$('myName'),focus=old&&document.activeElement===old?[old.selectionStart,old.selectionEnd]:null;
 $('screen').innerHTML='<div class=eyebrow>PLAY WITH FRIENDS</div><div class=box><label>ROOM CODE</label><div class=bigCode>'+view.code+'</div><button id=invite class=wide>Share invite link</button></div>'+
  (mine().user?'<div class=box>Playing as <b>'+squadName({teamName:mine().user})+'</b>. This bracket goes on your <a href="profile.html">profile</a>.</div>':'<form class=box id=nameForm><label for=myName>Your name</label><div class=nameRow><input id=myName maxlength=24 autocomplete=off placeholder="What friends will see"><button id=saveName>'+(mine().named?'Change name':'Set name')+'</button></div><p id=nameNote role=alert></p>'+(cloud.account()?'<p>Your profile is already in this room on another device or tab.</p>':'<p><a href="profile.html?back=friends">Log in or create a profile</a> to save this bracket. Your spot is held.</p>')+'</form>')+
  '<div class=box><h2>Players · '+view.players.length+' of '+room.limit+'</h2>'+people(p=>'<b class="'+(p.ready?'':'not')+'">'+(p.ready?'✓ READY':'NOT READY')+'</b>'+(hosting&&p.id!==me.id?'<button data-kick="'+p.id+'" aria-label="Remove '+p.name+'">✕</button>':''))+
  (hosting?'<button class=primary id=begin '+(view.players.length<2||unready.length?'disabled':'')+'>'+(view.players.length<2?'Waiting for a friend':unready.length===1?'Waiting for '+unready[0].name:unready.length?'Waiting for '+unready.length+' players':'Start draft')+'</button>':'<button class=primary id=ready aria-pressed='+mine().ready+'>'+(mine().ready?'Not ready? Tap to undo':'I’m ready')+'</button><p>'+(unready.length?'The draft can start once everyone is ready.':'Everyone is ready. Waiting for the host to start.')+'</p>')+
  '</div><p>Conferences and seeds are drawn at random when the draft starts. CPU champions fill the open spots, and one always gets the top seed and the bye.</p>';
 if($('myName'))wireName();if(focus&&$('myName')){$('myName').focus();$('myName').setSelectionRange(...focus)}
 $('invite').onclick=async()=>{
  const url=inviteURL();
  try{
   if(navigator.share)await navigator.share({title:'Ring Chaser',text:'Join my Ring Chaser room: '+view.code,url});
   else{await navigator.clipboard.writeText(url);$('invite').textContent='Link copied'}
  }catch(e){if(e.name!=='AbortError')$('invite').textContent=url}
 };
 if($('ready'))$('ready').onclick=()=>{
  const p=mine(),on=!p.ready;let n;
  if(on&&(!p.named||typing?.trim())){n=takeName();if(!n)return;wantName=n;typing=null}
  wantReady=on;$('ready').disabled=true;
  if(!send({t:'ready',on,name:n}))notice='Reconnecting to the host. Your status will be sent automatically.'
 };
 if(!hosting)return;
 $('begin').onclick=()=>{
  if(!mine().named||typing?.trim()){const n=takeName();if(!n)return;room.rename(hosting,me.id,n);typing=null}
  if(room.start(hosting))publish()
 };
 document.querySelectorAll('[data-kick]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.kick;
  for(const [c,pid] of peers)if(pid===id){c.send({t:'kicked'});peers.delete(c);setTimeout(()=>c.close(),400)}
  room.leave(hosting,id);publish()
 })
}
function drawDraft(){
 const p=mine(),left=view.waiting.length,ready=view.players.filter(q=>q.ready).length;
 $('screen').innerHTML='<div class=eyebrow>'+p.conf+' · #'+p.seed+' SEED</div><h1>'+(p.ready?'SQUAD LOCKED IN':'YOU’RE IN THE '+p.conf)+'</h1>'+
  (p.ready?'<p>The bracket opens when everyone is ready.</p>':'<p>You drew the #'+p.seed+' seed. Draft 17 players and units, then lock in your squad.</p><button class=primary id=draftNow>'+(read('friendsSelect')?.room===roomKey()?'Resume draft':'Start your draft')+'</button>')+
  '<div class=box><h2>Ready · '+ready+' of '+view.players.length+'</h2>'+people(q=>'<b class="'+(q.ready?'':'not')+'">'+(q.left?'':q.ready?'✓ READY':'Drafting '+q.picks+'/17')+'</b>')+
  (hosting&&ready?'<button class=primary id=begin>'+(left?'Start without '+left+' player'+(left>1?'s':''):'Start Wild Card round')+'</button>'+(left?'<p>Anyone still drafting is replaced by a CPU champion.</p>':''):'')+'</div>';
 if($('draftNow'))$('draftNow').onclick=openDraft;
 if(hosting&&ready)confirmTap($('begin'),left>0,()=>{if(room.begin(hosting))publish()})
}
// Actions that cut someone out need a second tap.
function confirmTap(b,risky,act){
 let ready=!risky;
 b.onclick=()=>{if(ready)return act();ready=true;b.textContent='Tap again to confirm'}
}
function teamRow(t,score,other,show){
 const f=teamOf(t),human=!f.y;
 return '<div class="wcTeam'+(human?' human':'')+(isMine(t)?' wcMine':'')+(show?score>other?' won':' lost':'')+'"><span class=wcSeed>#'+t.seed+'</span><img alt="" src="'+(human?'ring.webp':'helmets/'+pool[f.y].helmet+'.webp')+'"><strong>'+teamName(t)+'</strong><b>'+(show?score:'')+'</b></div>'
}
// Save my finished bracket once. Both players keep their own copy, and a meeting counts when the copies agree.
function saveBracket(){
 if(!view.run||read('friendsSaved')===view.run||!cloud.account()||mine().user?.toLowerCase()!==cloud.account().id)return;
 const squad=read('friendsSelect'),last=view.rounds.length-1;
 if(squad?.room!==roomKey()||!slots.every(k=>squad.roster[k]))return;
 try{
  const run=records.fromRoom(view,me.id,squad,r=>r<last||seen().rounds.includes(r));
  if(run){write('friendsSaved',view.run);cloud.save(view.run,run)}
 }catch{}
}
function drawBracket(){
 saveBracket();
 const last=view.rounds.length-1,shown=r=>r<last||seen().rounds.includes(r),mineNow=myGame(last),open=shown(last);
 const label=r=>playoffs.rounds[r]+(r<2?" round":""),title=playoffs.rounds[last],g=view.rounds[last];
 let top='';
 if(!open&&mineNow>=0){
  const m=g[mineNow],foe=isMine(m.a)?m.b:m.a;
  top='<div class=box><h2>'+title+'</h2><p>You face the '+(teamOf(foe).y?'':'player-drafted ')+'<b>'+teamName(foe)+'</b>, the '+(last===3?foe.conf+' champion':'#'+foe.seed+' seed')+'.</p><button class=primary data-watch="'+last+','+mineNow+'">Play '+title+'</button></div>'
 }else if(!open){
  top='<div class=box><h2>'+title+'</h2><p>'+(mine().out?'A CPU champion took your spot because the round started before you locked in.':'You’re out of the bracket.')+' Watch any game live, or show the results.</p><button class=primary id=reveal>Show results</button></div>'
 }else if(last===3){
  const win=room.winner(g[0]);
  top='<div class="box champ"><img src="cup.svg" alt=""><h1>'+teamName(win)+'</h1><p>'+(isMine(win)?'You won the ring!':'Super Bowl champions')+' · '+Math.max(...g[0].score)+'–'+Math.min(...g[0].score)+'</p></div>'
 }else if(mineNow>=0){
  const won=isMine(room.winner(g[mineNow]));
  top='<div class=box><h2>'+(won?'You advance!':'Eliminated')+'</h2><p>'+(won?'The '+label(last+1)+' starts when the host continues.':'You can still watch the rest of the bracket.')+'</p></div>'
 }
 if(hosting){
  const names=view.waiting.filter(id=>id!==me.id).map(id=>view.players.find(p=>p.id===id).name),busy=view.waiting.includes(me.id);
  if(open&&last<3)top+='<button class=primary id=next>'+(names.length?'Continue without waiting':'Start '+label(last+1))+'</button>'+(names.length?'<p>Still playing: '+names.join(', ')+'</p>':'');
  else if(open)top+='<button class=primary id=again>New draft, same room</button>';
 }
 $('screen').innerHTML='<div class=eyebrow>PLAY WITH FRIENDS</div><h1>PLAYOFF BRACKET</h1>'+top+
  view.rounds.map((games,r)=>{
   const block=c=>games.map((m,i)=>({m,i})).filter(({m})=>r===3||m.a.conf===c).map(({m,i})=>{
    const show=shown(r),own=isMine(m.a)||isMine(m.b);
    return '<div class="fg'+(own?' mine':'')+'">'+teamRow(m.a,m.score[0],m.score[1],show)+teamRow(m.b,m.score[1],m.score[0],show)+(show||mineNow<0?'<button data-watch="'+r+','+i+'">'+(show?'Watch replay':'Watch game')+'</button>':'')+'</div>'
   }).join('');
   const bye=c=>r?'':'<div class=wcBye>'+teamRow({conf:c,seed:1},0,0,false)+'<b>BYE</b></div>';
   return '<section class=box><h2>'+playoffs.rounds[r]+'</h2>'+(r===3?'<div class="confs one"><div>'+block()+'</div></div>':'<div class=confs>'+['AFC','NFC'].map(c=>'<div><h3>'+c+'</h3>'+bye(c)+block(c)+'</div>').join('')+'</div>')+'</section>'
  }).reverse().join('');
 document.querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>watch(...b.dataset.watch.split(',').map(Number)));
 if($('reveal'))$('reveal').onclick=()=>{markSeen(last);send({t:'watched'});draw()};
 if($('next'))confirmTap($('next'),view.waiting.some(id=>id!==me.id),()=>{if(room.advance(hosting))publish()});
 if($('again'))$('again').onclick=()=>{room.lobby(hosting);publish()}
}
$('leave').onclick=()=>{
 if(!armed){armed=true;$('leave').textContent=me?.host?'Close room?':'Leave room?';setTimeout(()=>{armed=false;$('leave').textContent='Leave'},3000);return}
 armed=false;$('leave').textContent='Leave';
 if(hosting)for(const c of peers.keys())c.send({t:'closed'});else link?.send({t:'bye'});
 setTimeout(()=>quit(''),250)
};
me=read('friendsMe');
if(me)enter();else entry();
