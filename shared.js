const $=id=>document.getElementById(id),plans=['Ground and Pound','Balanced','Air Raid'],slots=['QB','RB','WR1','WR2','TE','FLEX','OL','DL','LB1','LB2','LB3','CB1','CB2','FS','SS','K','P'],weights=[[17,23,9,8,10,12,21],[24,14,12,12,9,10,19],[30,7,16,15,8,9,15]],years=Object.keys(pool);
let state,preview=false,original,group=0;
const defPlans=['Stack the Box','Balanced','Lock Down'],groups=['Offense','Defense','Special teams'],unit=p=>['K','P'].includes(p.p)?2:['DL','LB','CB','FS','SS'].includes(p.p)?1:0;
const defenseWeights=[30,10,10,10,12,12,8,8];

function squadName(s){
 return String(s?.teamName||'').replace(/[<>&"\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,24)||'My Team'
}
