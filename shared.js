const $=id=>document.getElementById(id),plans=['Ground and Pound','Balanced','Air Raid'],slots=['QB','RB','WR1','WR2','TE','FLEX','OL','DL','LB1','LB2','LB3','CB1','CB2','FS','SS','K','P'],weights=[[17,23,9,8,10,12,21],[24,14,12,12,9,10,19],[30,7,16,15,8,9,15]],years=Object.keys(pool);
// The 20–0 Challenge shares the draft and game day pages but keeps its own saves.
const perfect=typeof location!=='undefined'&&(/[?&]mode=20-0\b/.test(location.search||'')||/season(\.html)?$/.test(location.pathname||''));
// Play with Friends saves per tab. The room page writes the seat before opening a draft or game.
const friends=typeof location!=='undefined'&&(/[?&]mode=friends\b/.test(location.search||'')||/friends(\.html)?$/.test(location.pathname||''));
const saves=()=>friends?sessionStorage:localStorage;
const seat=()=>{try{return JSON.parse(sessionStorage.friendsSeat)||{}}catch{return {}}};
const tellRoom=message=>window.parent.postMessage(message,location.origin);
const draftKey=friends?'friendsSelect':perfect?'perfectSelect':'sundaySelect',runKey=friends?'friendsSeason':perfect?'perfectSeason':'selectSeason';
const draftPage=perfect?'playoffs.html?mode=20-0':'playoffs.html';
const seasonGames=17;
// In a friends room every person can be drafted once, whichever season is picked. Lines are per season.
const pickKey=(y,p)=>['OL','DL'].includes(p.p)?p.p+' '+y:p.n==='Don Chandler'?p.n+' '+p.p:p.n;
let takenBy=new Map(),takenLines=new Map();
function loadTaken(){
 takenBy=new Map();takenLines=new Map();
 try{
  for(const [key,who] of JSON.parse(sessionStorage.friendsTaken||'[]')){
   takenBy.set(key,who);
   const line=/^(OL|DL) (\d{4})$/.exec(key);
   if(line&&pool[line[2]])takenLines.set(pool[line[2]].players.find(p=>p.p===line[1]),who)
  }
 }catch{}
}
if(friends)loadTaken();
const takenName=p=>!friends?undefined:['OL','DL'].includes(p.p)?takenLines.get(p):takenBy.get(pickKey(0,p));
function seasonRecord(run){
 const scores=run?.season?.scores||[],wins=scores.filter(s=>s[0]>s[1]).length;
 return {games:scores.length,wins,losses:scores.length-wins,firstLoss:scores.findIndex(s=>s[0]<s[1])}
}
let state,preview=false,original,group=0;
const defPlans=['Stack the Box','Balanced','Lock Down'],groups=['Offense','Defense','Special teams'],unit=p=>['K','P'].includes(p.p)?2:['DL','LB','CB','FS','SS'].includes(p.p)?1:0;
const defenseWeights=[30,10,10,10,12,12,8,8];

function squadName(s){
 return String(s?.teamName||'').replace(/[<>&"\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,24)||'My Team'
}
