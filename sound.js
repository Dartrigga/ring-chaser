(()=>{
const track=new Audio('kickoff.mp3?v=118');
track.loop=true;track.preload='none';track.volume=.56;
let ctx,started=false,offset=0,music=true,fx=true;
try{started=sessionStorage.selectStarted==='1';music=localStorage.selectMusic!=='off';fx=localStorage.selectFx!=='off';offset=Number(sessionStorage.selectTime)||0}catch{}
track.addEventListener('loadedmetadata',()=>{if(offset&&Number.isFinite(track.duration))track.currentTime=offset%track.duration});
const m=document.getElementById('music'),f=document.getElementById('fx');
function labels(){
 for(const [b,val,title] of [[m,music,'Background music'],[f,fx,'Sound effects']]){
 b.setAttribute('aria-pressed',String(val));b.title=title+(val?' on':' off');b.setAttribute('aria-label',title)
 }
}
function play(){
 if(music&&started&&!document.hidden&&track.paused)track.play().catch(()=>{});
}
let brass,restore;
function stopFanfare(){
 if(!brass)return;
 clearTimeout(restore);brass.disconnect();brass=null;track.volume=.56
}
window.stopFanfare=stopFanfare;
function fanfare(){
 stopFanfare();
 brass=ctx.createGain();brass.gain.value=.54;brass.connect(ctx.destination);
 track.volume=.13;
 const now=ctx.currentTime+.02;
 function voice(midi,beat,length,level,type){
  const o=ctx.createOscillator(),g=ctx.createGain(),a=now+beat*.155,b=a+length*.155;
  o.type=type;o.frequency.setValueAtTime(440*2**((midi-69)/12),a);
  g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(level,a+.016);
  g.gain.exponentialRampToValueAtTime(level*.7,b);g.gain.exponentialRampToValueAtTime(.0001,b+.17);
  o.connect(g);g.connect(brass);o.start(a);o.stop(b+.18)
 }
 for(const [beat,pitch,len] of [[0,67,.65],[1,67,.65],[2,67,.7],[3,72,2.4],[6,76,.8],[7,79,2.5],[10,77,.8],[11,79,.7],[12,84,5]]){
  voice(pitch,beat,len,.095,'square');voice(pitch-12,beat,len,.15,'triangle')
 }
 for(const [beat,chord,len] of [[0,[43,55,59],2.5],[3,[48,55,64],3.5],[7,[41,57,60],2.6],[10,[43,59,62],1.6],[12,[36,55,60,64,67],5]]){
  chord.forEach(p=>voice(p,beat,len,.09,'triangle'))
 }
 restore=setTimeout(stopFanfare,2900)
}
function sound(kind){
 if(!fx||!ctx||document.hidden)return;
 if(kind==='champion')return fanfare();
 const tones=({pick:[523,659,784,1047],reveal:[392,523,659,784],roll:[196,294,392],tap:[740,988],back:[554,370],tick:[330]})[kind]||[740,988];
 const step=tones.length>2?.062:.036;
 tones.forEach((hz,i)=>{
 const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*step;
 o.type=i%2?'triangle':'square';o.frequency.setValueAtTime(hz,t);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(i%2?.075:.034,t+.004);
 g.gain.exponentialRampToValueAtTime(.0001,t+step*2.2);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+step*2.3)
 })
}
window.arcadeSound=sound;
document.addEventListener('click',e=>{
 const b=e.target.closest('a,button,summary,select');if(!b||b.disabled)return;
 started=true;
 if(b===m)music=!music;if(b===f){fx=!fx;if(!fx)stopFanfare()}
 try{sessionStorage.selectStarted='1';localStorage.selectMusic=music?'on':'off';localStorage.selectFx=fx?'on':'off'}catch{}
 labels();if(music)play();else track.pause();
 if(!fx)return;
 try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state!=='running')ctx.resume().catch(()=>{});sound(b.matches('.pick')?'pick':b.matches('.primary,.reroll,.active')?'roll':b.matches('.x,#reset')?'back':'tap')}catch{}
},true);
function pause(){stopFanfare();try{sessionStorage.selectTime=track.currentTime}catch{}track.pause()}
window.addEventListener('pagehide',pause);
window.addEventListener('pageshow',play);
document.addEventListener('visibilitychange',()=>document.hidden?pause():play());
labels();play()
})();
