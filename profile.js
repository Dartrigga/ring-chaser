// Profile page: log in, career statistics, favorite players and head-to-head history.
const esc=s=>String(s).replace(/[&<>"'`]/g,c=>'&#'+c.charCodeAt(0)+';');
const page=$('page'),args=new URLSearchParams(location.search),wanted=args.get('u');
const back=args.get('back')==='friends'?'friends.html':null;
const modeName={playoffs:'Playoffs',season:'20–0 Challenge',friends:'Play with Friends'};
const day=t=>t?new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'';
const pct=(w,l)=>w+l?Math.round(100*w/(w+l))+'%':'—';
const champ=y=>y+' '+pool[y].team;
const person=n=>'<a href="profile.html?u='+encodeURIComponent(n)+'">'+esc(n)+'</a>';
const foe=f=>typeof f==='number'?champ(f):f[0]==='@'?person(f.slice(1)):esc(f.slice(1));
const roundName=r=>r<0?'Regular season':playoffs.rounds[r];
const tile=(v,label,note='')=>'<div class=tile><b>'+v+'</b><span>'+label+'</span>'+(note?'<small>'+note+'</small>':'')+'</div>';
const box=(title,html)=>'<section class=box><h2>'+title+'</h2>'+html+'</section>';
const mark=g=>'<span class='+(g.won?'won':'lost')+'>'+(g.won?'W ':'L ')+g.f+'–'+g.a+'</span>';

function gate(kind='logIn',message=''){
 $('logout').hidden=true;
 const join=kind==='signUp';
 page.innerHTML='<div class=gate><div class=eyebrow>PROFILE</div><h1>'+(join?'CREATE A PROFILE':'LOG IN')+'</h1><div class=box><div class=tabs role=tablist><button role=tab id=tabIn aria-selected='+!join+'>Log in</button><button role=tab id=tabUp aria-selected='+join+'>Create profile</button></div>'+
  '<form id=form><label for=user>'+(join?'Username':'Username or email')+'</label><input id=user name=username autocomplete=username autocapitalize=none spellcheck=false maxlength='+(join?16:254)+' required>'+
  '<label for=pass>Password</label><input id=pass name=password type=password autocomplete='+(join?'new-password':'current-password')+' required>'+
  (join?'<label for=again>Password again</label><input id=again type=password autocomplete=new-password required><label for=email>Email (optional)</label><input id=email type=email autocomplete=email autocapitalize=none spellcheck=false maxlength=254><p class=soft>Only used to reset your password, and never shown to other players. If you add one, you’ll log in with it. <b>Without an email, a forgotten password can’t be reset.</b></p>':'')+
  '<button class=primary id=send>'+(join?'Create profile':'Log in')+'</button><p id=error role=alert></p>'+(join?'':'<button type=button id=forgot class=text>Forgot password?</button>')+'</form></div>'+
  '<p class=soft>'+(join?'Usernames are 3 to 16 letters, numbers or underscores. Other players with a profile can see your username and stats.':'A profile keeps your results, favorite players and head-to-head record. You can still play without one.')+'</p></div>';
 $('error').textContent=message;
 $('tabIn').onclick=()=>gate('logIn');$('tabUp').onclick=()=>gate('signUp');if(!join)$('forgot').onclick=()=>reset($('user').value);
 $('form').onsubmit=async e=>{
  e.preventDefault();
  if(join&&$('pass').value!==$('again').value){$('error').textContent='Those passwords don’t match.';return}
  $('send').disabled=true;$('error').textContent='';
  try{await cloud[kind]($('user').value.trim(),$('pass').value,join?$('email').value:undefined);if(back)location.replace(back);else start()}
  catch(e){$('send').disabled=false;$('error').textContent=e.message}
 }
}
function reset(typed=''){
 page.innerHTML='<div class=gate><div class=eyebrow>PROFILE</div><h1>RESET PASSWORD</h1><div class=box><form id=form><label for=email>The email on your profile</label><input id=email type=email autocomplete=email autocapitalize=none spellcheck=false maxlength=254 required><button class=primary id=send>Email me a reset link</button><p id=error role=alert></p><button type=button id=toLogin class=text>Back to log in</button></form></div><p class=soft>This only works if you added an email. A profile with just a username can’t be reset.</p></div>';
 if(typed.includes('@'))$('email').value=typed.trim();
 $('toLogin').onclick=()=>gate('logIn');
 $('form').onsubmit=async e=>{
  e.preventDefault();$('send').disabled=true;$('error').textContent='';
  try{await cloud.forgot($('email').value);$('error').textContent='If a profile uses that email, a reset link is on its way. Check your spam folder too. After choosing a new password, come back and log in with your email.'}
  catch(e){$('error').textContent=e.message}
  $('send').disabled=false
 }
}
async function account(){
 const host=$('account');let c;
 try{c=await cloud.contact()}catch{host.innerHTML='<p>Couldn’t load your email settings.</p>';return}
 const form='<form id=mailForm><label for=newMail>'+(c.email?'New email':'Email')+'</label><input id=newMail type=email autocomplete=email autocapitalize=none spellcheck=false maxlength=254 required><label for=nowPass>Current password</label><input id=nowPass type=password autocomplete=current-password required><button id=saveMail>Send confirmation link</button></form>';
 host.innerHTML=(c.email?'<p>'+esc(c.email)+' · <span class='+(c.confirmed?'won>Confirmed':'lost>Not confirmed')+'</span></p>'+(c.confirmed?'':'<button id=resend>Resend confirmation link</button>')+'<details><summary>Change email</summary>'+form+'</details>':'<p>Add an email so you can reset a forgotten password. Other players never see it.</p>'+form)+'<p id=mailNote class=soft role=alert></p>';
 const note=t=>$('mailNote').textContent=t;
 if($('resend'))$('resend').onclick=async()=>{$('resend').disabled=true;try{await cloud.confirmEmail();note('Sent. Check your spam folder too.')}catch(e){note(e.message);$('resend').disabled=false}};
 $('mailForm').onsubmit=async e=>{
  e.preventDefault();$('saveMail').disabled=true;note('');
  try{await cloud.setEmail($('newMail').value,$('nowPass').value);$('nowPass').value='';note('Open the link we sent to finish. After that, log in with your email instead of '+(c.email?'the old one.':'your username.'))}
  catch(e){note(e.message)}
  $('saveMail').disabled=false
 }
}
function stats(s,own){
 if(!s.count)return box('No finished runs yet','<p>'+(own?'Finish a run in any mode while you’re logged in and it shows up here. Games from before you made this profile aren’t included.':'This player hasn’t finished a run yet.')+'</p>');
 const best=s.best,g=x=>x.f+'–'+x.a+(x.won?' vs ':' to ')+(typeof x.foe==='number'?champ(x.foe):esc(x.foe.slice(1)));
 return box('Career','<div class=tiles>'+
  tile(s.titles,'Super Bowl titles',s.finals+(s.finals===1?' Super Bowl reached':' Super Bowls reached'))+
  tile(s.pw+'–'+s.pl,'Playoff record',pct(s.pw,s.pl)+' won')+
  tile(s.count,'Runs finished',pct(s.titles,s.count-s.titles)+' ended in a title')+
  tile(s.streak.best,'Longest win streak','Now at '+s.streak.now)+
  tile(s.pf.toFixed(1),'Points per game',s.pa.toFixed(1)+' allowed')+
  tile(best.ovr,'Best team overall',day(best.at))+
  (s.biggest?tile('+'+(s.biggest.f-s.biggest.a),'Biggest win',g(s.biggest)):'')+
  (s.closest?tile('−'+(s.closest.a-s.closest.f),'Closest loss',g(s.closest)):'')+
  (s.high?tile(s.high.f,'Most points in a game',g(s.high)):'')+
  (s.rings.best>1?tile(s.rings.best,'Most titles in a row'):'')+
  (s.bestSeason?tile(s.bestSeason.wins+'–'+s.bestSeason.losses,'Best 20–0 run',s.perfect?s.perfect+' perfect':'' ):'')+
  (s.nemesis?tile(s.nemesis.l+(s.nemesis.l===1?' loss':' losses'),'Toughest opponent',champ(s.nemesis.y)):'')+'</div>')+
 box('By mode','<div class=scroll><table><tr><th>Mode<th class=n>Runs<th class=n>Titles<th class=n>Record</tr>'+Object.entries(s.modes).map(([m,x])=>'<tr><td>'+modeName[m]+'<td class=n>'+x.runs+'<td class=n>'+x.titles+'<td class=n>'+x.w+'–'+x.l+'</tr>').join('')+
  Object.entries(s.conf).map(([c,x])=>'<tr><td>As an '+c+' team<td class=n>'+x.runs+'<td class=n>'+x.titles+'<td class=n></tr>').join('')+'</table></div>')+
 box('Favorite players','<div class=scroll><table><tr><th>Player<th class=n>Drafted<th class=n>Win %<th class=n>Titles</tr>'+s.people.slice(0,10).map(p=>'<tr><td>'+esc(p.name)+'<small>'+p.pos+' · '+p.years.slice(0,4).join(', ')+'</small><td class=n>'+p.picks+'<td class=n>'+pct(p.w,p.l)+'<td class=n>'+p.titles+'</tr>').join('')+'</table></div><p class=soft>Most drafted teams: '+s.teams.slice(0,3).map(t=>champ(t.y)+' ('+t.picks+')').join(', ')+'</p>')
}
function history(s){
 if(!s.count)return '';
 const finish=r=>r.title?r.mode==='season'&&r.wins===20&&!r.losses?'20–0':'Champion':r.playoff.length?'Lost '+(r.playoff.find(g=>!g.won)?.r===3?'Super Bowl':roundName(r.playoff.find(g=>!g.won)?.r??0)):'Regular season';
 return box('Recent runs',s.runs.slice(-15).reverse().map(r=>'<details class=run><summary><b>'+modeName[r.mode]+'</b><span class='+(r.title?'won':'lost')+'>'+finish(r)+'</span><span>'+r.wins+'–'+r.losses+'</span></summary><p class=soft>'+day(r.at)+' · '+r.conf+' · '+r.ovr+' overall</p><ul>'+r.games.map(g=>'<li>'+mark(g)+' '+foe(g.foe)+(g.r<0?'':' · '+roundName(g.r))+'</li>').join('')+'</ul><p class=soft>'+r.team.map(x=>esc(x.p.n)+' ’'+x.y.slice(2)).join(', ')+'</p></details>').join(''))
}
function versusText(v){
 const spare=v.waiting?'<small>'+v.waiting+(v.waiting===1?' game':' games')+' not confirmed yet</small>':'';
 return {record:v.w+v.l?v.w+'–'+v.l:'—',rooms:v.further+'–'+v.behind+(v.even?'–'+v.even:''),spare}
}
async function headToHead(me,runs){
 const list=records.opponents(runs),host=$('h2h');
 if(!list.length){host.innerHTML='<p>Finish a Play with Friends bracket with someone else who has a profile, and your record against them shows up here.</p>';return}
 let shown=0;
 host.innerHTML='<div class=scroll><table id=rivals><tr><th>Player<th class=n>Head-to-head<th class=n>Went further</tr></table></div><p class=soft>Head-to-head counts games you played against each other. Went further compares how deep you each got in the same bracket. A result counts once both players’ devices have saved it.</p><button id=more hidden>Show more</button>';
 const more=async()=>{
  const part=list.slice(shown,shown+=10);$('more').hidden=true;
  const rows=await Promise.all(part.map(async([n])=>{
   try{const t=versusText(records.versus(runs,await cloud.shared(n),me,n));return '<tr><td>'+person(n)+t.spare+'<td class=n>'+t.record+'<td class=n>'+t.rooms+'</tr>'}
   catch{return '<tr><td>'+person(n)+'<td class=n colspan=2>Couldn’t load</tr>'}
  }));
  $('rivals').insertAdjacentHTML('beforeend',rows.join(''));$('more').hidden=shown>=list.length
 };
 $('more').onclick=more;await more()
}
const finder='<form class=find id=find><input id=findName aria-label="Find a player" placeholder="Find a player by username" maxlength=16 autocapitalize=none autocomplete=off spellcheck=false><button>Find</button></form><p id=findNote class=soft role=alert></p>';
function wireFinder(){
 $('find').onsubmit=async e=>{
  e.preventDefault();const n=$('findName').value.trim();$('findNote').textContent='';
  try{
   const p=await cloud.profile(n);
   if(p)location.href='profile.html?u='+encodeURIComponent(p.name);else $('findNote').textContent='No player has that username.'
  }catch(e){$('findNote').textContent=e.message}
 }
}
async function start(){
 const a=cloud.account();if(!a)return gate();
 $('logout').hidden=false;
 const other=wanted&&cloud.valid(wanted)&&wanted.toLowerCase()!==a.id?wanted.toLowerCase():null;
 page.innerHTML='<div class=eyebrow>PROFILE</div><h1>'+esc(other||a.name)+'</h1><p id=loading>Loading…</p>';
 try{
  await cloud.flush();
  if(other){
   const p=await cloud.profile(other);
   if(!p){page.innerHTML='<div class=eyebrow>PROFILE</div><h1>PLAYER NOT FOUND</h1><p><a href="profile.html">Back to your profile</a></p>';return}
   const [theirs,mine]=await Promise.all([cloud.runs(other),cloud.runs(a.id)]),s=records.summary(theirs),v=records.versus(mine,theirs,a.id,other),t=versusText(v);
   page.innerHTML='<div class=eyebrow>PLAYER PROFILE</div><h1>'+esc(p.name)+'</h1><p class=soft>Joined '+day(p.joined)+' · <a href="profile.html">Your profile</a></p>'+
    box('You vs '+esc(p.name),v.rooms||v.waiting?'<div class=tiles>'+tile(t.record,'Your head-to-head record')+tile(v.w+v.l?((v.pf-v.pa)/(v.w+v.l)).toFixed(1):'—','Average margin')+tile(v.rooms,v.rooms===1?'Bracket together':'Brackets together')+tile(t.rooms,'Went further')+'</div>'+(v.waiting?'<p class=soft>'+t.spare+'</p>':'')+
     (v.games.length?'<div class=scroll><table><tr><th>Date<th>Round<th class=n>Score</tr>'+v.games.map(g=>'<tr><td>'+day(g.at)+'<td>'+roundName(g.r)+'<td class=n>'+mark(g)+'</tr>').join('')+'</table></div>':'<p>You’ve shared a bracket but haven’t met in a game yet.</p>'):'<p>You haven’t finished a bracket together yet.</p>')+stats(s,false)+history(s);
   return
  }
  const [p,runs]=await Promise.all([cloud.profile(a.id),cloud.runs(a.id)]),s=records.summary(runs);
  page.innerHTML='<div class=eyebrow>YOUR PROFILE</div><h1>'+esc(a.name)+'</h1><p class=soft>Joined '+day(p?.joined)+'</p>'+stats(s,true)+box('Head-to-head',finder+'<div id=h2h><p>Loading…</p></div>')+history(s)+box('Password recovery','<div id=account><p>Loading…</p></div>');
  wireFinder();await Promise.all([headToHead(a.id,runs),account()])
 }catch(e){
  if(!cloud.account())return gate('logIn',e.message);
  page.innerHTML='<div class=eyebrow>PROFILE</div><h1>'+esc(a.name)+'</h1><p role=alert>'+esc(e.message)+'</p><button id=retry>Try again</button>';$('retry').onclick=start
 }
}
$('logout').onclick=()=>{cloud.logOut();wanted?location.replace('profile.html'):gate()};
start();
