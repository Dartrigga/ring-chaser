// Signed matchup margins. A positive number favors the offense.
const matchup=(()=>{
 const rush=[.64,.44,.28],targets=[[24,18,24,20,14],[28,22,20,15,15],[32,26,14,10,18]];
 const cover={WR1:{CB1:75,FS:25},WR2:{CB2:75,FS:25},TE:{SS:55,LB:45},RB:{LB:75,SS:25},
    'FLEX-WR':{CB2:40,FS:35,SS:25},'FLEX-TE':{SS:50,LB:50},'FLEX-RB':{LB:70,SS:30}};
 const keys=['WR1','WR2','TE','RB','FLEX'];
 function possession(att,opp,off=1,def=1){
  const grade=(p,i)=>p.plans?.[i]??p.o;
  const A=Object.fromEntries(slots.slice(0,7).map((k,i)=>[k,grade(att[i],off)]));
  const B=Object.fromEntries(slots.slice(7,15).map((k,i)=>[k,grade(opp[i+7],def)]));
  B.LB=(B.LB1+B.LB2+B.LB3)/3;B.CB=(B.CB1+B.CB2)/2;
  const flex=att[5].p;
  const rows=[];
  function edge(label,attack,defense,formula){
   rows.push({label,attack,defense,formula,margin:attack-defense});
   return attack-defense
  }
  const line=(i,label)=>edge(label,.7*att[6].s[i][1]+.3*A.OL,.7*opp[7].s[i][1]+.3*B.DL,
   '70% '+att[6].s[i][0].toLowerCase()+' + 30% OL vs 70% '+opp[7].s[i][0].toLowerCase()+' + 30% DL');
  const runLine=line(0,'Run blocking'),passLine=line(1,'Pass protection');
  const carrier=edge('Ball carrier',flex==='RB'?.75*A.RB+.25*A.FLEX:A.RB,.8*B.LB+.2*B.SS,(flex==='RB'?'75% RB + 25% FLEX':'RB')+' vs 80% LB + 20% SS');
  const support=edge('TE blocking',A.TE,B.LB,'TE plan rating vs LB average');
  const qb=edge('Quarterback',A.QB,.4*B.FS+.35*B.CB+.25*B.LB,'QB vs 40% FS + 35% CB average + 25% LB');
  const routes=keys.map((k,i)=>{
   const weights=cover[k==='FLEX'?'FLEX-'+flex:k];
   const pairs=Object.entries(weights);
   return edge(k+(k==='FLEX'?' · '+flex:'')+' route',A[k],pairs.reduce((s,[key,w])=>s+w*B[key]/100,0),
    targets[off][i]+'% of targets vs '+pairs.map(([key,w])=>w+'% '+key).join(' + '))
  });
  const separation=routes.reduce((s,n,i)=>s+n*targets[off][i]/100,0);
  const run=.55*carrier+.35*runLine+.10*support+(def-1)*3.5;
  const pass=.35*qb+.25*passLine+.40*separation-(def-1)*2.75;
  return {rows,run,pass,separation,runShare:rush[off],edge:rush[off]*run+(1-rush[off])*pass}
 }
 function game(home,away,ho,hd,ao,ad){
  const left=possession(home,away,ho,ad),right=possession(away,home,ao,hd);
  return {left,right,net:left.edge-right.edge}
 }
 return {possession,game,targets,rush}
})();
