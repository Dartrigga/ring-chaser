// A series is a group of downs. The odds display and the random replay use this same tree.
const drives=(()=>{
const names=['Touchdown','Field goal','Missed FG','Punt','Interception','Lost fumble','Downs','Safety','Clock expires'];
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b)),sig=x=>1/(1+Math.exp(-x));
function model(att,opp,o,d,start,mode,fast=false,shift=0,scale=1){
 const m=matchup.possession(att,opp,o,d),k=att[15].o-80,p=att[16].o-80;
 if(scale!==1){
  const runShift=(d-1)*3.5,passShift=-(d-1)*2.75;
  m.run=(m.run-runShift)*scale+runShift+(o===0&&d===2?.6:0);
  m.pass=(m.pass-passShift)*scale+passShift;
  m.separation*=scale;
  for(const row of m.rows)row.margin*=scale;
  m.edge=m.runShare*m.run+(1-m.runShare)*m.pass;
 }
 const timed=['hurry','need','tie'].includes(mode),need=mode==='need'||mode==='needOT',win=mode==='tie'||mode==='ot3';
 const r=timed?m.runShare*.55:m.runShare+shift,b=1-r,E=r*m.run+b*m.pass;
 const [L,H,C,T,Q]=m.rows.map(a=>a.margin),W=m.separation;
 const pat=clamp(.86,.945+.0025*k,.995),fg=D=>clamp(.025,sig(3.4-.121*(D-30)+.046*k),.995);
 const pace=timed?18:[61,53,45][o],initial=timed?120:Infinity;
 const netPunt=clamp(32,41+.34*p,49);
 function branches(x,t){
  const out=[],add=(w,id,y,sec,desc)=>{if(w>0)out.push({w,id,y,sec,desc})};
  const goal=100-x,red=x>=80;
  if(t<pace+5 || (win&&goal<=20)){
   if(t>=5&&!need&&goal<=45){
    const D=goal+17,f=fg(D);
    add(f,1,25,5,D+' yd kick');add(1-f,2,Math.max(20,goal+7),5,D+' yd kick')
   }else if(t>=5){
    const hail=clamp(.003,.5*Math.exp(-goal/16+.035*m.pass),.85);
    add(hail,0,25,t,'Final throw');add(1-hail,8,null,t,'Final throw incomplete')
   }else add(1,8,null,t,'Time runs out');
   return out
  }
  const int=.022*b/.56*Math.exp(-.028*Q-.014*H-.012*W);
  const fum=.015*(r*Math.exp(-.035*C-.012*L)+b*Math.exp(-.028*H));
  const safety=x<=10?.024*(11-x)/10*Math.exp(-.04*(r*L+b*H)):0;
  const big=red?0:.115*(b/.56)**.85*Math.exp(.04*E+.015*b*W);
  const move=.59*Math.exp(.025*E+(red?.035*(10-goal):0));
  const stall=(red?.373:.258)*Math.exp(-.028*E);
  const turnover=Math.max(1,goal-5);
  add(int,4,Math.max(1,goal-12),pace,'Pass picked off');add(fum,5,turnover,pace,'Ball lost');add(safety,7,35,pace,'Tackled in end zone');
  function advance(w,n,sec,desc){
   add(w,n>=goal?0:-1,n>=goal?25:x+n,sec,desc+' · +'+Math.min(n,goal)+' yd')
  }
  for(const n of [32,43])advance(big/2,n,Math.min(22,pace),'Breakaway');if(red)advance(move,goal,pace,'Red zone');else for(const n of [12,19])advance(move/2,n,pace,'Series');
  const spot=Math.min(99,x+5),D=117-spot;
  const go=need?1:win&&D<=52?0:spot>=55?.10:spot>=45?.23:.025;
  const conv=sig(.16+.055*(.65*m.run+.35*m.pass));
  advance(stall*go*conv,10,pace+5,'Converted on fourth');
  add(stall*go*(1-conv),6,100-spot,pace+5,'Fourth down stopped');
  const kick=stall*(1-go);
  if(D<=62){
   const f=fg(D);
   add(kick*f,1,25,pace+5,D+' yd kick');add(kick*(1-f),2,Math.max(20,107-spot),pace+5,D+' yd kick')
  }else{
   const backed=Math.max(4,100-spot-Math.round(netPunt)),tb=clamp(0,(spot+netPunt-87)/20,.7);
   add(kick*tb,3,20,pace+5,'Punt · touchback');add(kick*(1-tb),3,backed,pace+5,'Punt · net')
  }
  const sum=out.reduce((s,v)=>s+v.w,0);
  for(const v of out)v.w/=sum;
  return out
 }
 const memo=new Map();
 function odds(x,t){
  const key=x+'-'+t;if(memo.has(key))return memo.get(key);
  const a=names.map(()=>0);
  for(const v of branches(x,t)){
   if(v.id<0)odds(v.y,t-v.sec).forEach((z,i)=>a[i]+=v.w*z);
   else a[v.id]+=v.w
  }
  memo.set(key,a);return a
 }
 function draw(rand=Math.random){
  let x=start,t=initial,elapsed=0,log=[],v;
  do{
   let pick=rand();const set=branches(x,t);
   v=set.find(z=>(pick-=z.w)<=0)||set.at(-1);
   elapsed+=v.sec;t-=v.sec;log.push({x,elapsed,...v});x=v.y
  }while(v.id<0);
  const res={log,id:v.id,next:v.y,elapsed};
  if(v.id===0){
   const run=!v.desc.startsWith('Final')&&rand()<sig(Math.log(r/b)+.045*(m.run-m.pass));
   let q=rand()*100;
   res.scorer=run?att[att[5].p==='RB'&&rand()<.25?5:1]:att[[2,3,4,1,5][matchup.targets[o].findIndex(w=>(q-=w)<0)]];
   res.play=run?'rush':'reception';
   res.extra=mode.startsWith('ot')?null:Number(rand()<pat)
  }
  return res
 }
 if(fast)return {branches,r,pat,m};
 const probs=odds(start,initial);
 return {probs,draw,fg,pat,netPunt,r,E,pace,branches,initial,ep:probs[0]*(6+(mode.startsWith('ot')?0:pat))+3*probs[1]-2*probs[7]}
}
return {model,names}
})();
