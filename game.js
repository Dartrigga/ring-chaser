try{state=JSON.parse(saves()[draftKey])}catch{} if(friends&&state?.room!==seat().room)state=null;
function fresh(){preview=false;state={conf:null,def:1,strategy:1,seen:[],left:1,rerollLimit:1,roster:{},year:null};if(friends)Object.assign(state,{conf:seat().conf,room:seat().room,teamName:seat().name})}
if(!state)fresh();state.def??=1;if(state.rerollLimit!==1){state.left=state.left===3?1:0;state.rerollLimit=1}
// Refresh any line picked before the full V3 pool shipped, keeping the rest of the draft.
if(state.roster.OL) state.roster.OL.p=pool[state.roster.OL.y].players.find(p=>p.p==='OL');
const isSafety=k=>k==='FS'||k==='SS';
const allPlayers=y=>pool[y].players.concat(pool[y].legacy||[]);
const prior=['S1','S2'].map(k=>state.roster[k]).filter(Boolean);
delete state.roster.S1;delete state.roster.S2;
for(const z of prior){
 const current=allPlayers(z.y).find(a=>isSafety(a.p)&&a.n===z.p.n);
 if(!current)throw Error('Missing saved safety '+z.p.n);
 const k=!state.roster[current.p]?current.p:current.p==='FS'?'SS':'FS';
 state.roster[k]={y:z.y,p:current};
}
for(const z of Object.values(state.roster))if(['LB','CB','FS','SS'].includes(z.p.p))z.p=allPlayers(z.y).find(a=>a.p===z.p.p&&a.n===z.p.n)||z.p;
const players=y=>pool[y].players,eligible=(p,k)=>isSafety(k)?isSafety(p.p):k==='FLEX'?['RB','TE','WR'].includes(p.p):k.startsWith(p.p),available=(p)=>(isSafety(p.p)?[p.p,p.p==="FS"?"SS":"FS"]:slots).filter(k=>!state.roster[k]&&eligible(p,k)),value=p=>p.plans?.[p.defense?state.def:state.strategy]??p.o,random=a=>a[Math.floor(Math.random()*a.length)],countPicks=()=>Object.keys(state.roster).length;
function options(same=false){return years.filter(y=>(!same||y!==state.year&&pool[y].fr===pool[state.year].fr)&&players(y).some(p=>available(p).length&&!picked(p)))}
function picked(p){return takenName(p)!=null||!['OL','DL'].includes(p.p)&&Object.values(state.roster).some(r=>r.p.n===p.n&&!(p.n==='Don Chandler'&&p.p!==r.p.p))}
const calls=['Down','Set','Here we go!'];
function reels(){
 return `<div class="reels" aria-hidden="true"><div><label>TEAM</label><div class="window" id="club"></div></div><div><label>YEAR</label><div class="window" id="season"></div></div></div>`
}
function face(y,team){
 if(!y)return '<div class="face hiddenFace">---</div>';
 const parts=pool[y].team.split(' '),name=parts.pop();
 return '<div class="face">'+(team?'<small>'+parts.join(' ')+'</small>'+name:y)+'</div>'
}
function booth(active=false){
 const last=Object.entries(state.roster).at(-1);
 return `<div class=hero><h2>PICK ${countPicks()+1}<br>OF 17</h2>${helmet()}</div>
 <div class="pad booth"><div class=kicker>${state.spin?.same?'FRANCHISE REROLL':'SUPER BOWL CHAMPIONS'}</div>
 <div class=chant id=chant role=status aria-atomic=true>${active?'':'Ready?'}</div>
 ${reels()}<div class=beats aria-hidden=true>${'<i></i>'.repeat(state.seen.length?1:3)}</div>
 ${active?'<button disabled class=primary>Rolling…</button>':'<button class=primary onclick="roll()">Roll team</button>'}
 <p>${last?'Last pick · '+last[1].p.n+' at '+last[0]:plans[state.strategy]}</p></div>`
}
function roll(same=false){
 if(!state.conf)return;
 if(state.spin||countPicks()>=17||same!==Boolean(state.year)||(same&&!state.left))return;
 const choices=options(same),winner=rollSeason(choices,same);if(!winner)return;
 // The draw is committed once. Both reels always read the same season key.
 const alternatives=choices.filter(y=>y!==winner),strip=[null];
 for(let i=0;i<(state.seen.length?8:16);i++){
  const next=alternatives.filter(y=>y!==strip.at(-1));
  strip.push(next.length?random(next):null)
 }
 if(same)state.left--;
 state.spin={winner,same,strip,started:Date.now()};
 render()
}
function animateRoll(){
 const spin=state.spin,quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const boxes=[$('club'),$('season')],bars=document.querySelectorAll('.beats i');
 const strip=spin.strip,first=!state.seen.length,duration=first?3000:1500;
 boxes.forEach((box,j)=>{box.innerHTML=strip.map(y=>face(!j&&spin.same&&!y?state.year:y,!j)).join('')});
 let phase=-1;
 function frame(){
  if(state.spin!==spin)return;
  const elapsed=Math.max(0,Date.now()-spin.started);
  if(elapsed>=duration){
   window.arcadeSound?.('reveal');state.year=spin.winner;state.seen.push(state.year);delete state.spin;
   render();$('panel').querySelector('h2').focus({preventScroll:true});return
  }
  const now=first?Math.floor(elapsed/1000):2;
  if(now!==phase){
   phase=now;window.arcadeSound?.('tick');$('chant').textContent=calls[now];
   if(!quiet)$('chant').animate([{transform:'scale(.82) skew(-6deg)',opacity:.35},{transform:'scale(1) skew(-6deg)',opacity:1}],{duration:210})
  }
  bars.forEach((b,i)=>b.style.setProperty('--pct',Math.max(0,Math.min(1,elapsed/duration*bars.length-i))));
  const pos=quiet?0:(strip.length-1)*(1-Math.pow(1-elapsed/duration,1.65));
  boxes.forEach(box=>box.style.setProperty('--offset',(-100*pos)+'%'));
  requestAnimationFrame(frame)
 }
 frame()
}
function take(i,k){if(state.spin||!state.year)return;const p=players(state.year)[i];if(!state.offer?.includes(i)||!p||picked(p)||!available(p).includes(k))return;if(friends)return claim(i,k);
 state.roster[k]={p,y:state.year};state.year=null;delete state.offer;
 render()}
function show(html){$('details').innerHTML=html;if(!$('pop').open)$('pop').showModal()}
function reset(){if(preview)return sample();if(!state.spin&&!state.seen.length){fresh();render();return}
 show('<h2>Restart draft?</h2><p>Your current picks will be cleared. You’ll get one new reroll.</p><button class=primary onclick="abandon();fresh();render();$(\'pop\').close()">Restart draft</button>')}
function rules(){if(perfect)return perfectRules();if(friends)return friendsRules();show(`<h2>How to play</h2><ol><li>Choose AFC or NFC for the first three rounds. The Super Bowl draws from the opposite conference. Stack the Box brings the strong safety closer to the line to defend the run. Lock Down drops the secondary deeper to defend the pass. Your gameplans and conference lock when you roll.</li><li>Press Roll for each pick. The first roll takes three seconds with “Down, Set, Here we go!” Later rolls and rerolls take 1.5 seconds with “Here we go!” Choose from all players and units in that season’s draft pool who fit an open slot. Select an open slot next to your pick. FLEX accepts a running back, receiver or tight end. Each line takes one slot. Pass rushers are included in the defensive line. FS means free safety and SS means strong safety. Each player’s primary role appears first. You can still pair any two safeties.</li><li>Use your one reroll per draft to draw another title season from the same franchise, including one you’ve already seen. On ordinary rolls, each previously seen season has one-tenth the weight of an unseen season. Each player can be selected once. Don Chandler may fill separate kicking and punting roles.</li><li>Fill all 17 slots. Select a jersey to inspect the player. Your bracket shows Wild Card matchups and the first-round bye. Win to reveal each new opponent. Opponents gain 3, 4, 6 and 7 rating points respectively from Wild Card through Super Bowl. Both teams’ form varies each game.</li></ol><a class=yellow href="ratings.html" target="_blank">Compare all three OL versions ↗</a><p><a href="odds.html" class=yellow>Explore playoff odds →</a></p>`)}
function method(){show(`<h2>About the ratings</h2><p>QB and RB use V2. WR and TE use V3. The numbers in the draft list show effectiveness for your selected plan. Tight ends and lines have plan-specific scores.</p><p>DL, LB, CB, FS and SS use V2. Safety, cornerback and linebacker ratings follow the defensive focus. Both specialists use their final ratings. Team OVR weights offense 47%, defense 47%, kicker 4% and punter 2%, normalized to the slots filled.</p><p>All 60 offensive lines use V3, including playoff performance, starter continuity, honors and a quarterback adjustment. Missing individual blocking grades use the corresponding team score.</p><p><a class=yellow href="defense.html">Browse all safeties and linebackers ↗</a></p><h3>Preview offense weights</h3><p>Each row shows Ground / Balanced / Air as percentages. The score during the draft uses filled slots only.</p>${slots.slice(0,7).map((k,i)=>'<div class=stat>'+k+'<b>'+weights.map(w=>w[i]).join(' / ')+'</b></div>').join('')}<p>These preview weights are provisional. The score is capped at 99.</p><h3>Uniforms</h3><p>Jersey numbers come from the season and playoff rosters at <a class=yellow href="https://www.profootballarchives.com/" target="_blank" rel="noopener">Pro Football Archives</a>. Field jerseys use simplified team colors. Helmet illustrations come from <a class=yellow href="https://www.sportslogos.net/" target="_blank" rel="noopener">Chris Creamer’s SportsLogos.Net</a>. Washington’s 1982 helmet uses the <a class=yellow href="https://www.sportslogos.net/logos/view/zh2dlesaa9i69f6flilx/Washington-Redskins-Logo/1982/Primary-Logo" target="_blank" rel="noopener">1982 mark</a>. Some helmet details vary from game-day equipment.</p><a class=yellow href="ratings.html" target="_blank">Compare OL versions ↗</a>`)}
function breakdown(p){
 if(isSafety(p.p))return '<p>'+(p.p==='FS'?'Free safety · 25% run / 75% coverage':'Strong safety · 45% run / 55% coverage')+(p.assigned?' · Game assignment from a '+p.roleSource+' listing':'')+'</p>';
 const d=p.detail;if(!d)return '';
 return `<details><summary>Linebacker V2.0 calculation</summary><p>Run support ${d.run} × 55% + coverage ${d.coverage} × 45% gives ${d.blend} before rounding the inputs.</p>
 ${d.percentile===null?'':'<p>Percentile among '+d.peers+' same-season '+(d.starter?'starters':'reserves')+' · '+d.percentile+'%. The model weights the percentile score on a 60–99 scale at 25% and the original blend at 75%, giving '+d.grade+'.</p>'}
 <p>${d.starter?'Starter':'Reserve'} · Reliability ${d.reliability}% · Honors +${d.bonus}. Final score before rounding and limits is ${d.raw}.</p><a class=yellow href="defense.html">All ratings and formula</a></details>`
}
function info(y,i){
 let p=allPlayers(y)[i];if(unit(p)===1&&p.p!=='DL')return defenderInfo(y,p);show(`<div class=kicker>${y} · ${pool[y].team} · ${p.p}${p.number?' #'+p.number:''}</div><h2>${p.n}</h2><p>${p.h?p.h.replace('-','′')+'″ · '+p.w+' lb · ':''}${p.o} OVR${p.p==='OL'?' · V3':['DL','LB','CB','FS','SS'].includes(p.p)?' · V2':''}</p>${breakdown(p)}${['OL','DL'].includes(p.p)?'':seasonTable(y,p)}${p.s.map(([l,v,g])=>'<div class=stat>'+l+'<b class="'+g+'">'+(v??'—')+'</b></div>').join('')}<p><span class=good>Good</span> · <span class=mid>Mid</span> · <span class=bad>Bad</span> ${p.p==='OL'?'by blocking component':'for the era'}</p>${p.plans&&unit(p)!==1?plans.map((l,j)=>'<div class=stat>'+l+'<b>'+p.plans[j]+'</b></div>').join(''):''}${p.p==='OL'?'<p><a class=yellow href="'+pool[y].artSource+'" target="_blank" rel="noopener">Helmet artwork ↗</a></p>':''}${p.starters?.length?'<p>'+p.starters.join(' · ')+'</p>':''}`)}
// Jersey, reveal panel, numerals, number keyline and sleeve band.
const kits={
 GB:'203731 FFB612 FFFFFF 203731 FFFFFF',NYJ:'126044 FFFFFF FFFFFF 126044 FFFFFF',
 KC:'E31837 FFB81C FFFFFF FFB81C FFFFFF',IND:'003A70 FFFFFF FFFFFF 003A70 FFFFFF',
 DAL:'FFFFFF 869397 003594 FFFFFF 003594',MIA:'008E97 FC4C02 FFFFFF FC4C02 FFFFFF',
 PIT:'101419 FFB612 FFFFFF 101419 FFB612',OAK:'121212 A5ACAF C4CBD1 121212 A5ACAF',
 SF:'AA0000 B3995D FFFFFF AA0000 FFFFFF',WAS:'773141 FFB612 FFFFFF FFB612 FFFFFF',
 CHI:'0B162A C83803 FFFFFF C83803 C83803',NYG:'0B3294 A71930 FFFFFF 0B3294 FFFFFF',
 DEN:'002244 FB4F14 FFFFFF FB4F14 FB4F14',LAR:'003594 FFD100 FFD100 FFD100 FFD100',
 BAL:'321464 9E7C0C FFFFFF D1AD50 13151B',NE:'002244 C60C30 FFFFFF B0B7BC B0B7BC',
 TB:'C8102E 514A44 FFFFFF 171717 FF7900',NO:'121316 D3BC8D E4CCA0 121316 D3BC8D',
 SEA:'002244 69BE28 C6D0D9 69BE28 69BE28',PHI:'004C54 A5ACAF FFFFFF 121820 A5ACAF'
};
function uniform(y){
 let code=pool[y].fr;
 const variants={1999:'00338D FFB612 FFB612 00338D FFB612',1994:'B00019 B3995D FFFFFF 151515 FFFFFF',2015:'FB4F14 002244 FFFFFF 002244 002244'};
 let palette=variants[y]||kits[code];
 if(code==='NYG'&&+y<2000)palette='123687 A71930 FFFFFF FFFFFF FFFFFF';
 const [body,accent,number,outline,stripe]=palette.split(' ').map(c=>'#'+c);
 return {body,accent,number,outline,stripe}
}
function banner(y){
 const {accent}=uniform(y);
 const lum=accent.slice(1).match(/../g).reduce((total,x,i)=>{
  const c=parseInt(x,16)/255;
  return total+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 },0);
 return '--secondary:'+accent+';--ink:'+(lum>.21?'#0a1425':'#fff')
}
function gameJersey(y,pos,n){
 const c=uniform(y),id='kit'+pos;
 const shape='M30 5 L41 2 Q50 9 59 2 L70 5 Q78 7 83 14 L97 34 L80 45 L74 37 L74 80 Q50 84 26 80 L26 37 L20 45 L3 34 L17 14 Q22 7 30 5Z';
 return `<svg class="jersey" viewBox="0 0 100 86" aria-hidden="true">
 <defs><linearGradient id="${id}light" x2="0" y2="1"><stop stop-color="white" stop-opacity=".25"/><stop offset=".28" stop-color="white" stop-opacity="0"/><stop offset=".76" stop-opacity="0"/><stop offset="1" stop-opacity=".28"/></linearGradient>
 <g id="${id}body"><path d="${shape}" fill="${c.body}" stroke="#0d1926" stroke-width="2"/>
 <path d="M7 29L23 39M93 29L77 39" stroke="${c.stripe}" stroke-width="5"/>
 <path d="M11 23L26 33M89 23L74 33" stroke="${c.accent===c.body?c.number:c.accent}" stroke-width="3"/>
 <path d="M23 12Q30 21 26 37L27 78L33 52L30 27ZM77 12Q70 21 74 37L73 78L67 52L70 27Z" fill="#000" opacity=".22"/>
 <path d="M40 3 Q50 7 60 3 Q59 12 50 16 Q41 12 40 3" stroke="${c.stripe}" stroke-width="2.5" fill="#111b28"/>
 <path d="${shape}" fill="url(#${id}light)"/></g></defs>
 ${['OL','DL'].includes(pos)?'<use href="#kit${pos}body" transform="translate(-9 2) scale(.62)"/><use href="#kit${pos}body" transform="translate(47 2) scale(.62)"/>':''}
 <use href="#${id}body"/><text x="50" y="64" text-anchor="middle" font-family="Bar" font-size="${['OL','DL'].includes(pos)?34:48}" fill="${c.number}" stroke="${c.outline}" stroke-width="2.5" paint-order="stroke" textLength="${n.length>1?39:20}" lengthAdjust="spacingAndGlyphs">${n}</text></svg>`
}
function helmet(y){
 if(y)return `<img class="helmet real" src="helmets/${pool[y].helmet}.webp" alt="${y} ${pool[y].team} helmet">`;
 const ink='#14243b',c='ffbf24';
return `<svg class=helmet viewBox="0 0 265 203" aria-hidden=true><defs><linearGradient id=paint x2=".32" y2="1"><stop stop-color="#fff"/><stop offset=".27" stop-color="#${c}"/><stop offset=".69" stop-color="#${c}"/><stop offset="1" stop-color="#121b2a"/></linearGradient></defs>
<g stroke="#111d32" stroke-width="5" stroke-linejoin="round"><path fill="#25334b" d="M50 97L126 82 162 161 89 168Z"/>
<path fill="url(#paint)" d="M31 89Q32 39 82 22C161-5 230 31 230 107Q230 146 206 165L151 176Q129 180 122 149L108 111Q105 100 90 99L35 100Q27 99 31 89Z"/>
<path fill="#14243b" d="M40 85L104 90Q119 93 123 107L135 139 121 146 108 111Q105 100 90 99L31 97Z"/>
<path fill="none" stroke-width="9" d="M65 90Q69 40 134 15"/><path fill="none" stroke="#fff9" stroke-width="3" d="M78 84Q83 44 149 16"/>
<path fill="none" stroke="#fff8" stroke-width="5" d="M117 30Q180 18 210 66"/>
<path fill="#182538" d="M190 47l-13 -5 5 6 12 4Z"/><circle fill="#536079" cx="155" cy="139" r="10"/><circle fill="#0b1424" cx="154" cy="139" r="4"/></g>
<text x="167" y="110" text-anchor="middle" fill="${ink}" font-family="Bar" font-size="62" transform="rotate(6 167 100)">★</text>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path id=mask d="M124 129L28 132Q12 132 13 145L15 168Q16 176 27 179L92 189 131 158M17 153L95 163 128 147M33 133L36 179M80 132L93 188M120 113L65 112 48 131" stroke="#132037" stroke-width="10"/><use href="#mask" stroke="#c2d2df" stroke-width="5"/></g><circle cx="124" cy="130" r="7" fill="#f6fbff" stroke="#506378" stroke-width="3"/></svg>`}
function shirt(k){return `<svg viewBox="0 0 90 74" aria-hidden=true><path d="M31 4Q45 20 59 4L73 9 87 27 72 39 67 33 67 69H23V33L18 39 3 27 17 9Z" fill="#0b352d88" stroke="currentColor" stroke-width="2" stroke-dasharray="5 3" stroke-linejoin="round"/><path d="M45 29V49M35 39H55" stroke="currentColor" stroke-width="3"/></svg>`}
function score(g=-1){
 let total=0,sum=0;
 slots.forEach((k,i)=>{const a=state.roster[k];if(!a||g>=0&&unit(a.p)!==g)return;
 const w=i<7?.47*weights[state.strategy][i]:i<15?.47*defenseWeights[i-7]:i===15?4:2;
 total+=w;sum+=w*value(a.p)});
 return total?Math.min(99,Math.round(sum/total)):'—'
}
function rollSeason(choices,same,rng=Math.random){
 if(!choices.length)return;
 if(same)return choices[Math.floor(rng()*choices.length)];
 const weights=choices.map(y=>state.seen.includes(y)?1:10);
 let ticket=rng()*weights.reduce((a,b)=>a+b,0);
 return choices[weights.findIndex(w=>(ticket-=w)<0)]
}
function board(){
 if($("lineupJump"))$("lineupJump").textContent="Lineup · "+countPicks()+"/17";
 const coords=formation();
 const pieces=slots.map((k,i)=>{let a=state.roster[k],style=spot(coords[i]);
 if(!a)return `<button disabled class=slot style="${style}">${shirt(k)}<span>${k}</span></button>`;
 const idx=allPlayers(a.y).findIndex(p=>p.n===a.p.n&&p.p===a.p.p),p=allPlayers(a.y)[idx];
 const n=String(p.number||k),surname=['OL','DL'].includes(p.p)?pool[a.y].ab+' '+p.p:p.n.split(' ').slice(1).join(' ');
 return `<button class="slot drafted" style="${style}" onclick="info(${a.y},${idx})" aria-label="${k} ${p.n} ${p.number?'number '+n:''}, ${a.y} ${pool[a.y].team}, ${value(p)} overall, stats">
 ${gameJersey(a.y,k,n)}
 <span class="nameplate"><b>${surname}</b><strong>${value(p)}</strong></span>
 <small>${k} · ${pool[a.y].ab} ’${a.y.slice(-2)}</small></button>`
 });
 $('roster').innerHTML=pieces.slice(0,15).join('');
 $('special').innerHTML='<b> SPECIAL TEAMS </b>'+pieces.slice(15).join('');
 $('progress').innerHTML=slots.map((k,i)=>'<i class="'+(i<countPicks()?'on':'')+'"></i>').join('');
 $('plan').textContent=planName();$('count').innerHTML=countPicks()+' <small>/ 17</small>';$('tries').innerHTML=state.left+' <small>/ 1</small>';$('rating').textContent=score()
}

function setConf(c){
 if(state.conf&&(state.seen.length||state.spin||state.series))return;
 state.conf=c;render()
}
function conferences(){
 if(friends)return '<div class=kicker>RANDOM DRAW</div><p class=seatLine>You’re the <b>#'+seat().seed+' seed</b> in the <b>'+state.conf+'</b>.</p>';
 return '<div class=kicker>'+(perfect?'':'PLAYOFF ')+'CONFERENCE</div><div class="choices conference">'+['AFC','NFC'].map(c=>`<button aria-pressed="${state.conf===c}" onclick="setConf('${c}')">${c}</button>`).join('')+'</div>'
}
// Percentage centers in the same order as slots. Special teams keep their strip.
const offensiveLooks=[
 [[50,76],[50,91],[12,76],[88,76],[26,61],[74,61],[50,61]],
 [[38,89],[62,89],[12,86],[88,86],[25,63],[75,63],[50,66]],
 [[50,91],[26,91],[12,61],[88,61],[32,76],[70,76],[50,61]]
];
const defensiveLooks=[
 [[50,39],[16,24],[39,24],[62,24],[12,39],[88,39],[50,9],[85,24]],
 [[50,39],[26,24],[50,18],[74,24],[12,39],[88,39],[26,9],[74,9]],
 [[50,39],[17,24],[50,24],[83,24],[12,9],[88,9],[37,9],[63,9]]
];
function formation(){
 return [...offensiveLooks[state.strategy],...defensiveLooks[state.def],[28,50],[72,50]]
}
function spot([x,y]){return 'left:'+x+'%;top:'+y+'%'}
function formationPreview(){
 const coords=formation();
 return '<div class="formationPreview" aria-hidden="true">'+slots.slice(0,15).map((k,i)=>
  '<span style="'+spot(coords[i])+'">'+k+'</span>').join('')+'</div>'
}
function planName(){
 return (state.conf?state.conf+' · ':'')+plans[state.strategy]+' · '+defPlans[state.def]
}
function choose(key,i){
 if(preview||state.spin||state.seen.length||!['strategy','def'].includes(key)||![0,1,2].includes(i))return;
 state[key]=i;
 const coords=formation();
 for(const selector of ['#roster .slot','.formationPreview span']){
  document.querySelectorAll(selector).forEach((el,j)=>{
   el.style.left=coords[j][0]+'%';el.style.top=coords[j][1]+'%'
  })
 }
 $('plan').textContent=planName();
 document.querySelectorAll('[data-choice='+key+']').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
 try{saves()[draftKey]=JSON.stringify(state)}catch{}
}
function choices(key,names){return '<div class=choices>'+names.map((name,i)=>'<button data-choice="'+key+'" aria-pressed="'+(i===state[key])+'" onclick="choose(\''+key+'\','+i+')">'+name+'</button>').join('')+'</div>'}
function editSquadName(){
 if(preview||state.spin)return;
 show('<form id="nameForm"><h2>Team name</h2><input aria-label="Team name" id="squadName" maxlength="24" placeholder="My Team" autocomplete="off"><button class="primary" type="submit">Save name</button></form>');
 $('squadName').value=state.teamName||'';
 $('squadName').focus();
 $('nameForm').onsubmit=e=>{
  e.preventDefault();nameSquad($('squadName'));$('pop').close();render()
 }
}
function nameSquad(input){
 if(preview)return;
 state.teamName=input.value.slice(0,24);
 $('headline').textContent=squadName(state);
 try{saves()[draftKey]=JSON.stringify(state)}catch{}
}
function start(){
 return `<div class=hero><h2>60 TEAMS.<br>17 PICKS.</h2>${helmet()}</div><div class="pad settings">${friends?'':`<label class=squadLabel for=squadName>Team name</label><input id=squadName maxlength="24" autocomplete="off" placeholder="My Team" value="${state.teamName?squadName(state):''}" oninput="nameSquad(this)">`}<h2>Choose your gameplan</h2><p>Choose a strategy to preview the formation. Both plans lock on your first roll.</p>${conferences()}<div class=kicker>OFFENSE</div>${choices('strategy',plans)}<div class=kicker>DEFENSE</div>${choices('def',defPlans)}${formationPreview()}<button class=primary ${state.conf?"":"disabled"} onclick="roll()">${state.conf?"Roll team":"Choose AFC or NFC"}</button>${friends?'':'<button class=example onclick="sample()">View a sample lineup</button>'}</div>`
}
function rollOffer(y){
 const order=['QB','RB','WR','TE','OL','DL','LB','CB','FS','SS','K','P'];
 return players(y).map((p,i)=>({p,i}))
  .filter(({p})=>available(p).length&&!picked(p))
  .sort((a,b)=>order.indexOf(a.p.p)-order.indexOf(b.p.p)||value(b.p)-value(a.p))
  .map(({i})=>i)
}
function switchUnit(g){
 if(state.spin||!state.year||$('unitTab'+g).disabled)return;
 groups.forEach((_,i)=>{
  const tab=$('unitTab'+i);
  tab.setAttribute('aria-selected',String(i===g));
  tab.tabIndex=i===g?0:-1;
  $('unitList'+i).hidden=i!==g
 });
 $('unitTab'+g).focus({preventScroll:true})
}
function unitKey(e,g){
 const enabled=groups.map((_,i)=>i).filter(i=>!$('unitTab'+i).disabled);
 const n=enabled.length,j=enabled.indexOf(g);
 const next={ArrowRight:(j+1)%n,ArrowLeft:(j+n-1)%n,Home:0,End:n-1}[e.key];
 if(next===undefined)return;
 e.preventDefault();switchUnit(enabled[next])
}
function draft(){
 const y=state.year,t=pool[y],more=options(true).length,can=state.left&&more;
 const lists=groups.map((_,g)=>state.offer.filter(i=>unit(t.players[i])===g));
 const active=lists.findIndex(list=>list.length);
 return `<div class="team reveal" style="${banner(y)}"><div><div class=kicker>PICK ${countPicks()+1} OF 17 · <strong>${y}</strong></div><h2 tabindex="-1">${t.team.split(' ').slice(0,-1).join(' ')}<br>${t.team.split(' ').at(-1)}</h2></div>${helmet(y)}</div><div class=pad><div class=bar>Choose 1 of ${state.offer.length}<button class=reroll ${can?'':'disabled'} onclick="roll(true)">↻ Reroll (${state.left})</button></div><div class=hint>${!state.left?'No rerolls left.':!more?'No other eligible title season for this franchise.':'Use your only reroll for another '+t.team.split(' ').at(-1)+' season.'}</div>
 <div class="choices tabs" role="tablist" aria-label="Eligible players and units">
 ${lists.map((list,g)=>`<button type=button role=tab id=unitTab${g} aria-controls=unitList${g} aria-selected="${g===active}" tabindex="${g===active?0:-1}" ${list.length?'':'disabled'} onclick="switchUnit(${g})" onkeydown="unitKey(event,${g})">${g===2?'Special Teams':groups[g]} (${list.length})</button>`).join('')}
 </div>
 ${lists.map((list,g)=>`<div role=tabpanel id=unitList${g} aria-labelledby=unitTab${g} ${g===active?'':'hidden'}>
 ${list.map(i=>{const p=t.players[i];return `<div data-i=${i} class=row><span class=tag>${p.p}</span><span class=name>${p.n}</span><button class=info aria-label="Stats for ${p.n}" onclick="info(${y},${i})">i</button><span class=num>${value(p)}</span>${available(p).map(k=>`<button class=pick aria-label="Draft ${p.n} at ${k}" onclick="take(${i},'${k}')">${k}</button>`).join('')}</div>`}).join('')}</div>`).join('')}<div class=hint>Choose a position to draft. Ratings include gameplan effects.</div></div>`
}
function sample(){
 if(state.spin)return;
 if(preview){state=original;preview=false;if(location.hash==='#sample')history.replaceState(null,'',location.pathname+(location.search||''));render();return}
 original=state;state={...state,year:null,roster:{},seen:[],left:1,rerollLimit:1};preview=true;
 const selections=[[1984,'Montana'],[1998,'Davis'],[1994,'Rice'],[2021,'Kupp'],[2022,'Kelce'],[1993,'Smith'],[1991],[2015],[2000,'Lewis'],[1985,'Singletary'],[2002,'Brooks'],[2013,'Sherman'],[2018,'Gilmore'],[1989,'Lott'],[2008,'Polamalu'],[2003,'Vinatieri'],[1986,'Landeta']];

 slots.forEach((k,i)=>{const [year,match]=selections[i],y=String(year),p=players(y).find(p=>eligible(p,k)&&(!match||p.n.includes(match)));if(!p)throw Error(k);state.roster[k]={p,y};state.seen.push(y)});
 render()
}
// Place the weighted draws in a valid seven-seed field. Only first-round
// pairings are displayed. Re-seeding pairs the bye team with the lowest survivor.
function seedWildCard(conf,series){
 const pairs=[[2,7],[3,6],[4,5]],field=Array(8).fill(null);
 const me=random([2,3,4,5,6,7]);
 field[me]='user';field[9-me]=series[0];
 const survivors=[1,...pairs.map(pair=>pair.includes(me)?me:random(pair))].sort((a,b)=>a-b);
 const div=survivors[3-survivors.indexOf(me)];
 field[div]=series[1];
 field[random(survivors.filter(s=>s!==me&&s!==div))]=series[2];
 const spare=years.filter(y=>playoffs.teams[y].conference===conf&&!series.includes(y));
 for(let i=1;i<=7;i++){
  if(field[i])continue;
  const distinct=spare.filter(y=>!field.some(t=>pool[t]?.fr===pool[y].fr));
  const y=random(distinct.length?distinct:spare);
  field[i]=y;spare.splice(spare.indexOf(y),1)
 }
 return field
}
function wildCard(field,conf){
 const team=i=>{
  const y=field[i],mine=y==='user',t=pool[y];
  return `<div class="wcTeam${mine?' wcMine':''}"><span class=wcSeed>#${i}</span><img alt="" src="${mine?'ring.webp':'helmets/'+t.helmet+'.webp'}"><strong>${mine?squadName(state):y+' '+t.team}</strong></div>`
 };
 return `<section class=wild aria-label="${conf} Wild Card bracket">
 <h2 class=routeTitle>${conf} WILD CARD</h2>
 <div class=wcBye>${team(1)}<b>BYE</b></div>
 ${[[2,7],[3,6],[4,5]].map(([a,b])=>`<div class="wcPair${[field[a],field[b]].includes('user')?' wcActive':''}"><div>${team(a)}${team(b)}</div><span aria-hidden=true class=wcLink></span><span aria-label="Winner to be decided" class=wcUnknown>?</span></div>`).join('')}
 <p>Win to reveal your next opponent.</p></section>`
}
function savedRun(){
 if(preview||!state.series)return null;
 try{
  const season=JSON.parse(saves()[runKey]);
  if(season?.key===JSON.stringify([state.series,state.roster,state.strategy,state.def]))return season
 }catch{}
 return null
}
function savedLoss(){return savedRun()?.loss??null}
// A 20–0 season that already has a loss goes on the profile when the player drafts again.
function abandon(){if(perfect&&typeof records!=='undefined')records.saveSolo(state,savedRun(),true,true)}
function redraft(){
 abandon();
 if(perfect||savedLoss())try{saves().removeItem(runKey)}catch{}
 fresh();render();$('panel').scrollIntoView({block:'start'})
}
function friendsRules(){show(`<h2>Play with Friends</h2><ol><li>Everyone drafts at the same time from all 60 champions. Once someone drafts a player, nobody else in the room can take him, in any season. Each season’s line is one pick too.</li><li>Your conference and seed are drawn at random. The top seed and its bye always go to a CPU team.</li><li>Choose your gameplans, then fill 17 slots with one reroll, exactly like Playoffs.</li><li>Lock in your squad. When everyone is ready, the host starts the Wild Card round. Win to stay in the bracket. The lowest seed left always plays the highest.</li></ol><p>CPU champions fill the open seeds. They gain 3, 4, 6 and 7 rating points by round against a player. Games between two players are even.</p>`)}
// The host confirms every pick, so two players can never leave with the same person.
let claiming=null;
function claim(i,k){
 if(claiming)return;
 claiming={y:state.year,k};
 document.querySelectorAll('#panel .pick,#panel .reroll').forEach(b=>b.disabled=true);
 const row=document.querySelector('#panel .row[data-i="'+i+'"] .name');if(row)row.textContent+=' · Drafting…';
 tellRoom({ring:'claim',slot:k,ref:[+state.year,i]})
}
function markTaken(){
 loadTaken();
 if(claiming||state.spin||!state.year)return;
 let open=0;
 document.querySelectorAll('#panel .row[data-i]').forEach(row=>{
  const p=players(state.year)[+row.dataset.i],who=takenName(p);
  if(who==null){open++;return}
  if(row.classList.contains('gone'))return;
  row.classList.add('gone');row.querySelectorAll('.pick').forEach(b=>b.disabled=true);
  row.querySelector('.name').textContent=p.n+' · Taken by '+who
 });
 if(!open)render()
}
function hostPicks({picks,denied}){
 let changed=false;
 for(const [k,[y,i]] of Object.entries(picks||{})){
  if(!slots.includes(k)||state.roster[k]||!allPlayers(y)?.[i])continue;
  state.roster[k]={p:allPlayers(y)[i],y:String(y)};changed=true;
  if(state.year===String(y)&&!state.spin){state.year=null;delete state.offer}
 }
 const lost=claiming&&denied?.slot===claiming.k;
 if(changed||lost)claiming=null;
 if(changed||lost)render();
 if(lost&&!changed)$('panel').querySelector('.pad')?.insertAdjacentHTML('afterbegin','<p class=tooLate role=alert>Someone just took that player. Choose another.</p>')
}
if(friends){
 window.addEventListener('message',e=>{
  if(e.source!==window.parent||e.origin!==location.origin)return;
  if(e.data?.ring==='taken')markTaken();
  else if(e.data?.ring==='picks')hostPicks(e.data)
 });
}
function lockSquad(button){
 button.disabled=true;button.textContent='Locked in';
 tellRoom({ring:'squad',strategy:state.strategy,def:state.def})
}
function perfectRules(){show(`<h2>20–0 Challenge</h2><ol><li>Pick AFC or NFC and your gameplans, then draft 17 players and units with one reroll, exactly like Playoffs.</li><li>Play a fast 17-game season against past champions, 11 from your conference and 6 from the other.</li><li>Go 17–0 to earn the top seed and a first-round bye. Win the Divisional round, Conference Championship and Super Bowl to finish 20–0.</li><li>One loss ends the perfect season. You can still play out the schedule for a final record.</li></ol><p>Games use the playoff engine and ratings. Regular season opponents play at their normal ratings. Playoff opponents gain 4, 6 and 7 rating points by round.</p><a href="odds.html" class=yellow>Explore playoff odds →</a>`)}
// The 20–0 squad page picks up wherever the season stands.
function perfectNext(){
 const run=savedRun(),r=seasonRecord(run);
 if(run?.loss)return '';
 if(r.losses){
  const y=run.season.schedule[r.firstLoss];
  return '<p>Record '+r.wins+'–'+r.losses+' · First loss in Week '+(r.firstLoss+1)+' to '+y+' '+pool[y].team+'</p><button class=primary onclick="redraft()">Draft Again?</button><a class=yellow href="season.html">'+(r.games<seasonGames?'Play out the season':'View season')+' →</a>'
 }
 if(r.games===seasonGames)return '<p>17–0. You earned the top seed and a bye.</p><a class="primary lablink" href="game-day.html?mode=20-0#playoffs">'+(run.wins>1?'Resume':'Start')+' playoffs</a>';
 return '<a class="primary lablink" href="season.html">'+(r.games?'Resume season · '+r.wins+'–0':'Start season')+'</a>'
}
function finish(){
 const loss=savedLoss(),ended=loss||friends||perfect&&seasonRecord(savedRun()).losses;
 return `<div class=hero><h2>${loss?'ELIMINATED':ended&&!friends?'SEASON<br>OVER':preview?'SAMPLE<br>LINEUP':'DRAFT<br>COMPLETE'}</h2>${helmet()}</div><div class=pad><div class=kicker>TEAM OVERALL</div><div class=score>${score()}</div>${groups.map((g,i)=>'<div class=stat>'+g+'<b>'+score(i)+'</b></div>').join('')}${loss?'<p>'+playoffs.rounds[loss.round]+' · Lost '+loss.score.join('–')+' to '+state.series[loss.round]+' '+pool[state.series[loss.round]].team+'</p><button class=primary onclick="redraft()">Draft Again?</button>':friends?'<button class=primary onclick="lockSquad(this)">Lock in squad</button>':perfect&&!preview&&state.series?perfectNext():!preview&&state.series?'<a class="primary lablink" href="game-day.html#playoffs">Start playoffs</a>'+wildCard(state.wildCard,state.conf):''}<p>Select a jersey for stats and ratings. ${preview?'This example won’t use your picks or rerolls.':''}</p>${ended?'':`<button class=primary onclick="${preview?'sample()':'fresh();render()'}">${preview?'Back to Squad':'Draft again'}</button>`}</div>`}
function render(){
 // Rebuild saved shortlists from the same season without spending a reroll.
 if(!preview&&state.year&&!state.spin){
  state.offer=rollOffer(state.year);
  // Friends may have emptied this offer. Roll again at no cost.
  if(friends&&!state.offer.length){state.year=null;delete state.offer}
 }
 if(!preview&&countPicks()===17&&!friends&&state.conf&&!state.series)state.series=playoffs.draw(state.conf);
 if(!preview&&!perfect&&state.series&&!state.wildCard)state.wildCard=seedWildCard(state.conf,state.series);
 const migrate=!preview&&!state.conf&&(state.seen.length||state.spin);

 if(!preview)try{saves()[draftKey]=JSON.stringify(state)}catch{}
 board();$('headline').textContent=preview?'SAMPLE LINEUP':state.teamName?squadName(state):countPicks()===17?'YOUR DREAM TEAM':'BUILD YOUR TEAM';$('panel').innerHTML=migrate?'<div class="pad settings"><h2>Choose your conference</h2><p>Your saved picks stay intact. This choice locks immediately.</p>'+conferences()+'</div>':state.spin?booth(true):state.year?draft():countPicks()===17?finish():countPicks()?booth():start();
 $('renameTeam').hidden=friends||preview||!!state.spin||!state.seen.length;
 $('renameTeam').textContent=state.teamName?'Rename team':'Name team';
 $('panel').scrollTop=0;
 $('example').textContent=preview?'Back to Squad':'Sample lineup';$('example').disabled=!!state.spin;
 if(migrate)return;
 if(state.spin)animateRoll();
 else if(!state.year&&countPicks()>0&&countPicks()<17){
  $('club').innerHTML=$('season').innerHTML=face(null);
  $('panel').querySelector('.primary').focus({preventScroll:true})
 }
 if(preview&&window.innerWidth<=760)$('board').scrollIntoView();else if(!preview&&(window.innerWidth<=760||$('panel').getBoundingClientRect().top<0)&&(state.spin||state.seen.length))$('panel').scrollIntoView({block:'start'})
}
// Compare with drafted position peers within five seasons. Use midranks for tied totals.
function sackGrade(y,p,side,n){
 if(n==null)return 'sample';
 const peers=years.filter(t=>Math.abs(t-y)<=5).flatMap(t=>players(t).filter(q=>q.p===p.p).map(q=>defenderSacks[t]?.[q.n]?.[side])).filter(v=>v!=null);
 if(!peers.length)return 'sample';
 const rank=peers.reduce((a,b)=>a+(b<n?1:b===n?.5:0),0)/peers.length;
 return rank<1/3?'bad':rank>=2/3?'good':'mid'
}
function seasonTable(y,p,extra=''){
 const [games,starts,postGames,postStarts]=appearances[y]?.[p.n]??[];
 const number=(label,n)=>'<td aria-label="'+label+' '+(n??'unavailable')+'">'+(n??'—')+'</td>';
 return `<table class="defstats"><thead><tr><th scope="col">Stat</th><th scope="col">Regular season</th><th scope="col">Playoffs</th></tr></thead><tbody>
 <tr><th scope="row">Games played</th>${number('Regular season games played',games)}${number('Playoff games played',postGames)}</tr>
 <tr><th scope="row">Games started</th>${number('Regular season games started',starts)}${number('Playoff games started',postStarts)}</tr>
 ${extra}</tbody></table>`
}
function defenderInfo(y,p){
 const lookup=new Map(p.s.map(([label,n,grade])=>[label.toLowerCase(),{n,grade}]));
 const sacks=defenderSacks[y]?.[p.n]??[null,null];
 sacks.forEach((n,i)=>lookup.set(i?'playoff sacks':'sacks',{n,grade:sackGrade(y,p,i,n)}));
 let missing=false;
 function cell(label){
  const v=lookup.get(label);
  if(v?.n==null){missing=true;return '<td aria-label="Unavailable">—</td>'}
  return '<td class="'+v.grade+'">'+v.n+'</td>'
 }
 function row([label,key]){
  return '<tr><th scope="row">'+label+'</th>'+cell(key)+cell('playoff '+key)+'</tr>'
 }
 const primary=[['Tackles','tackles'],['Tackles for loss','tfl'],['Sacks','sacks'],['Interceptions','interceptions'],['Forced fumbles','forced fumbles']];
 const extras=['Defensive snaps','Passes defended','Targets','Yards allowed'].filter(k=>lookup.has(k.toLowerCase())||lookup.has('playoff '+k.toLowerCase()));
 const table=rows=>'<table class="defstats"><thead><tr><th>Stat</th><th>Season</th><th>Playoffs</th></tr></thead><tbody>'+rows.map(row).join('')+'</tbody></table>';
 const main=seasonTable(y,p,primary.map(row).join('')),other=table(extras.map(k=>[k,k.toLowerCase()]));
 show(`<div class=kicker>${y} · ${pool[y].team} · ${p.p}${p.number?' #'+p.number:''}</div><h2>${p.n}</h2>
 <p>${p.h?p.h.replace('-','′')+'″ · '+p.w+' lb · ':''}${p.o} OVR</p>
 ${main}
 <p><span class=good>Good</span> · <span class=mid>Mid</span> · <span class=bad>Bad</span> for the era</p>
 ${y<1982?'<p>Pre-1982 sacks are unofficial.</p>':''}
 ${missing?'<p>— = unavailable in this season’s data</p>':''}
 ${extras.length?'<details><summary>More stats</summary>'+other+'</details>':''}`)
}
document.querySelector('.yard').innerHTML=[20,30,40,50].map((n,i)=>'<b style="top:'+20*(i+1)+'%"><span>'+n+'</span><span>'+n+'</span></b>').join('');render()

if(friends){
 document.documentElement.classList.add('inRoom');document.title='Ring Chaser • Friends draft';
 document.querySelector('.eyebrow').innerHTML='<i></i> PLAY WITH FRIENDS · '+state.conf+' #'+seat().seed+' SEED';
 tellRoom({ring:'draftReady'})
}
if(perfect){
 document.title='Ring Chaser • 20–0 Challenge';
 document.querySelector('.eyebrow').innerHTML='<i></i> 20–0 CHALLENGE · CHAMPIONSHIP DRAFT'
}
if(location.hash==='#sample'&&!state.spin)sample();
function jumpTo(id){$(id).scrollIntoView({block:'start'})}
function markPhoneTab(){
 const field=$('board').getBoundingClientRect();
 const onField=field.top<window.innerHeight*.5||window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3;
 $('lineupJump').classList.toggle('on',onField);
 $('lineupJump').previousElementSibling.classList.toggle('on',!onField)
}
window.addEventListener('scroll',markPhoneTab,{passive:true});
window.addEventListener('resize',markPhoneTab);
markPhoneTab();

window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
