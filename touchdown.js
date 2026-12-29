// Clear the scoring backdrop before resuming the drive feed.
const touchdown=(()=>{
 const tau=Math.PI*2;
 const moves={RB:'Mile High Salute',WR:'Griddy',TE:'Gronk Spike'};
 let current=0;
 function athlete(c,role,t){
  const color='#090e2c';
  c.fillStyle=c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';
  function oval(x,y,w,h,r=0){c.beginPath();c.ellipse(x,y,w,h,r,0,tau);c.fill()}
  function poly(...p){c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.closePath();c.fill()}
  function stroke(w,...p){c.beginPath();for(const [x,y] of p)c.lineTo(x,y);c.lineWidth=w;c.stroke()}
  function football(x,y,r){c.save();c.translate(x,y);c.rotate(r);c.beginPath();c.moveTo(-15,0);c.quadraticCurveTo(0,-17,15,0);c.quadraticCurveTo(0,17,-15,0);c.fill();c.restore()}
  // Solve a two-segment limb, keeping the end within reach.
  function limb(a,b,L,side,w){
   let dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
   d=Math.min(2*L,d);const h=side*Math.sqrt(L*L-d*d/4);
   const joint=[a[0]+ux*d/2-uy*h,a[1]+uy*d/2+ux*h],end=[a[0]+ux*d,a[1]+uy*d];
   stroke(w,a,joint);stroke(w*.74,joint,end);oval(...joint,w*.48,w*.48);return end
  }
  const x=0,y=126-6*Math.abs(Math.sin(t*5)),jump=0,lean=0,face=1,stance=10,shoulder=20;
  const feet=[[-23,201,0],[23,201,0]],hands=[[-53,y-78],[53,y-78]],ball=[53,y-80,.9];
  c.save();c.globalAlpha=.26;oval(x,211,61-jump/2,6);c.restore();
  for(const [i,s] of [-1,1].entries()){
   const [fx,fy,angle]=feet[i],ankle=limb([x+s*stance,y],[fx,fy],41,-s,19);
   c.save();c.translate(...ankle);c.rotate(angle);c.scale(s,1);poly([-6,-5],[5,-5],[10,1],[18,4],[18,9],[-7,9]);c.restore()
  }
  const sx=x+lean,sy=y-43;
  poly([x-17,y+5],[sx-26,sy-4],[sx+26,sy-4],[x+17,y+5]);oval(x,y,20,14);oval(sx,sy,29,13);
  for(const [i,s] of [-1,1].entries()){
   const start=[sx+s*shoulder,sy];oval(...start,12,13);
   const h=limb(start,hands[i],27,role==='WR'?-1:-s,14);oval(...h,6,7)
  }
  stroke(17,[sx,sy],[sx+face*4,sy-17]);
  c.save();c.translate(sx+face*4,sy-23);c.scale(face,1);c.rotate(lean*.014);
  oval(0,0,16,17);poly([-16,0],[-14,11],[-1,15],[6,5],[18,-2],[17,-6]);
  stroke(3,[13,-3],[21,1],[19,13],[8,15],[2,7]);stroke(2,[5,6],[21,6]);c.restore();
  if(ball)football(...ball)
 }
 function kick(c,t){
  const hit=t>=.66,flight=Math.min(1,t/.86);
  function line(color,w,...pts){
   c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';
   c.beginPath();c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.stroke()
  }
  // End-on goalposts with a padded base and contrasting rim.
  const frame=[[-57,18],[-57,133],[57,133],[57,18]];
  for(const [color,w] of [['#321139',11],[hit?'#fffda1':'#ffd328',6]]){
   line(color,w,[0,210],[0,133]);line(color,w,...frame)
  }
  line('#270d36',23,[0,206],[0,175]);line('#d9216c',14,[0,206],[0,175]);
  line('#fff5b5',2,[-3,203],[-3,175]);
  const pos=f=>[-102+145*f-28*f*f,193-355*f+201*f*f];
  for(let j=3;j>0;j--){
   const f=flight-j*.05;
   if(f>0&&flight<1)line('#fffbbe',2*(4-j),pos(f),pos(f+.05))
  }
  const [x,y]=pos(flight),size=1.55-flight*.98;
  c.save();c.translate(x,y);c.scale(size,size);c.rotate(-1+flight*12);
  c.beginPath();c.moveTo(-22,0);c.quadraticCurveTo(0,-23,22,0);c.quadraticCurveTo(0,23,-22,0);c.closePath();
  c.fillStyle='#ae421d';c.fill();c.strokeStyle='#250e26';c.lineWidth=3;c.stroke();
  for(const x of [-14,14])line('#fff6d3',3,[x,-4],[x,4]);
  line('#fff6d3',2,[-7,-3],[7,-3]);
  for(let j=-5;j<=5;j+=5)line('#fff6d3',1.6,[j,-5],[j,0]);
  c.restore();
  if(hit){
   const u=(t-.66)/.34;
   for(const side of [-1,1])for(let i=0;i<5;i++){
    const angle=i*.69-1.38;
    const at=d=>[side*(57+d*Math.cos(angle)),68+d*Math.sin(angle)+12*u*u];
    line(i%2?'#fff':'#ffdf38',4,at(9+u*29),at(20+u*29))
   }
  }
 }
 function play(player,canvas,fieldGoal=false){
  const id=++current,role=player?.p,c=canvas.getContext('2d'),begin=performance.now();
  const duration=fieldGoal?1100:1500;
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage=canvas.parentElement;
  stage.classList.add('scored','freeze');
  window.arcadeSound?.('reveal');
  function draw(now){
   if(id!==current)return;
   const progress=Math.max(0,(now-begin)/duration);
   c.clearRect(0,0,canvas.width,canvas.height);
   if(progress>=1)return;
   c.save();c.scale(2,2);c.translate(160,12);
   c.globalAlpha=Math.min(1,(1-progress)*10);
   if(fieldGoal)kick(c,still?.88:progress);
   else if(shadows.tracks[role])shadows.draw(c,role,still?shadows.still[role]:progress*3);
   else athlete(c,role,still?.86:progress*3);
   c.restore();
   if(!still)requestAnimationFrame(draw)
  }
  draw(begin);
  return new Promise(res=>setTimeout(()=>{
   if(id===current){
    current++;
    stage.classList.remove('scored');stage.classList.remove('freeze');
    c.clearRect(0,0,canvas.width,canvas.height)
   }
   res()
  },duration))
 }
 return {play,moves}
})();
