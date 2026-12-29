// Use the final game's recorded production only. Stable tie-break by lineup slot.
const championship=(()=>{
 let frame;
 function mvp(g){
  const w=g.winner;
  const candidates=Object.entries(g.stats[w]).map(([slot,stats])=>{
   const n=k=>stats[k]||0;
   const impact=.045*n('Pass yd')+4*n('Pass TD')-3*n('INT thrown')
    +.1*(n('Rush yd')+n('Rec yd'))+6*n('TD')+7*n('INT')+5*n('Recovery')
    +3*(+slot>=8&&+slot<=14?n('TD'):0)
    +3.5*n('FG')-1.5*(n('FGA')-n('FG'))+.5*n('PAT')-(n('PAT att')-n('PAT'));
   return {player:g.teams[w][slot],slot:+slot,stats,impact}
  });
  return candidates.sort((a,b)=>b.impact-a.impact||a.slot-b.slot)[0]
 }
 function clear(){
  if(frame!=null)cancelAnimationFrame(frame);
  frame=null;
  $('stage').classList.toggle('champion',false);
  $('mvp').hidden=true;$('mvp').innerHTML='';$('skip').hidden=false;
  window.stopFanfare?.()
 }
 function confetti(){
  const canvas=$('confetti'),c=canvas.getContext('2d');
  const scale=Math.min(2,window.devicePixelRatio||1);
  const w=canvas.clientWidth,h=canvas.clientHeight;
  canvas.width=w*scale;canvas.height=h*scale;c.scale(scale,scale);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palette=['#ffe947','#00ffce','#ff469c','#fef3dd','#ff8135','#b5ff38'];
  const pieces=Array.from({length:Math.round(w*.46)},(_,i)=>{
   const dir=i%2?1:-1;
   return {x:dir===1?0:w,y:h*.94,vx:dir*w*(.08+.48*Math.random()),vy:-h*(1.65+Math.random()*.95),
    delay:i%3===0?0:Math.random()*1.65,size:4+Math.random()*5,phase:Math.random()*6.28,
    spin:5+9*Math.random(),color:palette[Math.floor(Math.random()*palette.length)]}
  });
  const start=performance.now();
  function paint(now){
   const time=(now-start)/1000;
   c.clearRect(0,0,w,h);
   for(const p of pieces){
    const t=still?.5+p.phase*.12:time-p.delay;
    if(t<0)continue;
    const x=p.x+p.vx*(1-Math.exp(-t*1.2))+.04*w*Math.sin(t*4+p.phase)*Math.min(t,1);
    const y=p.y+p.vy*t+h*.98*t*t;
    if(y>h+10||y< -10)continue;
    c.save();c.translate(x,y);c.rotate(p.phase+t*p.spin*.5);c.fillStyle=p.color;
    c.fillRect(-p.size/2,-2,p.size,1+4*Math.abs(Math.sin(t*p.spin+p.phase)));c.restore()
   }
   if(!still&&time<4.5)frame=requestAnimationFrame(paint)
  }
  paint(start)
 }
 function show(g,team){
  const award=mvp(g);
  if(award){
   const {player:p,stats}=award;
   const line=Object.entries(stats).map(([k,v])=>'<span><b>'+v+'</b> '+k+'</span>').join('');
   $('mvp').innerHTML='<div class="award-medal" aria-hidden="true">★</div><div><small>SUPER BOWL MVP</small><h3>'+p.n+'</h3><div class="mvp-team">'+p.p+' · '+team+'</div><div class="mvp-line">'+line+'</div></div>';
   $('mvp').hidden=false
  }
  if(g.winner!==0&&!g.neutral)return;
  $('stage').classList.toggle('champion',true);
  $('cap').textContent='SUPER BOWL';$('note').textContent=(friends?'':(perfect?'20–0':'4–0')+'  ·  ')+g.score.join(' – ')+' FINAL';
  $('skip').hidden=true;
  confetti();window.arcadeSound?.('champion')
 }
 return {clear,show,mvp}
})();
