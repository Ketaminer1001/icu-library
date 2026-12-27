/* Phone library (order 19, 27 Dec 2026): unlocks the card data, then runs the same library.js + ref.js as the online Evidence Library.
   cards.bin = 12-byte iv + AES-GCM(gzip(JSON {path: text})); lock.json = the data key, wrapped with a key made from the password.
   fetch('data/...') is answered from the unlocked data in memory, so the shared code needs no change. Built by tools/pocket.py. */
window.POCKET=true;
{
const $=s=>document.querySelector(s),b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const info=JSON.parse($('#pkinfo').textContent);
const ls={get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},set:(k,v)=>localStorage.setItem(k,JSON.stringify(v))};
/* the unlocked key may be kept on this device (not readable by scripts, only usable) */
const idb=(mode,f)=>new Promise((ok,no)=>{const r=indexedDB.open('pocket',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction('k',mode),q=f(t.objectStore('k'));t.oncomplete=()=>{r.result.close();ok(q.result)};t.onerror=()=>no(t.error)}});
const keep=k=>idb('readwrite',s=>s.put(k,'key')),kept=()=>idb('readonly',s=>s.get('key')),forget=()=>idb('readwrite',s=>s.delete('key'));
const file=(u,t)=>netFetch(u).then(r=>{if(!r.ok)throw Error('missing '+u);return r[t]()});
const netFetch=window.fetch.bind(window);let DATA=null;
window.fetch=(u,o)=>{const p=typeof u==='string'&&u.startsWith('data/')?u:null;if(!p)return netFetch(u,o);return Promise.resolve(DATA&&p in DATA?new Response(DATA[p]):new Response('',{status:404}))};
async function open(key){const b=new Uint8Array(await file('cards.bin','arrayBuffer'));const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12));
  return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).text())}
async function fromPassword(pw){const L=await file('lock.json','json');const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw.normalize('NFC')),'PBKDF2',false,['deriveKey']);
  const kw=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(L.salt),iterations:L.it},base,{name:'AES-GCM',length:256},false,['unwrapKey']);
  return crypto.subtle.unwrapKey('raw',b64(L.wk),kw,{name:'AES-GCM',iv:b64(L.iv)},{name:'AES-GCM'},false,['decrypt'])}
const script=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.body.appendChild(s)});
async function start(){document.body.classList.remove('locked');$('#app').innerHTML='<p class="empty">Loading the library…</p>';await script('library.js');await script('ref.js');strip()}
function ask(msg){document.body.classList.add('locked');$('#app').innerHTML=`<form class="panel pad pkform"><h2>Unlock the library</h2><label for="pkpw">Password</label><input class="inp" id="pkpw" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required><label class="check"><input type="checkbox" id="pkkeep" checked> Stay unlocked on this device</label><button class="btn">Unlock</button><p class="count" id="pkmsg" role="status"></p></form>`;$('#pkmsg').textContent=msg||'';
  $('.pkform').onsubmit=async e=>{e.preventDefault();const b=$('.pkform .btn'),m=$('#pkmsg');b.disabled=true;m.textContent='Unlocking…';let key;
    try{key=await fromPassword($('#pkpw').value)}catch(x){b.disabled=false;m.textContent=x.name==='OperationError'?'That password does not fit. Try again.':'Could not unlock: '+(x.message||x.name);return}
    try{DATA=await open(key)}catch(x){b.disabled=false;m.textContent='The cards could not be opened. Connect to the internet and reload.';return}
    if($('#pkkeep').checked)try{await keep(key)}catch(x){}
    start()}}
/* ---- flags waiting to be sent. sent = {cardId: at} of the version already handed over */
const flags=()=>ls.get('evlib-cardflags',{}),sent=()=>ls.get('pocket-sent',{});
const waiting=()=>{const f=flags(),s=sent();return Object.keys(f).filter(id=>s[id]!==f[id].at)};
let offline='',fresh=null,note='';
function strip(){const n=waiting().length,t=Object.keys(flags()).length;$('#pk').innerHTML=`<span>${info.test?'<b>Test copy.</b> ':''}Cards of ${info.date}${offline?' · '+offline:''}</span>${fresh?'<button class="btn sm" id="pknew">New cards: load them</button>':''}${n?`<button class="btn sm" id="pksend">Send my flags (${n})</button>`:t?'<button class="btn sm quiet" id="pkall">Send all flags again</button>':''}${document.body.classList.contains('locked')?'':'<button class="btn sm quiet" id="pklock">Lock</button>'}<span id="pknote" role="status">${note}</span>`;
  const on=(id,f)=>{const b=$(id);if(b)b.onclick=f};on('#pksend',()=>send(waiting()));on('#pkall',()=>send(Object.keys(flags())));
  on('#pklock',async()=>{try{await forget()}catch(e){}location.reload()});on('#pknew',()=>{reloadOn=true;fresh.postMessage('use')})}
async function send(ids){const f=flags(),m={};ids.forEach(id=>m[id]=f[id]);const body=JSON.stringify({kind:'evlib-cardflags',v:1,made:Date.now(),m});const d=new Date(),p=x=>String(x).padStart(2,'0');
  const name=`card-flags-${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.txt`,F=new File([body],name,{type:'text/plain'});
  try{if(navigator.canShare&&navigator.canShare({files:[F]}))await navigator.share({files:[F]});else{const a=document.createElement('a');a.href=URL.createObjectURL(F);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}
  catch(e){note=e.name==='AbortError'?'Not sent. Your flags are still here.':'Could not make the file. Your flags are still here.';strip();return}
  const s=sent();ids.forEach(id=>s[id]=f[id].at);ls.set('pocket-sent',s);note='File made. Add it in the online Evidence Library, under “Add flags from my phone”.';strip()}
addEventListener('evlib-flags',()=>{note='';strip()});
/* ---- offline copy and updates: a new version is stored whole before it can be used, so a broken download never harms the old one */
let reloadOn=false;
if('serviceWorker' in navigator){offline='saving for offline use…';const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloadOn)location.reload()});
  navigator.serviceWorker.register('sw.js').then(r=>{const w=x=>{const c=()=>{if(x.state==='installed'&&navigator.serviceWorker.controller&&had){fresh=x;strip()}};x.addEventListener('statechange',c);c()};
    if(r.waiting)w(r.waiting);r.addEventListener('updatefound',()=>r.installing&&w(r.installing));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&navigator.onLine)r.update().catch(()=>{})})}).catch(()=>{offline='offline copy failed: reload with internet';strip()});
  navigator.serviceWorker.ready.then(()=>{offline='ready without internet';strip()});
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}
else offline='this browser cannot keep an offline copy';
strip();
(async()=>{let k=null;try{k=await kept()}catch(e){}if(k)try{DATA=await open(k);return start()}catch(e){return ask('The password has changed, or the copy is incomplete. Type the password.')}ask()})();
}
