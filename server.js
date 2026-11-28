const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const DBF=path.join(__dirname,'players.json');let db={};try{db=JSON.parse(fs.readFileSync(DBF))}catch(e){}
const saveDb=()=>fs.writeFile(DBF,JSON.stringify(db),()=>{});
const IDX=['index.html','public/index.html'].map(f=>path.join(__dirname,f)).find(f=>fs.existsSync(f));
const srv=http.createServer((q,r)=>fs.readFile(IDX,(e,d)=>{r.writeHead(e?500:200,{'Content-Type':'text/html; charset=utf-8'});r.end(d||'erro')}));
const wss=new WebSocketServer({server:srv});
const rooms={},queues={};
const S=(w,o)=>{if(w&&w.readyState===1)w.send(JSON.stringify(o))};
const code=()=>{let c;do c=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms[c]);return c};
const live=r=>r.m.filter(Boolean);
function push(r,x){const m=live(r).map(w=>({name:w.name,ch:w.ch,elo:db[w.pid].elo}));for(const w of live(r))S(w,{t:'room',code:r.code,i:r.m.indexOf(w),m,n:r.n,ranked:r.ranked,...x})}
function unq(w){const q=queues[w.qn];if(q){const i=q.indexOf(w);if(i>=0)q.splice(i,1)}w.qn=0}
function leave(w){const r=w.room;if(!r)return;w.room=null;const i=r.m.indexOf(w);
 if(i===0){for(const x of live(r))if(x!==w){S(x,{t:'hostleft'});x.room=null}delete rooms[r.code];return}
 if(r.started){r.m[i]=null;S(r.m[0],{t:'left',i})}else{r.m.splice(i,1);push(r)}}
function elo(r,m){const [a,b]=m.sc,tm=m.tm;
 const E=t=>{const xs=tm.filter(x=>x[1]===t).map(x=>db[(r.m[x[0]]||{}).pid]).filter(Boolean);return xs.length?xs.reduce((s,x)=>s+x.elo,0)/xs.length:1000};
 for(const [slot,t] of tm){const w=r.m[slot];if(!w)continue;
  const mine=E(t),opp=E(1-t),human=tm.some(x=>x[1]!==t);
  const res=a===b?.5:((t===0?a>b:b>a)?1:0),k=human?24:12;
  const d=Math.round(k*(res-1/(1+Math.pow(10,(opp-mine)/400))));
  db[w.pid].elo=Math.max(0,db[w.pid].elo+d);S(w,{t:'elo',elo:db[w.pid].elo,d})}
 saveDb()}
wss.on('connection',ws=>{
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch(e){return}
  if(m.t==='hello'){ws.pid=String(m.id).slice(0,40);ws.name=String(m.name||'Jogador').slice(0,14);ws.ch=m.ch;db[ws.pid]=db[ws.pid]||{elo:1000};S(ws,{t:'me',elo:db[ws.pid].elo});return}
  if(!ws.pid)return;
  const r=ws.room,n=Math.max(1,Math.min(5,(m.n|0)||3));
  if(m.t==='create'){leave(ws);const c=code();rooms[c]={code:c,m:[ws],n,ranked:false,started:false};ws.room=rooms[c];push(ws.room)}
  else if(m.t==='join'){leave(ws);const x=rooms[m.code];
   if(!x)return S(ws,{t:'err',e:'Sala não encontrada.'});
   if(x.started||live(x).length>=x.n*2)return S(ws,{t:'err',e:'Sala cheia ou em andamento.'});
   x.m.push(ws);ws.room=x;push(x)}
  else if(m.t==='queue'){leave(ws);unq(ws);ws.qn=n;ws.qt=Date.now();(queues[n]=queues[n]||[]).push(ws)}
  else if(m.t==='unq')unq(ws);
  else if(m.t==='leave')leave(ws);
  else if(!r)return;
  else if(m.t==='start'&&r.m[0]===ws){r.started=true;for(const w of live(r))S(w,m)}
  else if(m.t==='in')S(r.m[0],{...m,i:r.m.indexOf(ws)});
  else if((m.t==='st'||m.t==='end')&&r.m[0]===ws){for(const w of live(r))if(w!==ws)S(w,m)}
  else if(m.t==='res'&&r.m[0]===ws&&r.ranked&&!r.done){r.done=1;elo(r,m)}
 });
 ws.on('close',()=>{unq(ws);leave(ws)});
});
setInterval(()=>{for(const n in queues){const q=queues[n]=queues[n].filter(w=>w.readyState===1);
 if(q.length&&(q.length>=2*n||Date.now()-q[0].qt>12000)){
  const g=q.splice(0,2*n),c=code(),r={code:c,m:g,n:+n,ranked:true,started:true};
  rooms[c]=r;g.forEach(w=>{w.room=r;w.qn=0});push(r,{go:1})}}},1000);
srv.listen(process.env.PORT||3000,()=>console.log('Look a Fut no ar'));
