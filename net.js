// Rooms for Play with Friends. The host's browser is the server. Messages travel through
// public MQTT relays, so they work behind any router or phone network. Every message goes
// to all relays at once and duplicates are dropped, so losing one relay is harmless.
// Payloads are encrypted with a key made from the room code.
const net=(()=>{
 const relays=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
 const letters='ABCDEFGHJKMNPQRSTUVWXYZ23456789',quiet=25000;
 const secret=(n=20)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>letters[b%letters.length]).join('');
 const code=()=>secret(4);
 const tidy=s=>String(s||'').toUpperCase().split('').filter(c=>letters.includes(c)).join('').slice(0,4);
 // Everything received is untrusted. Strip markup characters before the game pages render it.
 function clean(v,depth=0){
  if(typeof v==='string')return v.replace(/[<>&"`]/g,'').slice(0,400);
  if(v===null||typeof v==='number'||typeof v==='boolean')return v;
  if(depth>9||typeof v!=='object')return null;
  if(Array.isArray(v))return v.slice(0,600).map(x=>clean(x,depth+1));
  return Object.fromEntries(Object.entries(v).slice(0,200).filter(([k])=>k!=='__proto__').map(([k,x])=>[clean(k),clean(x,depth+1)]))
 }
 const enc=new TextEncoder(),dec=new TextDecoder();
 const join2=(...a)=>{const out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){out.set(x,i);i+=x.length}return out};
 function packet(type,...body){
  const data=join2(...body);let n=data.length;const size=[];
  do{let b=n%128;n=Math.floor(n/128);if(n)b|=128;size.push(b)}while(n);
  return join2([type,...size],data)
 }
 const text=s=>{const b=enc.encode(s);return join2([b.length>>8,b.length&255],b)};
 // One relay connection, MQTT 3.1.1 with only the pieces a room needs.
 function relay(url,topic,on){
  let ws,beat,ended=false,wait=1000,ready=false,buffer=new Uint8Array(0);
  function open(){
   if(ended)return;
   buffer=new Uint8Array(0);
   try{ws=new WebSocket(url,'mqtt')}catch{return}
   ws.binaryType='arraybuffer';
   ws.onopen=()=>ws.send(packet(0x10,text('MQTT'),[4,2,0,60],text('rc'+secret(16))));
   ws.onmessage=e=>{buffer=join2(buffer,new Uint8Array(e.data));read()};
   ws.onclose=()=>{const was=ready;ready=false;clearInterval(beat);if(was)on.change();if(!ended){setTimeout(open,wait);wait=Math.min(15000,wait*2)}}
  }
  function read(){
   for(;;){
    let size=0,i=1,shift=0,b;
    do{if(i>=buffer.length)return;b=buffer[i++];size+=(b&127)<<shift;shift+=7}while(b&128);
    if(size>1e6)return ws.close();
    if(buffer.length<i+size)return;
    const type=buffer[0]>>4,body=buffer.slice(i,i+size);buffer=buffer.slice(i+size);
    if(type===2){if(body[1])return ws.close();ws.send(packet(0x82,[0,1],text(topic),[0]))}
    else if(type===9&&body[2]!==128){ready=true;wait=1000;clearInterval(beat);beat=setInterval(()=>{if(ready)ws.send(packet(0xc0))},25000);on.change()}
    else if(type===3)on.message(body.slice(2+body[0]*256+body[1]))
   }
  }
  open();
  return {get ready(){return ready},send(to,data){if(ready&&ws.readyState===1)ws.send(packet(0x30,text(to),data))},stop(){ended=true;clearInterval(beat);try{ws.close()}catch{}}}
 }
 async function lock(room){
  const base=await crypto.subtle.importKey('raw',enc.encode('ringchaser'+room),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('ringchaser-v1'),iterations:100000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('ringchaser-topic-'+room)));
  return {key,topic:'ringchaser/v1/'+Array.from(hash.slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')}
 }
 // Sends to every relay, receives each message once and keeps its order.
 function bus(room,name,on){
  let lines=[],keys,stopped=false,out=Promise.resolve(),inn=Promise.resolve(),count=0;
  const me=secret(10),seen=new Set();
  name??=me;
  lock(room).then(k=>{
   if(stopped)return;keys=k;
   lines=relays.map(url=>relay(url,k.topic+'/'+name,{change:()=>on.change?.(lines.filter(l=>l.ready).length),message:data=>{inn=inn.then(()=>receive(data)).catch(()=>{})}}))
  }).catch(()=>on.change?.(0));
  async function receive(data){
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},keys.key,data.slice(12));
   const m=clean(JSON.parse(dec.decode(plain))),id=m.s+m.n;
   if(stopped||!m.s||m.s===me||seen.has(id))return;
   seen.add(id);if(seen.size>3000)seen.delete(seen.values().next().value);
   on.message(m)
  }
  return {me,send(to,kind,d=null){
    const n=++count;
    out=out.then(async()=>{
     if(!keys)return;
     const iv=crypto.getRandomValues(new Uint8Array(12));
     const body=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},keys.key,enc.encode(JSON.stringify({s:me,n,k:kind,d}))));
     for(const l of lines)l.send(keys.topic+'/'+to,join2(iv,body))
    }).catch(()=>{})
   },stop(){out=out.then(()=>{stopped=true;lines.forEach(l=>l.stop())})}}
 }
 function host(room,token,on){
  const peers=new Map(),boot=secret(8);let live=false,claimed=false,sweep;
  const wire=bus(room,'host',{change(n){
    if(!n)return on.down?.();
    if(live)return on.open?.();
    if(!claimed){
     // Ask whether another host already holds this code before opening the doors.
     claimed=true;wire.send('host','claim',token);
     setTimeout(()=>{if(claimed){live=true;on.open?.()}},1500)
    }
   },message(m){
    if(m.k==='claim'){if(live&&m.d!==token)wire.send('host','held',m.d);return}
    if(m.k==='held'){if(!live&&m.d===token){claimed=false;stop();on.taken?.()}return}
    if(!live)return;
    let conn=peers.get(m.s);
    if(!conn){
     if(peers.size>60||m.k==='gone')return;
     conn={send:d=>wire.send(m.s,'data',d),close(){if(peers.delete(m.s))on.leave?.(conn)}};
     peers.set(m.s,conn)
    }
    conn.last=Date.now();
    if(m.k==='ping')wire.send(m.s,'pong',{boot,rev:on.rev?.()??0});
    else if(m.k==='data'&&m.d)on.message(conn,m.d);
    else if(m.k==='gone')conn.close()
   }});
  sweep=setInterval(()=>{for(const c of peers.values())if(Date.now()-c.last>quiet)c.close()},4000);
  function stop(){clearInterval(sweep);wire.stop()}
  return {stop}
 }
 // Pings the host for as long as the room is open, so a locked phone or host reload recovers.
 function join(room,on){
  const began=Date.now();
  let boot=null,last=0,up=0,down=false;
  const conn={send:d=>wire.send('host','data',d)};
  const wire=bus(room,null,{change(n){up=n;if(n)wire.send('host','ping')},message(m){
   if(m.k==='pong'){
    last=Date.now();down=false;
    // A new boot id means the host page reloaded and needs a fresh introduction.
    if(boot!==m.d?.boot){boot=m.d?.boot;on.open(conn)}
    else on.rev?.(m.d?.rev,conn)
   }else if(m.k==='data'&&m.d){last=Date.now();on.message(m.d)}
  }});
  const timer=setInterval(()=>{
   wire.send('host','ping');
   if(!last){if(Date.now()-began>12000)on.down?.(up?'missing':'offline')}
   else if(!down&&Date.now()-last>quiet){down=true;boot=null;on.down?.('lost')}
  },4000);
  return {stop(){clearInterval(timer);wire.send('host','gone');wire.stop()}}
 }
 return {host,join,code,secret,tidy,clean}
})();
