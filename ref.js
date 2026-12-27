{
'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(a,b)=>b?Math.round(a/b*100):0;
const fmtDate=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const app=$('#app');
let TR={trials:[]},CF={rows:[]},SR={sources:[]};const TRM={},SRM={};
let MODAL=null;
function closeModal(){if(MODAL){MODAL.remove();MODAL=null;document.body.classList.remove('lock')}}
function modal(html,bind){closeModal();const el=document.createElement('div');el.className='modal';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.innerHTML=`<div class="panel mbox">${html}</div>`;document.body.appendChild(el);document.body.classList.add('lock');MODAL=el;
  el.addEventListener('click',e=>{if(e.target===el||e.target.closest('[data-close]'))closeModal()});if(bind)bind(el);const f=el.querySelector('button');if(f)f.focus();return el}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

/* routing: #topics (home) · #sheets · #sheet-<subchapter> · #<topic id> · #<card id> · #trials · #conflicts */
/* card flags: private per-user doc data/users/<id>/cardflags when the db capability answers, else this browser only */
const FLS={m:{},ref:null,ready:false};
try{FLS.m=JSON.parse(localStorage.getItem('evlib-cardflags')||'{}')||{}}catch(e){}
const FLAGS={all:()=>FLS.m,get:id=>FLS.m[id],where:()=>FLS.ref?'saved to your account':window.POCKET?'saved on this device, to send later':'saved in this browser only',
  set:async(id,v)=>{const m=Object.assign({},FLS.m);if(v)m[id]=v;else delete m[id];
    if(FLS.ref)await FLS.ref.set({m});else{try{localStorage.setItem('evlib-cardflags',JSON.stringify(m))}catch(e){if(window.POCKET)throw e}}FLS.m=m;dispatchEvent(new Event('evlib-flags'))}};
/* flags made in the phone library (tools/pocket.py) arrive as a small file: they are added, never replace. Same card in both: both notes are kept. */
const addFlags=(old,inc)=>{const m=Object.assign({},old);let added=0,joined=0,same=0,unknown=0;for(const id of Object.keys(inc)){const f=inc[id]||{};if(!LX.LIBM[id]){unknown++;continue}
  const r=(Array.isArray(f.r)?f.r:[]).filter(x=>typeof x==='string').slice(0,10),n=typeof f.n==='string'?f.n.slice(0,4000):'',at=+f.at||Date.now(),o=m[id];if(!r.length&&!n)continue;
  if(!o){m[id]={r,n,at};added++;continue}const R=[...new Set([...(o.r||[]),...r])],N=!n||(o.n||'').includes(n)?o.n||'':[o.n,n].filter(Boolean).join('\n');if(R.length===(o.r||[]).length&&N===(o.n||''))same++;else{m[id]={r:R,n:N,at:Math.max(o.at||0,at)};joined++}}return {m,added,joined,same,unknown}};
let addMsg='';const homeExtra=()=>window.POCKET?'':`<details class="panel pad flist"${addMsg?' open':''}><summary><b>Add flags from my phone</b></summary><p>Choose the file made by “Send my flags” in the phone library. Its flags are added to the ones here; nothing is replaced.</p><input type="file" id="flagfile" aria-label="File with flags" accept=".txt,.json,text/plain,application/json"><p class="count" role="status">${esc(addMsg)}</p></details>`;
document.addEventListener('change',async e=>{if(e.target.id!=='flagfile'||!e.target.files[0])return;try{const d=JSON.parse(await e.target.files[0].text());if(d.kind!=='evlib-cardflags'||!d.m||typeof d.m!=='object')throw 0;
    let old=FLS.m;if(FLS.ref){const s=await FLS.ref.get();old=s.exists?(s.data()||{}).m||{}:{}}const x=addFlags(old,d.m);
    if(FLS.ref)await FLS.ref.set({m:x.m});else localStorage.setItem('evlib-cardflags',JSON.stringify(x.m));FLS.m=x.m;const c=(n,t)=>n?[`${n} ${t}`]:[];addMsg=[...c(x.added,'added'),...c(x.joined,'joined to a flag already here'),...c(x.same,'already here'),...c(x.unknown,'for cards not in this library')].join(', ')||'The file holds no flags';addMsg+=FLS.ref?'. Saved to your account.':'. Saved in this browser only.'}
  catch(err){addMsg=err===0||err instanceof SyntaxError?'This is not a flags file from the phone library.':'Not saved. Your file is unchanged: try again.'}LX.refresh()});
/* favourite cards: data/users/<id>/cardfavs, or this browser only */
const FVS={m:{},ref:null};
try{FVS.m=JSON.parse(localStorage.getItem('evlib-cardfavs')||'{}')||{}}catch(e){}
const FAVS={all:()=>FVS.m,set:async(id,on)=>{const m=Object.assign({},FVS.m);if(on)m[id]=Date.now();else delete m[id];if(FVS.ref)await FVS.ref.set({m});else{try{localStorage.setItem('evlib-cardfavs',JSON.stringify(m))}catch(e){}}FVS.m=m}};
(async()=>{const c=window.claude;if(!c||typeof c.use!=='function')return;
  try{const [db,user]=await Promise.all([c.use('db'),c.use('user')]);if(!db||!user)return;const uid=await user.id();if(!uid)return;
    const ref=db.doc(`data/users/${uid}/cardflags`);const snap=await ref.get();
    const saved=snap.exists?Object.assign({},(snap.data()||{}).m||{}):{};
    const local=FLS.m;let moved=false;for(const k in local)if(!saved[k]){saved[k]=local[k];moved=true}
    FLS.ref=ref;FLS.m=saved;if(moved){await ref.set({m:saved});try{localStorage.removeItem('evlib-cardflags')}catch(e){}}
    try{const fr=db.doc(`data/users/${uid}/cardfavs`),fs=await fr.get(),fm=fs.exists?Object.assign({},(fs.data()||{}).m||{}):{};let mv=false;for(const k in FVS.m)if(!fm[k]){fm[k]=FVS.m[k];mv=true}FVS.ref=fr;FVS.m=fm;if(mv){await fr.set({m:fm});try{localStorage.removeItem('evlib-cardfavs')}catch(e){}}}catch(e){}
    const h=location.hash.slice(1);if(h!=='trials'&&h!=='conflicts'&&!h.startsWith('sheet')&&!MODAL)LX.refresh()}catch(e){}})();
const LX=EvLib({homeExtra,flags:FLAGS,favs:FAVS,home:'topics',esc,pct,fmtDate,heatBg:()=>'',app:()=>app,TRM,conflict:n=>CF.rows.find(r=>r.n===n),srcLabel:k=>SRM[k]&&SRM[k].label,
  isModal:()=>!!MODAL,closeModal:()=>closeModal(),quiz:null,
  go:(t,c)=>{const h=c||t||'topics';if(location.hash.slice(1)===h){LX.top();route()}else location.hash=h}});

const isNewer=t=>/after|newer/i.test((t.guideline&&t.guideline.status)||'');
const trialText=t=>[t.id,t.label,t.population,t.intervention,t.comparator,t.primary.outcome,t.conclusion,...(t.keywords||[])].join(' ').toLowerCase();
const TV={q:''};
function viewTrials(){const w=TV.q.trim().toLowerCase().split(/\s+/).filter(Boolean);const L=TR.trials.filter(t=>w.every(x=>trialText(t).includes(x))).sort((a,b)=>b.year-a.year);
  app.innerHTML=`<h2>Trials</h2><p class="lede">The trials behind the cards. Numbers are taken from the original paper's abstract (PubMed). A trial published after the current guideline is marked <b>newer than guideline</b>.</p>
  <input class="search" id="ts" type="search" placeholder="Search trials, e.g. TTM2, oxygen, ECPR" value="${esc(TV.q)}"><p class="count">${L.length} of ${TR.trials.length} trials</p>
  ${L.length?`<div class="tiles">${L.map(t=>`<button class="tile" data-trial="${esc(t.id)}"><b>${esc(t.label)}</b><span>${esc(t.primary.outcome)}: ${esc(t.primary.result)}</span><span>${esc(t.relevance)}${isNewer(t)?' · newer than guideline':''}</span></button>`).join('')}</div>`:'<p class="panel empty">No trials match.</p>'}`;
  const ts=$('#ts');ts.oninput=()=>{TV.q=ts.value;const p=ts.selectionStart;viewTrials();const n=$('#ts');n.focus();n.setSelectionRange(p,p)}}
function openTrial(id){const t=TRM[id];if(!t)return;const cards=LX.LIB.cards.filter(c=>JSON.stringify([c.timeline||[],c.forest||{}]).includes('"'+id+'"'));
  modal(`<div class="rd"><div class="meta"><span class="id">${esc(t.id)}</span><span>${esc(t.design)}${t.n?' · n = '+esc(String(t.n)):''}</span>${isNewer(t)?'<span class="tag conf">Newer than guideline</span>':''}<span class="r">${esc(t.relevance)}</span></div><h3>${esc(t.label)}</h3><p class="subt">${esc(t.citation)}</p>
  <dl class="nums"><div><dt>Population</dt><dd>${esc(t.population)}</dd></div><div><dt>Intervention</dt><dd>${esc(t.intervention)}</dd></div><div><dt>Comparator</dt><dd>${esc(t.comparator)}</dd></div><div><dt>Primary outcome</dt><dd>${esc(t.primary.outcome)}: <b>${esc(t.primary.result)}</b></dd></div></dl>
  ${(t.secondary||[]).length?`<div class="sec"><h5>Key secondary results</h5><ul>${t.secondary.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}
  <div class="sec"><h5>Conclusion</h5><p>${esc(t.conclusion)}</p></div>
  ${(t.limitations||[]).length?`<div class="sec avoid"><h5>Limitations</h5><ul>${t.limitations.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}
  <div class="sec"><h5>Guidelines</h5><p>${esc(t.guideline.status.charAt(0).toUpperCase()+t.guideline.status.slice(1))}${t.guideline.note?'. '+esc(t.guideline.note):''}</p></div>
  <p class="rsrc">${t.pmid?`<a href="https://pubmed.ncbi.nlm.nih.gov/${esc(t.pmid)}/">PubMed</a> · `:''}${t.doi?`<a href="https://doi.org/${esc(t.doi)}">Paper</a>`:''} · ${esc(t.verified||'')}</p>
  <div class="rnav">${cards.map(c=>`<button class="btn quiet" data-lcard="${esc(c.id)}">Card: ${esc(c.title)}</button>`).join('')}<button class="btn quiet end" data-close>Close</button></div></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-trial]');if(b){e.preventDefault();openTrial(b.dataset.trial)}});

const CV={ch:'all'};
function viewConflicts(){const chs=[...new Set(CF.rows.map(r=>r.ch).filter(Boolean))];const L=CF.rows.filter(r=>CV.ch==='all'||r.ch===CV.ch);
  app.innerHTML=`<h2>Where sources disagree</h2><p class="lede">${esc(CF.rule||'Official guideline beats book; newer beats older; European beats American.')}</p>
  <div class="chips" style="margin:0 0 12px">${['all',...chs].map(c=>`<button class="chip" data-cch="${esc(c)}" aria-pressed="${CV.ch===c}">${c==='all'?'All chapters':esc(c)}</button>`).join('')}</div>
  <div class="panel"><table class="stack cft"><thead><tr><th>#</th><th>Topic</th><th>How they differ</th><th>This library follows</th></tr></thead><tbody>${L.map(r=>`<tr><td>${r.n}</td><td>${esc(r.topic)}</td><td>${esc(r.differ)}</td><td>${esc(r.follows)}</td></tr>`).join('')}</tbody></table></div>`;
  app.querySelectorAll('[data-cch]').forEach(b=>b.onclick=()=>{CV.ch=b.dataset.cch;viewConflicts()})}

/* summary sheets: every checked bottom line of a subchapter with its source (data/sheets.json, build/sheets_data.py). Loaded on first use. */
let SH=null,SHP=null;const SV={q:'',hide:false,open:new Set()};
const loadSheets=()=>SHP||(SHP=fetch('data/sheets.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>SH=d).catch(e=>{SHP=null;throw e}));
const shSubs=()=>SH.chapters.flatMap(c=>c.subs.map(s=>({c,s})));
const shRows=s=>s.groups.flatMap(g=>g.r);
function lineHtml(r,where){const cf=r.c&&CF.rows.find(x=>x.n===r.c),card=r.card&&LX.LIBM[r.card];
  const lab=r.s.map(k=>SRM[k]?SRM[k].label:k).join(' · ');
  const body=`<p>${esc(r.x)}</p><div class="shm"><details class="src"><summary><span>${esc(lab)}</span></summary><p>${esc(lab)}${r.d?`: ${esc(r.d)}`:''}</p></details>${r.b?'<span class="tag">Textbook</span>':''}${(r.w||[]).map(w=>`<span class="tag conf">${esc(w[0].toUpperCase()+w.slice(1))}</span>`).join('')}${card?`<button class="qref" data-lcard="${esc(card.id)}" title="${esc(card.title)}">Full card ›</button>`:''}${where?`<button class="qref" data-sheet="${esc(where)}">Sheet ${esc(where)} ›</button>`:''}
    ${cf?`<details class="dis"><summary>Sources disagree</summary><p>${esc(cf.differ)}</p><p><b>This library follows:</b> ${esc(cf.follows)}</p></details>`:''}</div>`;
  return `<li><b>${esc(r.t)}</b>${SV.hide&&!where?`<button class="show" data-show>Show the point</button><div hidden>${body}</div>`:`<div>${body}</div>`}</li>`}
function sheetHits(){const w=SV.q.trim().toLowerCase().split(/\s+/).filter(Boolean);const L=shSubs().flatMap(({s})=>shRows(s).map(r=>({r,s}))).filter(({r})=>{const t=(r.t+' '+r.x).toLowerCase();return w.every(x=>t.includes(x))});
  return `<p class="count">${L.length} ${L.length===1?'point':'points'}${L.length>60?', first 60 shown':''}</p>${L.length?`<div class="panel"><ul class="shl">${L.slice(0,60).map(({r,s})=>lineHtml(r,s.id)).join('')}</ul></div>`:'<p class="panel empty">No points match. Try fewer or shorter words.</p>'}`}
function sheetTree(){return `<div class="chs">${SH.chapters.map(c=>`<details class="chd panel" data-k="${esc(c.id)}" style="--cc:#2F4F8F"${SV.open.has(c.id)?' open':''}><summary><span class="chb">${esc(c.id)}</span><span class="cht"><b>${esc(c.title)}</b><small>${c.subs.length} ${c.subs.length===1?'sheet':'sheets'} · ${c.subs.reduce((t,s)=>t+shRows(s).length,0)} points</small></span></summary><ul class="shs">${c.subs.map(s=>`<li><button class="crow" data-sheet="${esc(s.id)}"><b>${esc(s.title)}</b><small>${shRows(s).length}</small></button></li>`).join('')}</ul></details>`).join('')}</div>`}
function viewSheets(){app.innerHTML=`<h2>Summary sheets</h2><p class="lede">The bottom line of every checked point, one sheet per subchapter, each with its source and page. Where a full evidence card exists, the point links to it.</p>
  <input class="search" id="shq" type="search" aria-label="Search all points" placeholder="Search all points, e.g. vasopressin, refeeding" value="${esc(SV.q)}"><div id="shout" style="margin-top:14px"></div>`;
  const draw=()=>{$('#shout').innerHTML=SV.q.trim().length>1?sheetHits():sheetTree();app.querySelectorAll('.chd').forEach(d=>d.ontoggle=()=>SV.open[d.open?'add':'delete'](d.dataset.k))};
  $('#shq').oninput=e=>{SV.q=e.target.value;draw()};draw()}
function viewSheet(id){const L=shSubs(),i=L.findIndex(x=>x.s.id===id);if(i<0)return viewSheets();const {c,s}=L[i],p=L[i-1],n=L[i+1];SV.open.add(c.id);
  app.innerHTML=`<p class="crumb"><button class="linkb" data-sheet="">Summary sheets</button> › ${esc(c.id)} ${esc(c.title)}</p><h2>${esc(s.title)}</h2>
  <div class="shbar"><span class="count">${shRows(s).length} ${shRows(s).length===1?'point':'points'}</span><button class="chip" id="shh" aria-pressed="${SV.hide}">Test my recall: hide the points</button></div>
  ${s.groups.map(g=>`<h3 class="shg">${esc(g.g)}</h3><div class="panel"><ul class="shl">${g.r.map(r=>lineHtml(r)).join('')}</ul></div>`).join('')}
  <div class="rnav">${p?`<button class="btn quiet" data-sheet="${esc(p.s.id)}">‹ ${esc(p.s.title)}</button>`:''}${n?`<button class="btn quiet end" data-sheet="${esc(n.s.id)}">${esc(n.s.title)} ›</button>`:''}</div>`;
  $('#shh').onclick=()=>{SV.hide=!SV.hide;viewSheet(id);$('#shh').focus()}}
document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;const b=t.closest('[data-sheet]'),w=t.closest('[data-show]');
  if(b){location.hash=b.dataset.sheet?'sheet-'+b.dataset.sheet:'sheets'}
  if(w){const d=w.nextElementSibling;d.hidden=false;d.tabIndex=-1;w.remove();d.focus({preventScroll:true})}});

function route(){closeModal();const h=decodeURIComponent(location.hash.slice(1));const tab=h==='trials'||h==='conflicts'?h:h.startsWith('sheet')?'sheets':'topics';
  document.querySelectorAll('header nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.v===tab?'page':'false'));
  if(h==='trials')viewTrials();else if(h==='conflicts')viewConflicts();
  else if(tab==='sheets'){if(SH){h==='sheets'?viewSheets():viewSheet(h.slice(6))}else{app.innerHTML='<p class="empty">Loading the sheets…</p>';
    loadSheets().then(()=>{if(location.hash.slice(1)===h)route()},()=>{if(location.hash.slice(1)===h)app.innerHTML='<p class="empty">The sheets could not be loaded. Reload the page.</p>'});return}}
  else{LX.viewAt(h);return}
  LX.place()}
document.querySelectorAll('header nav button').forEach(b=>b.onclick=()=>{if(location.hash.slice(1)===b.dataset.v){LX.top();route()}else location.hash=b.dataset.v});
new ResizeObserver(()=>document.documentElement.style.setProperty('--hh',$('header').offsetHeight+'px')).observe($('header'));
window.addEventListener('hashchange',route);

(async()=>{const g=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});
  try{const [lib,tr,cf,sr]=await Promise.all([g('data/library.json'),g('data/trials.json'),g('data/conflicts.json'),g('data/sources.json')]);
    LX.setLib(lib);TR=tr;TR.trials.forEach(t=>TRM[t.id]=t);CF=cf;SR=sr;(SR.sources||[]).forEach(s=>SRM[s.key]=s)}
  catch(e){app.innerHTML='<p class="empty">The library files could not be loaded. Reload the page.</p>';return}
  route()})();
}
