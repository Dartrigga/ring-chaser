// Self-contained result snapshots. Never send a future opponent or a game seed.
function shareSnapshot(){
 const data={name:ab(0),opponent:ab(1),score:run.score,round:series?round:4};
 if(live){data.round=live.round;data.friends=true;if(live.round===3)data.mvp=championship.mvp(run)?.player.n}
 if(series){
  if(perfect)data.perfect=true;
  data.squad=slots.map(k=>{
   const {y,p}=roster.roster[k],team=pool[y];
   return [Number(y),team.players.concat(team.legacy||[]).findIndex(q=>q.n===p.n&&q.p===p.p)]
  });
  if(round===3)data.mvp=championship.mvp(run)?.player.n
 }
 return data
}
function shareURL(data){
 const url=new URL('result.html',location.href);
 url.hash=encodeURIComponent(JSON.stringify(data));
 return url.href
}
function openShare(){
 const data=shareSnapshot(),url=shareURL(data);
 const title='Ring Chaser · '+(data.perfect?'20–0 Challenge · ':data.friends?'Play with Friends · ':'')+(playoffs.rounds[data.round]||'Exhibition');
 const text=data.name+' '+data.score[0]+'–'+data.score[1]+' '+data.opponent+' · '+title;
 const status=$('shareStatus'),link=$('shareLink');
 link.value=url;
 $('shareScore').textContent=text;
 status.textContent='Choose Messages or GroupMe in your device’s share menu.';
 $('sendWA').href='https://wa.me/?text='+encodeURIComponent(text+' '+url);
 $('sendX').href='https://twitter.com/intent/tweet?text='+encodeURIComponent(text)+'&url='+encodeURIComponent(url);
 async function copy(app){
  try{
   await navigator.clipboard.writeText(url);
   status.textContent=app?'Link copied. Paste it into '+app+'.':'Link copied!'
  }catch{
   link.focus();link.select();link.setSelectionRange(0,url.length);
   status.textContent='Select Copy to copy the highlighted link.'
  }
 }
 $('copyResult').onclick=()=>copy();
 for(const [id,app] of [['sendMessages','Messages'],['sendGroup','GroupMe']]){
  $(id).onclick=async()=>{
   if(!navigator.share)return copy(app);
   status.textContent='Choose '+app+' from the share menu.';
   try{await navigator.share({title,text,url})}
   catch(e){if(e.name!=='AbortError')await copy(app)}
  }
 }
 $('shareDialog').showModal()
}
