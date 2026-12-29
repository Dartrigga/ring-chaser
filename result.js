function readResult(hash){
 if(hash.length>4096)throw Error();
 const d=JSON.parse(decodeURIComponent(hash.slice(1)));
 if(![0,1,2,3,4].includes(d.round)||!Array.isArray(d.score)||d.score.length!==2||d.score[0]===d.score[1]||
  !d.score.every(n=>Number.isInteger(n)&&n>=0&&n<500)||![d.name,d.opponent].every(n=>typeof n==='string'&&n.length<=40))throw Error();
 if(d.round!==4&&d.friends!==true){
  if(!Array.isArray(d.squad)||d.squad.length!==slots.length)throw Error();
  d.players=d.squad.map(([y,i])=>{
   if(!Number.isInteger(y)||!Number.isInteger(i)||!pool[y])throw Error();
   const t=pool[y],p=t.players.concat(t.legacy||[])[i];
   if(!p)throw Error();
   return y+' '+t.ab+' · '+p.n
  })
 }
 return d
}
function resultRow(id,name,value){
 const row=document.createElement('div'),score=document.createElement('b');
 row.className='stat';row.textContent=name;score.textContent=value;
 row.append(score);$(id).append(row)
}
function renderResult(d){
 const won=d.score[0]>d.score[1];
 $('round').textContent=['Wild Card','Divisional','Conference Championship','Super Bowl','Exhibition'][d.round]+(d.perfect===true?' · 20–0 Challenge':d.friends===true?' · Play with Friends':'');
 $('outcome').textContent=d.round===4||d.friends===true&&(d.round!==3||!won)?'Final score':won?(d.round===3?(d.perfect===true?'20–0! Perfect season':'Champions!'):'Victory!'):'Eliminated';
 resultRow('scores',d.name,d.score[0]);resultRow('scores',d.opponent,d.score[1]);
 if(d.round===3&&typeof d.mvp==='string')$('award').textContent='Super Bowl MVP · '+d.mvp.slice(0,50);
 if(d.players){
  const title=document.createElement('h2');title.textContent=d.name+' · Squad';$('squad').append(title);
  d.players.forEach((p,i)=>resultRow('squad',slots[i],p))
 }
}
try{renderResult(readResult(location.hash))}catch{$('award').textContent='This result link is incomplete. Ask the sender for a new link.'}
window.addEventListener('hashchange',()=>location.reload())
