// Accounts and saved history. Talks to Firebase over plain HTTPS, so there is no SDK to load.
// These settings are public by design. firestore.rules decides who can read or write.
const cloud=(()=>{
 const key='AIzaSyAgeKgbUJaNstLb1UNRULSnprgvu0Sh84E',project='ring-chaser-e056a';
 const authURL='https://identitytoolkit.googleapis.com/v1/accounts:',tokenURL='https://securetoken.googleapis.com/v1/token';
 const base='projects/'+project+'/databases/(default)/documents',dataURL='https://firestore.googleapis.com/v1/'+base;
 // Without an email, a username becomes an address on a domain that can never receive mail.
 const fake='@players.ring-chaser.invalid',mail=id=>id+fake,isMail=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&!s.endsWith('.invalid');
 const valid=n=>typeof n==='string'&&/^[A-Za-z0-9_]{3,16}$/.test(n);
 let access=null;
 const load=(k,d)=>{try{return JSON.parse(localStorage[k])??d}catch{return d}};
 const store=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage[k]=JSON.stringify(v)}catch{}};
 const account=()=>{const a=load('account');return a&&valid(a.name)&&a.refresh?a:null};
 const words={EMAIL_EXISTS:'That username is taken.',EMAIL_NOT_FOUND:'Wrong username or password.',INVALID_PASSWORD:'Wrong username or password.',INVALID_LOGIN_CREDENTIALS:'Wrong username or password.',INVALID_EMAIL:'That email doesn’t look right.',INVALID_NEW_EMAIL:'That email doesn’t look right.',QUOTA_EXCEEDED:'Too many emails sent today. Try again tomorrow.',RESET_PASSWORD_EXCEED_LIMIT:'Too many emails sent. Try again later.',USER_DISABLED:'This profile has been turned off.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many tries. Wait a few minutes and try again.',WEAK_PASSWORD:'Choose a longer password.'};
 async function call(url,options={}){
  let r;
  try{r=await fetch(url,{...options,signal:AbortSignal.timeout(15000)})}catch{throw Object.assign(Error('Could not reach the server. Check your connection.'),{offline:true})}
  const body=await r.json().catch(()=>({}));
  if(r.ok)return body;
  const e=(Array.isArray(body)?body[0]:body).error||{},code=String(e.message||'').split(' ')[0];
  throw Object.assign(Error(words[code]||'Something went wrong. Try again.'),{status:r.status,code,kind:e.status})
 }
 const json=body=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 function check(name,password){
  if(!valid(name))throw Error('Usernames are 3 to 16 letters, numbers or underscores.');
  if(password.length<8)throw Error('Passwords need at least 8 characters.')
 }
 const taken=()=>Error('That username is taken.'),clean=s=>String(s||'').trim().toLowerCase();
 const auth=(kind,body)=>call(authURL+kind+'?key='+key,json(body));
 async function credentials(kind,email,password){
  const r=await auth(kind,{email,password,returnSecureToken:true});
  access={token:r.idToken,until:Date.now()+(+r.expiresIn-120)*1000,uid:r.localId};
  return r
 }
 const remember=(r,name)=>store('account',{name,id:name.toLowerCase(),uid:r.localId,refresh:r.refreshToken});
 // The username this login owns, or null.
 async function owned(uid){
  try{return open(await call(dataURL+'/owners/'+uid,await authed())).name}
  catch(e){if(e.status===404)return null;throw e}
 }
 // Gives the login its username. Each login gets one, and each username goes to one login.
 async function claim(r,name){
  const id=name.toLowerCase(),owner=['owners/'+r.localId,{name:id}],old=await profile(id);
  if(old&&old.uid!==r.localId)throw taken();
  try{await commit(old?[owner]:[['profiles/'+id,{name,uid:r.localId},'joined'],owner])}
  catch(e){
   // Someone may have taken the name a moment ago.
   const now=e.offline?null:await profile(id).catch(()=>null);
   if(now&&now.uid!==r.localId)throw taken();
   throw e
  }
  return old?old.name:name
 }
 async function signUp(name,password,email=''){
  check(name,password);email=clean(email);
  if(email&&!isMail(email))throw Error(words.INVALID_EMAIL);
  let r,fresh=true;
  try{r=await credentials('signUp',email||mail(name.toLowerCase()),password)}
  catch(e){
   if(e.code!=='EMAIL_EXISTS')throw e;
   // A sign-up that was cut off can be finished with the same details.
   fresh=false;const used=email?Error('That email already has a profile. Log in instead.'):taken();
   try{r=await credentials('signInWithPassword',email||mail(name.toLowerCase()),password)}catch(x){throw x.offline?x:used}
   remember(r,name);
   try{if(await owned(r.localId)){logOut();throw used}}catch(x){logOut();throw x}
  }
  remember(r,name);
  try{remember(r,await claim(r,name))}
  catch(e){
   if(fresh&&e.message===taken().message)await auth('delete',{idToken:r.idToken}).catch(()=>{});
   logOut();throw e
  }
  if(email)await auth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:r.idToken}).catch(()=>{});
  flush();return account()
 }
 async function logIn(who,password){
  who=clean(who);const email=who.includes('@');
  if(!password||!(email?isMail(who):valid(who)))throw Error(email?'Wrong email or password.':words.INVALID_PASSWORD);
  let r;
  try{r=await credentials('signInWithPassword',email?who:mail(who),password)}
  catch(e){throw e.message===words.INVALID_PASSWORD?Error(email?'Wrong email or password.':'Wrong username or password. If you added an email, log in with that instead.'):e}
  remember(r,email?'player':who);
  try{
   let name=await owned(r.localId);
   if(!name){
    if(email)throw Error('Your profile isn’t finished. Choose Create profile and use the same email and password.');
    name=await claim(r,who)
   }
   const p=await profile(name);remember(r,p?.name||name)
  }catch(e){logOut();throw e}
  flush();return account()
 }
 // Firebase answers the same way whether or not the email is known, so nobody can test for addresses.
 async function forgot(email){
  email=clean(email);if(!isMail(email))throw Error(words.INVALID_EMAIL);
  await auth('sendOobCode',{requestType:'PASSWORD_RESET',email})
 }
 // Only the player can see this. The email is never written to the database.
 async function contact(){
  const u=(await auth('lookup',{idToken:await token()})).users[0];
  return u.email.endsWith(fake)?{email:null}:{email:u.email,confirmed:!!u.emailVerified}
 }
 async function confirmEmail(){await auth('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:await token()})}
 // The new address takes over once its owner opens the link.
 async function setEmail(email,password){
  email=clean(email);if(!isMail(email))throw Error(words.INVALID_EMAIL);
  const now=(await auth('lookup',{idToken:await token()})).users[0].email;
  let r;
  try{r=await credentials('signInWithPassword',now,password)}catch(e){throw e.message===words.INVALID_PASSWORD?Error('Wrong password.'):e}
  remember(r,account().name);
  try{await auth('sendOobCode',{requestType:'VERIFY_AND_CHANGE_EMAIL',idToken:r.idToken,newEmail:email})}
  catch(e){throw e.code==='EMAIL_EXISTS'?Error('Another profile uses that email.'):e}
 }
 function logOut(){access=null;store('account',null)}
 async function token(){
  const a=account();if(!a)throw Error('Log in first.');
  if(access?.uid===a.uid&&access.until>Date.now())return access.token;
  try{
   const r=await call(tokenURL+'?key='+key,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:a.refresh})});
   access={token:r.id_token,until:Date.now()+(+r.expires_in-120)*1000,uid:a.uid};
   if(account()?.uid===a.uid)store('account',{...account(),refresh:r.refresh_token});
   return access.token
  }catch(e){
   if(e.status===400||e.status===403){logOut();throw Error('Please log in again. If you just confirmed an email, log in with that.')}
   throw e
  }
 }
 // Firestore wraps every value with its type.
 const wrap=v=>typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?{integerValue:String(v)}:{arrayValue:{values:v.map(wrap)}};
 const unwrap=v=>'stringValue'in v?v.stringValue:'booleanValue'in v?v.booleanValue:'integerValue'in v?+v.integerValue:'timestampValue'in v?Date.parse(v.timestampValue):'arrayValue'in v?(v.arrayValue.values||[]).map(unwrap):null;
 const open=d=>({id:d.name.split('/').pop(),...Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,unwrap(v)]))});
 const authed=async body=>{const o=body?json(body):{headers:{}};o.headers.Authorization='Bearer '+await token();return o};
 async function commit(list){
  return call(dataURL+':commit',await authed({writes:list.map(([path,data,stamp])=>({update:{name:base+'/'+path,fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,wrap(v)]))},...(stamp?{updateTransforms:[{fieldPath:stamp,setToServerValue:'REQUEST_TIME'}]}:{}),currentDocument:{exists:false}}))}))
 }
 const write=(path,data,stamp)=>commit([[path,data,stamp]]);
 async function profile(name){
  if(!valid(name))return null;
  try{return open(await call(dataURL+'/profiles/'+name.toLowerCase(),await authed()))}
  catch(e){if(e.status===404)return null;throw e}
 }
 async function query(name,where,limit){
  const q={from:[{collectionId:'runs'}],limit};
  if(where)q.where={fieldFilter:{field:{fieldPath:'vs'},op:'ARRAY_CONTAINS',value:{stringValue:where}}};
  else q.orderBy=[{field:{fieldPath:'at'},direction:'DESCENDING'}];
  const r=await call(dataURL+'/profiles/'+name.toLowerCase()+':runQuery',await authed({structuredQuery:q}));
  return r.filter(x=>x.document).map(x=>open(x.document))
 }
 const runs=name=>query(name,null,500);
 // Runs where that player shared a room with me.
 const shared=name=>query(name,account().id,300);
 // Finished runs wait here until the server confirms them, so a dropped connection loses nothing.
 function save(id,run){
  const a=account();if(!a||!run)return Promise.resolve(false);
  const list=load('pendingRuns',[]);
  if(!list.some(x=>x.uid===a.uid&&x.id===id))list.push({uid:a.uid,who:a.id,id,run});
  store('pendingRuns',list.slice(-50));
  return flush().then(()=>!load('pendingRuns',[]).some(x=>x.id===id))
 }
 let busy=null;
 function flush(){
  return busy??=(async()=>{
   for(let n=0;n<50;n++){
    const a=account(),next=a&&load('pendingRuns',[]).find(x=>x.uid===a.uid&&!x.bad);if(!next)return;
    let done=true;
    try{await write('profiles/'+next.who+'/runs/'+next.id,next.run,'at')}
    catch(e){
     if(e.kind==='ALREADY_EXISTS'||e.kind==='FAILED_PRECONDITION'||e.status===409)done=true;
     // A second save of the same run is refused. That is fine if the first one arrived.
     else if(e.status===403||e.status===400)done=await call(dataURL+'/profiles/'+next.who+'/runs/'+next.id,await authed()).then(()=>true,()=>false);
     else return
    }
    const list=load('pendingRuns',[]);
    store('pendingRuns',done?list.filter(x=>x.id!==next.id||x.uid!==next.uid):list.map(x=>x.id===next.id?{...x,bad:true}:x))
   }
  })().catch(()=>{}).finally(()=>{busy=null})
 }
 if(account()&&load('pendingRuns',[]).length)flush();
 return {account,signUp,logIn,logOut,forgot,contact,confirmEmail,setEmail,profile,runs,shared,save,flush,valid}
})();
