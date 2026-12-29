// One complete game, independent of display speed. Team 0 receives first unless specified.
function football(lineups,off,def,rand=Math.random,first=0,detail=true,scale=1){
 const score=[0,0],low=[0,0],q4=[false,false],events=[],stats=[{},{}],cache=[{},{}],poss=[0,0];
 let half,starter,ball,remaining,ot=false,otPoss=0,halfScore,q3Score,period,seconds;
 const lead=i=>score[i]-score[1-i];
 function mark(){
  for(let i=0;i<2;i++){low[i]=Math.min(low[i],lead(i));if(half===2&&remaining<=900&&lead(i)<0)q4[i]=true}
 }
 function timestamp(){
  if(ot){period=5+Math.floor((-remaining)/900);seconds=900-((-remaining)%900)}
  else {period=2*half-(remaining>900?1:0);seconds=remaining>900?remaining-900:remaining}
 }
 function record(msg,side,player,td=false,delta=0){
  if(!detail)return;
  timestamp();events.push({period,seconds,msg,side,player,td,delta,score:score.slice(),yards:ball})
 }
 function credit(side,slot,k,amount=1){
  if(!detail)return;
  const s=stats[side][slot]??={};s[k]=(s[k]||0)+amount
 }
 function choose(w){let r=rand()*100;return w.findIndex(n=>(r-=n)<0)}
 function driveOne(i){
  const j=1-i,a=lineups[i],start=ball;
  poss[i]++;
  let n=0,summary='',next,side=i,p,td=false,points=0,returnTD=false;
  const gap=lead(i);
  if(!ot&&half===2&&gap>0&&remaining<=70){remaining=0;record('Kneel down',i);return j}
  while(true){
   n++;
   const late=!ot&&remaining<=120,urgent=late&&(half===1||gap<=0);
   const mode=ot?(otPoss>0?(gap< -3?'needOT':gap===0?'ot3':'normal'):'normal'):
    urgent?(half===2&&gap< -3?'need':half===2&&gap>=-2?'tie':'hurry'):'normal';
   const shift=half===2&&!late?(gap>=10?.08:gap<=-10?-.08:0):0;
   const key=mode+shift;
   const z=cache[i][key]??=drives.model(a,lineups[j],off[i],def[j],25,mode,true,shift,scale);
   const speed=urgent?1:1.42;
   const set=z.branches(ball,ot?Infinity:Math.floor(remaining/speed));
   let ticket=rand(),v=set.find(b=>(ticket-=b.w)<=0)||set.at(-1);
   const was=remaining;
   remaining-=Math.min(ot?Infinity:remaining,Math.round(v.sec*speed));
   if(!ot&&remaining>0&&remaining<5&&!urgent&&v.id>=0)remaining=0;
   if(half===2&&was>900&&remaining<=900){mark();q3Score=score.slice()}
   const id=v.id;
   next=v.y;
   if(id===-1||id===0){
    const run=!v.desc.startsWith('Final')&&rand()<1/(1+Math.exp(-Math.log(z.r/(1-z.r))-.045*(z.m.run-z.m.pass)));
    const slot=run?(a[5].p==='RB'&&rand()<.25?5:1):[2,3,4,1,5][choose(matchup.targets[off[i]])];
    const gain=(id===0?100:v.y)-ball;
    credit(i,slot,run?'Rush yd':'Rec yd',gain);
    if(!run)credit(i,0,'Pass yd',gain);
    if(id===-1){ball=v.y;continue}
    td=true;p=a[slot];points=6;summary=run?p.n+' rush':a[0].n+' to '+p.n;
    credit(i,slot,'TD');if(!run)credit(i,0,'Pass TD')
   }else if(id===1||id===2){
    summary=a[15].n+' · '+v.desc+(id===1?' good':' missed');credit(i,15,'FGA');
    if(id===1){points=3;credit(i,15,'FG')}
   }else if(id===3){summary=v.desc+' · '+a[16].n;credit(i,16,'Punts')}
   else if(id===4||id===5){
    const slot=id===4?11+Math.floor(rand()*4):8+Math.floor(rand()*3);
    p=lineups[j][slot];summary=(id===4?'INT · ':'Fumble recovery · ')+p.n;
    if(id===4)credit(i,0,'INT thrown');
    credit(j,slot,id===4?'INT':'Recovery');
    const ret=Math.floor(-Math.log(1-rand())*(id===4?15:10));
    if(next+ret>=100){returnTD=td=true;side=j;points=6;next=25;summary+=' · return';credit(j,slot,'TD')}
    else{next+=ret;summary+=' · '+ret+' yd return'}
   }else if(id===7){side=j;points=2;summary='Safety'}
   else summary=drives.names[id];
   score[side]+=points;
   if(td){
    const margin=lead(side),finished=ot&&(returnTD||otPoss>0&&margin>0)||half===2&&remaining===0&&(margin>0||margin< -2);
    summary+=' · TD';
    if(!finished){
     const two=(half===2&&remaining<=600||ot)&&[-2,1,5,12].includes(margin);
     const z2=side===i?z:drives.model(lineups[side],lineups[1-side],off[side],def[1-side],25,'normal',true,0,scale);
     const made=rand()<(two?1/(1+Math.exp(.12-.045*(.6*z2.m.run+.4*z2.m.pass))):z2.pat);
     const add=made?(two?2:1):0;score[side]+=add;points+=add;
     if(!two){credit(side,15,'PAT att');if(made)credit(side,15,'PAT')}
     summary+=(two?' · 2PT':' · PAT')+(made?' good':' failed')
    }
   }
   break
  }
  mark();ball=start;record(summary,i,p,td,points);
  if(detail)Object.assign(events.at(-1),{n,next,scoredBy:side});
  ball=next;
  if(!ot&&half===2&&remaining>5&&remaining<=120&&points&&lead(side)<0){
   remaining-=5;
   const recover=rand()<.08;
   ball=recover?45:55;record(recover?'Onside recovered':'Onside failed',side);
   return recover?side:1-side
  }
  return returnTD?i:j
 }
 for(half=1;half<=2;half++){
  starter=half===1?first:1-first;ball=25;remaining=1800;
  while(remaining>0)starter=driveOne(starter);
  if(half===1){halfScore=score.slice();record('Halftime',null)}
 }
 if(score[0]===score[1]){
  ot=true;starter=rand()<.5?0:1;ball=25;remaining=0;
  do{
   const prev=starter;
   starter=driveOne(starter);otPoss++;
   if(otPoss===1&&lead(prev)<0)break
  }while(otPoss<2||score[0]===score[1])
 }
 const winner=score[0]>score[1]?0:1;
 return {winner,score,halfScore,q3Score,ot,otPoss,poss,deficit:-low[winner],fourth:q4[winner],events,stats}
}
