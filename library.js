/* Evidence library — shared by the EDIC quiz (Library tab) and the stand-alone Evidence Library artifact.
   SAME FILE in both artifacts: edit it in quiz/, then tools/build_ref.py copies it to ref/ and both are published together.
   EvLib(ctx) returns {setLib, view, cardLink, open, LIB}. ctx.quiz is null in the reference app: every quiz feature
   (accuracy, Test me, mastery, linked questions, practise buttons) is drawn only when ctx.quiz is set. */
/* Pictures (pilot 4 Dec 2026): Fig.html(f,cls) draws a resolved picture object {src,alt,title,caption,credit}
   (built by build/images.py); SVG files are fetched and inlined so they follow the light/dark theme. */
window.Fig=(function(){const C={};const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function html(f,cls){if(!f||!f.src)return '';return `<figure class="qfig ${cls||''}"><div class="qimg" data-src="${esc(f.src)}" data-alt="${esc(f.alt)}" role="img" aria-label="${esc(f.alt)}"></div><figcaption>${f.title?`<b>${esc(f.title)}.</b> `:''}${f.caption?esc(f.caption)+'. ':''}<span class="credit">${esc(f.credit)}</span></figcaption></figure>`}
function load(src){if(!C[src])C[src]=fetch(src).then(r=>r.ok?r.text():Promise.reject(r.status));return C[src]}
function hydrate(){for(const d of document.querySelectorAll('.qimg[data-src]:not([data-done])')){d.dataset.done='1';const src=d.dataset.src;
  if(/\.svg$/i.test(src))load(src).then(t=>{d.innerHTML=t;const s=d.querySelector('svg');if(s){s.setAttribute('aria-hidden','true');s.removeAttribute('role')};requestAnimationFrame(()=>{if(d.scrollWidth>d.clientWidth+2&&!(d.nextElementSibling&&d.nextElementSibling.classList.contains('qhint'))){const h=document.createElement('p');h.className='qhint';h.textContent='Swipe the strip sideways to see all of it →';d.after(h)}})}).catch(()=>{d.textContent='The picture could not be loaded.'});
  else{const i=new Image();i.src=src;i.alt=d.dataset.alt||'';d.removeAttribute('role');d.removeAttribute('aria-label');d.appendChild(i)}}}
new MutationObserver(hydrate).observe(document.documentElement,{childList:true,subtree:true});
return {html,hydrate}})();
window.EvLib=function(ctx){
'use strict';
const {esc,pct,fmtDate,heatBg}=ctx,Q=ctx.quiz;
let LIB={topics:[],cards:[]},LIBM={};const LV={topic:null,card:null,q:'',tab:'topics'};
const app=()=>ctx.app();
function setLib(d){LIB=d&&d.cards?d:{topics:[],cards:[]};LIBM={};LIB.cards.forEach(c=>LIBM[c.id]=c)}
const libSrc=k=>ctx.srcLabel(k)||k;
const chgLbl=c=>{const T=(LIB.topics||[]).find(t=>t.cards.includes(c.id));return (T&&T.changes_label)||'ERC-ESICM'};
const topicOf=id=>LIB.topics.find(t=>t.cards.includes(id));
const cardFor=qid=>LIB.cards.find(c=>(c.questions||[]).includes(qid));
const libQs=c=>Q?(c.questions||[]).map(id=>Q.QM[id]).filter(Boolean):[];
function libStat(qs){const sn=qs.filter(q=>Q.P(q.id)),p=sn.reduce((t,q)=>t+Q.P(q.id).last,0);return {n:qs.length,seen:sn.length,pct:sn.length?pct(p,sn.length):null}}
function open(t,c){ctx.go(t||null,c||null)}
function openCard(id){const c=LIBM[id];if(!c)return;if(ctx.isModal())ctx.closeModal(true);open(topicOf(id)?.id,id)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-lcard]');if(b){e.preventDefault();openCard(b.dataset.lcard)}});
function cardLink(q){const c=cardFor(q.id);return c?`<p class="evlink"><button class="btn sm quiet" data-lcard="${esc(c.id)}">📖 Evidence card: ${esc(c.title)}</button></p>`:''}

/* ---- flowchart: {steps:[{t,kind,card}|{q,card,branches:[{label,steps}]}]} */
function flowHtml(f){const step=s=>s.q?`<div class="fq${s.card?' lnk':''}"${s.card?` data-lcard="${esc(s.card)}"`:''}>${esc(s.q)}</div><div class="fbr">${s.branches.map(b=>`<div class="fcol"><span class="flab">${esc(b.label)}</span>${b.steps.map(step).join('<i class="far"></i>')}</div>`).join('')}</div>`
  :`<div class="fs ${esc(s.kind||'act')}${s.card?' lnk':''}"${s.card?` data-lcard="${esc(s.card)}"`:''}>${esc(s.t)}${s.card?' <span class="go">›</span>':''}</div>`;
  return `<div class="flow">${f.steps.map(step).join('<i class="far"></i>')}</div>`}

/* ---- timeline */
function timelineHtml(L){const K={trial:'Trial',guideline:'Guideline',newer:'Newer than guideline'};
  return `<ol class="tl">${L.map(e=>`<li class="${esc(e.kind)}"><span class="ty">${esc(String(e.y))}</span><span class="tk">${K[e.kind]||''}</span>${e.trial&&ctx.TRM[e.trial]?`<button class="tlb" data-trial="${esc(e.trial)}">${esc(e.label)}</button>`:`<span>${esc(e.label)}</span>`}</li>`).join('')}</ol>`}

/* ---- forest plot (log scale, one ratio per trial). Direction-normalised (4 Dec): every row is drawn so that
   right = more patients do well. Rows whose outcome is bad (pol 'bad': death, poor outcome, adverse events) are
   mirrored about 1 (drawn at 1/x); the number printed beside each row is always the trial's reported ratio. */
function forestHtml(F){const rows=F.groups.flatMap(g=>g.rows);
  const pos=r=>r.pol==='bad'?{e:1/r.est,a:1/r.hi,b:1/r.lo}:{e:r.est,a:r.lo,b:r.hi};
  const P=rows.map(pos),lo=Math.min(.25,...P.map(p=>p.a)),hi=Math.max(4,...P.map(p=>p.b));
  const W=560,L0=8,R0=W-8,lx=v=>L0+(Math.log(v)-Math.log(lo))/(Math.log(hi)-Math.log(lo))*(R0-L0);
  const ticks=[1/16,1/8,.25,.5,1,2,4,8,16].filter(t=>t>=lo&&t<=hi);
  const cls=r=>{const p=pos(r);if(p.a<=1&&p.b>=1)return 'ns';return p.a>1?'fav':'harm'};
  const word={ns:'no clear difference',fav:'favours intervention',harm:'favours control'};
  const line=r=>{const c=cls(r),p=pos(r),x1=lx(p.a),x2=lx(p.b),x=lx(p.e);return `<svg viewBox="0 0 ${W} 26" class="fsvg" role="img" aria-label="${esc(r.metric)} ${r.est} (${r.lo} to ${r.hi}), ${word[c]}"><line x1="${lx(1)}" x2="${lx(1)}" y1="0" y2="26" class="one"/><line x1="${x1}" x2="${x2}" y1="13" y2="13" class="ci ${c}"/><rect x="${x-6}" y="7" width="12" height="12" class="pt ${c}"/></svg>`};
  const axis=`<svg viewBox="0 0 ${W} 22" class="fsvg ax">${ticks.map(t=>`<line x1="${lx(t)}" x2="${lx(t)}" y1="0" y2="5"/>`).join('')}<text x="${lx(1)}" y="17">no difference</text></svg><div class="fends"><span>← favours control</span><span>favours intervention →</span></div>`;
  const f2=v=>(+v).toFixed(2);
  return `<div class="forest">${F.groups.map(g=>`<div class="fg"><h5>${esc(g.name)}</h5>${g.rows.map(r=>{const c=cls(r);return `<div class="fr"><div class="fl"><button class="tlb" data-trial="${esc(r.trial)}"><b>${esc(r.label)}</b></button><small>${esc(r.outcome)}${r.pol==='bad'?' <span class="fmir" title="Bad outcome: drawn mirrored so right is still better">↔ lower is better</span>':''}</small></div><div class="fp">${line(r)}</div><div class="fv ${c}">${esc(r.metric)} ${f2(r.est)}<small>${f2(r.lo)}–${f2(r.hi)}${r.calc?' *':''}</small><small class="fw">${word[c]}</small></div></div>`}).join('')}</div>`).join('')}
   <div class="fr axr"><div class="fl"></div><div class="fp">${axis}</div><div class="fv"></div></div>
   <p class="fnote">${esc(F.note)} Every row reads the same way: right of the line = more patients do well with the intervention. For bad outcomes (death, poor outcome, adverse events; marked ↔) a ratio below 1 is good, so those rows are drawn mirrored; the number shown is always the trial's reported ratio. <span class="k ns"></span>CI crosses 1 <span class="k fav"></span>favours intervention <span class="k harm"></span>favours control.${rows.some(r=>r.calc)?' * Computed from the reported counts.':''}</p></div>`}

/* ---- time-window chart */
function windowsHtml(Wd){const W=560,L0=4,R0=W-4,x=h=>L0+h/Wd.max*(R0-L0);const tk=[0,24,48,72,96].filter(t=>t<=Wd.max);
  return `<div class="wins">${Wd.rows.map(r=>`<div class="wr"><div class="wl"><b>${esc(r.label)}</b><small>${esc(r.note||'')}</small></div><svg viewBox="0 0 ${W} 22" class="fsvg">${tk.map(t=>`<line x1="${x(t)}" x2="${x(t)}" y1="0" y2="22" class="grid"/>`).join('')}<rect x="${x(r.start)}" y="5" width="${Math.max(4,x(r.end)-x(r.start))}" height="12" rx="6" class="bar ${esc(r.kind||'')}"/>${r.mark!=null?`<line x1="${x(r.mark)}" x2="${x(r.mark)}" y1="2" y2="20" class="mk"/>`:''}</svg></div>`).join('')}
   <div class="wr"><div class="wl"></div><svg viewBox="0 0 ${W} 18" class="fsvg ax">${tk.map(t=>`<text x="${Math.min(Math.max(x(t),10),W-14)}" y="13">${t} h</text>`).join('')}</svg></div></div>`}

/* ---- concept map (node x,y in % of a 1000×640 canvas) */
function wrapT(t,n){const w=t.split(' '),L=[];let s='';for(const x of w){if((s+' '+x).trim().length>n&&s){L.push(s);s=x}else s=(s+' '+x).trim()}if(s)L.push(s);return L}
function conceptHtml(C){const W=1000,H=640,bw=200,P={};
  C.nodes.forEach(n=>{const L=wrapT(n.t,24);P[n.id]={x:n.x/100*W,y:n.y/100*H,L,h:L.length*18+16,n}});
  const edge=e=>{const a=P[e.a],b=P[e.b];const ang=Math.atan2(b.y-a.y,b.x-a.x);const off=(p,s)=>{const dx=Math.cos(ang)*s,dy=Math.sin(ang)*s;const kx=Math.abs(dx)>0.01?(bw/2)/Math.abs(dx):1e9,ky=Math.abs(dy)>0.01?(p.h/2)/Math.abs(dy):1e9;const k=Math.min(kx,ky);return [p.x+dx*k*s,p.y+dy*k*s]};
    const [x1,y1]=off(a,1),[x2,y2]=off(b,-1);const mx=(x1+x2)/2,my=(y1+y2)/2;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="ce" marker-end="url(#ah)"/>${e.l?`<text x="${mx}" y="${my-4}" class="cel">${esc(e.l)}</text>`:''}`};
  const node=id=>{const p=P[id],lk=C.links&&C.links[id];return `<g class="cn ${esc(p.n.kind||'')}${lk?' lnk':''}"${lk?` data-lcard="${esc(lk)}" tabindex="0" role="button"`:''}><rect x="${p.x-bw/2}" y="${p.y-p.h/2}" width="${bw}" height="${p.h}" rx="9"/>${p.L.map((l,i)=>`<text x="${p.x}" y="${p.y-p.h/2+21+i*18}">${esc(l)}</text>`).join('')}${lk?`<text x="${p.x+bw/2-10}" y="${p.y-p.h/2+14}" class="go">›</text>`:''}</g>`};
  const sk=(C.source||'').split(' ')[0],rest=(C.source||'').slice(sk.length);
  return `<div class="cmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(C.title)}"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="ahp"/></marker></defs>${C.edges.map(edge).join('')}${Object.keys(P).map(node).join('')}</svg></div><p class="fnote">Boxes with › open the matching card. Source: ${esc(libSrc(sk))}${esc(rest)}.</p>`}

/* ---- guideline comparison matrix */
function matrixHtml(Mx){return `<div class="panel"><table class="stack mx"><thead><tr><th></th>${Mx.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${Mx.rows.map(r=>`<tr><td><b>${esc(r.t)}</b></td>${r.v.map((v,i)=>`<td class="${r.agree[i]?'ag':'df'}">${esc(v)}${r.agree[i]?'':'<span class="mxk">differs</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="fnote">${esc(Mx.note)}</p>`}

/* ---- mastery matrix (quiz only): cards × question type */
const LANES=[['Guideline-led',q=>q.basis!=='textbook'],['Textbook-led',q=>q.basis==='textbook'],['On a named trial',q=>(q.source.trials||[]).length>0]];
function masteryHtml(cards){return `<div class="panel"><table class="stack mst"><thead><tr><th>Card</th>${LANES.map(l=>`<th>${l[0]}</th>`).join('')}<th>All</th></tr></thead><tbody>${cards.map(c=>{const qs=libQs(c);const cell=L=>{const s=libStat(L);return s.n?`<td><button class="mcell" data-lprac="${esc(c.id)}" data-ids="${esc(L.map(q=>q.id).join(','))}" style="background:${s.pct==null?'var(--panel2)':heatBg(s.pct)}">${s.pct==null?'—':s.pct+'%'}<small>${s.seen}/${s.n}</small></button></td>`:'<td class="na">·</td>'};
   return `<tr><td><button class="qref" data-lcard="${esc(c.id)}">${esc(c.title)}</button></td>${LANES.map(l=>cell(qs.filter(l[1]))).join('')}${cell(qs)}</tr>`}).join('')}</tbody></table></div>
   <div class="legend"><span><i style="background:var(--amber-soft)"></i>weak</span><span><i style="background:var(--soft)"></i>strong</span><span><i style="background:var(--panel2);border:1px solid var(--line)"></i>not answered</span><span>Tap a cell to practise those questions.</span></div>`}
/* ---- card flags (17 Dec): ctx.flags = {all(), get(id), set(id, v|null) -> Promise, where()} or null.
   A flag is {r:[reasons], n:'note', at:ms}. Stored per user: quiz in marks.cardflags, library in data/users/<id>/cardflags. */
const FLAGR=['Wrong or outdated fact','Missing or incomplete','Abbreviation not written out','Key numbers poorly chosen','Unclear wording','Layout or style','Other'];
const FL=ctx.flags||null;
const flagText=f=>[(f.r||[]).join('; '),f.n||''].filter(Boolean).join(': ');
function flagHtml(c){if(!FL)return '';const f=FL.get(c.id);
  return `<details class="cflag${f?' on':''}" data-cflag="${esc(c.id)}"${f?' open':''}><summary>⚑ ${f?'Flagged: '+esc(flagText(f)):'Flag a problem with this card'}</summary>
  <div class="cfr" role="group" aria-label="What is wrong">${FLAGR.map(r=>`<button type="button" class="chip" data-fr="${esc(r)}" aria-pressed="${!!(f&&(f.r||[]).includes(r))}">${esc(r)}</button>`).join('')}</div>
  <label class="cfl">What should change? <textarea rows="3" data-fn placeholder="e.g. write out SvO₂ the first time; the main number should be the normal value">${esc(f?f.n||'':'')}</textarea></label>
  <div class="cfb"><button type="button" class="btn sm" data-fsave>Save flag</button>${f?'<button type="button" class="btn sm quiet" data-fdel>Remove flag</button>':''}<span class="cfs" aria-live="polite">${f?'Saved '+esc(fmtDate(f.at))+' · '+esc(FL.where()):esc(FL.where())}</span></div></details>`}
function bindFlags(A){A.querySelectorAll('[data-cflag]').forEach(d=>{const id=d.dataset.cflag,st=d.querySelector('.cfs');
  d.querySelectorAll('[data-fr]').forEach(b=>b.onclick=()=>b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')==='true'?'false':'true'));
  const save=async v=>{st.textContent='Saving…';try{await FL.set(id,v);view()}catch(e){st.textContent='Not saved: try again'}};
  const sb=d.querySelector('[data-fsave]');if(sb)sb.onclick=()=>{const r=[...d.querySelectorAll('[data-fr][aria-pressed="true"]')].map(b=>b.dataset.fr),n=d.querySelector('[data-fn]').value.trim();
    if(!r.length&&!n){st.textContent='Pick a reason or write a note first';return}save({r,n,at:Date.now()})};
  const db=d.querySelector('[data-fdel]');if(db)db.onclick=()=>save(null)})}
function flagListHtml(){if(!FL)return '';const M=FL.all(),ids=Object.keys(M).filter(id=>LIBM[id]).sort((a,b)=>(M[b].at||0)-(M[a].at||0));if(!ids.length)return '';
  return `<details class="panel pad flist"><summary><b>Flagged cards (${ids.length})</b> · to fix later</summary><ul>${ids.map(id=>`<li><button class="linkb" data-lcard="${esc(id)}">${esc(LIBM[id].title)}</button> <small>${esc(flagText(M[id]))}</small></li>`).join('')}</ul></details>`}
function bind(){const A=app();if(FL)bindFlags(A);
  A.querySelectorAll('[data-lprac]').forEach(b=>b.onclick=()=>{const ids=b.dataset.ids.split(',').filter(Boolean);Q.startRound(Q.orderL(ids.map(i=>Q.QM[i]),'weak').map(q=>q.id),'Card: '+LIBM[b.dataset.lprac].title)});
  A.querySelectorAll('[data-ltopic]').forEach(b=>b.onclick=()=>open(b.dataset.ltopic));
  A.querySelectorAll('.cn.lnk').forEach(g=>g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
  A.querySelectorAll('[data-cfq]').forEach(b=>b.onclick=()=>{const n=+b.dataset.cfq;Q.startRound(Q.QS().filter(q=>q.conflict===n).map(q=>q.id),'Conflict '+n)});
  A.querySelectorAll('[data-ltab]').forEach(b=>b.onclick=()=>{LV.tab=b.dataset.ltab;view()});
  const s=A.querySelector('#lsearch');if(s)s.oninput=()=>{LV.q=s.value;const p=s.selectionStart;view();const n=app().querySelector('#lsearch');n.focus();n.setSelectionRange(p,p)}}

const visText=v=>typeof v==='string'?[v]:v&&typeof v==='object'?Object.entries(v).flatMap(([k,x])=>['type','src','credit','id','kind','svg','d','sec'].includes(k)?[]:visText(x)):[];
const cardText=c=>[c.title,c.q,c.bottom,c.headline||'',...visText(c.visuals||[]),...(c.abbr||[]).flat(),...c.recs.map(r=>r.lead||''),...c.numbers.flat(),...c.recs.map(r=>r.text),...(c.compare||[]).map(r=>r.text),...(c.pearls||[]),...(c.timeline||[]).map(e=>e.label),c.cls||'',...(c.doses||[]).flatMap(d=>[d.use,d.dose,d.note||'']),...(c.mech||[]),...(c.harms||[]),...(c.monitor||[]),...(c.stop||[])].join(' ').toLowerCase();
function view(st){if(st){LV.topic=st.topic||null;LV.card=st.card||null}
  if(!LIB.topics.length){app().innerHTML='<h2>Library</h2><p class="panel empty">The library could not be loaded.</p>';return}
  if(LV.card&&LIBM[LV.card])return libCard(LIBM[LV.card]);
  const T=LIB.topics.find(t=>t.id===LV.topic);if(T)return libTopic(T);
  const w=words(LV.q),hits=findCards(LV.q);
  paint(`<h2>${Q?'Library':'Evidence library'}</h2><p class="lede">${Q?'Evidence cards: one clinical question each, answered from the current guideline, with the trials behind it, how the advice changed, where sources disagree, and the quiz questions that test it.':'One clinical question per card, answered from the current guideline, with the trials behind it, how the advice changed and where sources disagree.'} Topics are added chapter by chapter.</p>
  <input class="search" id="lsearch" type="search" placeholder="Search the cards, e.g. MAP, TTM2, propofol" value="${esc(LV.q)}">
  ${flagListHtml()}${ctx.homeExtra?ctx.homeExtra():''}
  ${w.length?`<p class="count">${hits.length} card${hits.length===1?'':'s'} match</p>${hits.length?`<div class="tiles">${hits.map(c=>`<button class="tile" data-lcard="${esc(c.id)}"><b>${esc(c.title)}</b><span>${esc(c.bottom)}</span><span>${esc(topicOf(c.id)?.title||'')}</span></button>`).join('')}</div>`:'<p class="panel empty">No card matches.</p>'}`
  :`${w.length?'':shelfHtml()}${tabsHtml()}${LV.tab==='drugs'&&drugTopic()?drugTiles(drugTopic()):chapterTree()}`}
  <p class="rsrc">Library version ${esc(LIB.version||'')}.</p>`);bind();keepOpen()}

/* ---- home: chapters → subchapters (topics) → cards, collapsible; chapter badge colour + topic system-colour dot */
const OPEN=new Set();
const CHC=['#8E3A1C','#2F6B8F','#4E7A3A','#7A4E9A','#A0670F','#1F7A72','#9A3B5C','#4A5AA8','#6B6B2A','#B0472A','#3A6E9E','#7D5A3C','#2E8A5A'];
function chapterTree(){const T=LIB.topics.filter(t=>t.kind!=='drugs');const chs=[...new Set(T.map(t=>t.ch||'Other'))];
  const qline=cards=>{if(!Q)return '';const s=libStat([...new Set(cards.flatMap(id=>libQs(LIBM[id])))]);return `<span class="tq">${s.pct==null?'Not practised yet':'Your accuracy '+s.pct+'% ('+s.seen+'/'+s.n+')'}</span>`};
  return `<div class="chs">${chs.map((ch,i)=>{const ts=T.filter(t=>(t.ch||'Other')===ch);const n=ts.reduce((a,t)=>a+t.cards.length,0);const k='ch:'+ch;
    return `<details class="chd panel" data-k="${esc(k)}" style="--cc:${CHC[i%CHC.length]}"${OPEN.has(k)?' open':''}><summary><span class="chb">${esc(ch)}</span><span class="cht"><b>${esc((ch==='T'?'Single topics: ':'')+ts.map(t=>t.title).join(' · '))}</b><small>${ts.length} ${ch==='T'?'group':'subchapter'}${ts.length===1?'':'s'} · ${n} cards</small></span></summary><div class="chin">${ts.map(t=>{const tk='t:'+t.id;
      return `<details class="tpd" data-k="${esc(tk)}"${OPEN.has(tk)?' open':''}><summary><i class="tdot" style="background:${esc((t.system||{}).c||'')||'var(--cc)'}"></i><b>${esc(t.title)}</b><small>${t.cards.length} cards</small>${qline(t.cards)}</summary><button class="linkb tov" data-ltopic="${esc(t.id)}">${t.kind==='cat'?'All cards of this group ›':'Topic overview: pathway, concept map, comparison ›'}</button><ul class="crows">${t.cards.map(id=>LIBM[id]).filter(Boolean).map(c=>`<li><button class="crow" data-lcard="${esc(c.id)}"><b>${esc(c.title)}</b><span>${esc(c.headline||c.bottom)}</span></button></li>`).join('')}</ul></details>`}).join('')}</div></details>`}).join('')}</div>`}
function keepOpen(){app().querySelectorAll('details[data-k]').forEach(d=>d.addEventListener('toggle',()=>{d.open?OPEN.add(d.dataset.k):OPEN.delete(d.dataset.k)}))}

function libTopic(T){const cards=T.cards.map(id=>LIBM[id]);
  if(T.kind==='drugs'){paint(`${crumb(T,T.title)}<h2>${esc(T.title)}</h2><p class="lede">${esc(T.intro)}</p>${drugTiles(T)}`);bind();return}
  paint(`${crumb(T,T.title)}<h2>${esc(T.title)}</h2><p class="lede">${esc(T.intro)}</p>
  <h3>Cards</h3><div class="tiles">${cards.map(c=>{const s=Q?libStat(libQs(c)):null;return `<button class="tile" data-lcard="${esc(c.id)}" style="border-left-color:${esc((T.system||{}).c||'')}"><b>${esc(c.title)}</b><span class="th">${esc(c.headline||c.bottom)}</span>${Q?`<span>${s.n} questions${s.pct==null?'':' · '+s.pct+'%'}</span>`:''}</button>`}).join('')}</div>
  ${T.flow?`<h3>The pathway at a glance</h3><div class="panel pad">${flowHtml(T.flow)}<p class="fnote">Steps with › open the matching card.</p></div>
  <h3>Concept map</h3><div class="panel pad"><p class="subt">${esc(T.concept.title)}</p>${conceptHtml(T.concept)}</div>
  <h3>${esc(T.matrix.title)}</h3>${matrixHtml(T.matrix)}`:''}
  ${cards.some(c=>c.changed)?`<h3>What changed: ${esc(T.changes_label||'ERC-ESICM')} 2021 → 2025</h3><div class="panel"><table class="stack chg"><thead><tr><th>Card</th><th>2021</th><th>2025</th></tr></thead><tbody>${cards.filter(c=>c.changed).map(c=>`<tr><td><button class="qref" data-lcard="${esc(c.id)}">${esc(c.title)}</button></td><td>${esc(c.changed.from)}</td><td>${esc(c.changed.to)}</td></tr>`).join('')}</tbody></table></div><p class="fnote">From ${esc(libSrc((T.changes_src||'PRC25').split(' ')[0]))}, Table 1, paraphrased.</p>`:''}
  ${Q?`<h3>Your mastery</h3>${masteryHtml(cards)}`:''}`);bind()}

/* ---- F2 evidence card (design F2, chosen 4 Dec 2026): system-colour opening panel with an action title and
   an illustrated number line, a key-number strip straddling its edge, then the guideline body with
   Do / Consider / Don't / Note pills, a trial box and collapsible rows. Data: headline, key, numberline,
   trialbox, recs[].verb, changed.pill, topic.system (from build/lib_f2.py). */
const VB={do:['Do','do'],consider:['Consider','con'],dont:["Don't",'dont'],note:['Note','note']};
const WAVE={arterial:{w:120,d:'c20 0 26 -40 40 -42c12 -2 16 24 26 24c8 0 12 -8 20 -8c12 0 18 26 34 26',y:74},
  ecg:{w:110,d:'h20l4 -6l4 6h10l3 5l5 -42l5 50l3 -13h14q9 -16 18 0h24',y:70}};
function nlHtml(N,narrow){const W=narrow?400:660,Y=124,fs=narrow?16:13,cw=fs*.58;let H=196;const [lo,hi]=N.axis;
  const x=v=>(v-lo)/(hi-lo)*W;const rows={};const put=(cands,x0,txt,anchor)=>{const w=txt.length*cw,a=anchor==='middle'?x0-w/2:anchor==='end'?x0-w:x0,b=a+w;
    for(const y of cands){const R=rows[y]||(rows[y]=[]);if(!R.some(([p,q])=>a<q+8&&b>p-8)){R.push([a,b]);return y}}return cands[cands.length-1]};
  const clampA=(x0,txt)=>{const w=txt.length*cw;if(x0-w/2<0)return ['start',0];if(x0+w/2>W)return ['end',W];return ['middle',x0]};
  let s='';const leg=[];const wv=WAVE[N.wave];
  if(wv){let d=`M0 ${wv.y}`;for(let i=0;i<W;i+=wv.w)d+=wv.d;s+=`<path d="${d}" class="nl-wave"/>`}
  s+=`<line x1="0" x2="${W}" y1="${Y}" y2="${Y}" class="nl-axis"/>`;const lab=[];
  /* row pitch must exceed the label's rendered box: at 380px the svg scales to ~0.78, so 18 units (14px) is less than a 16px label's 18px box (t_f2 'nl labels overlap', 20 Dec) */
  const pitch=narrow?28:18,below=[168,168+pitch,168+2*pitch],above=[100,100-pitch,100-2*pitch];
  lab.push(`<text x="0" y="${put(below,0,String(lo),'start')}" class="nl-faint">${esc(String(lo))}</text>`);
  const ht=`${hi} ${N.unit}`;lab.push(`<text x="${W}" y="${put(below,W,ht,'end')}" text-anchor="end" class="nl-faint">${esc(ht)}</text>`);
  (N.bands||[]).forEach(b=>{const a=x(b.lo),w=Math.max(8,x(b.hi)-a);s+=`<rect x="${a}" y="${Y-14}" width="${w}" height="28" rx="14" class="nl-band${b.strong?' strong':''}"/>`;
    if(b.l){const ax=Math.min(a+8,W-b.l.length*cw);lab.push(`<text x="${ax}" y="${put(above,ax,b.l,'start')}" class="nl-strong">${esc(b.l)}</text>`)}});
  (N.dated||[]).forEach(d=>{if(d.lo!=null){s+=`<rect x="${x(d.lo)}" y="${Y-7}" width="${x(d.hi)-x(d.lo)}" height="14" rx="7" class="nl-dated"/>`}else s+=`<circle cx="${x(d.v)}" cy="${Y}" r="6" class="nl-dated"/>`;
    const cx=d.lo!=null?(x(d.lo)+x(d.hi))/2:x(d.v);if(narrow){leg.push(`<span><i class="lg-d"></i>${esc(d.l)}</span>`);return}const [an,ax]=clampA(cx,d.l);lab.push(`<text x="${ax}" y="${put(below,ax,d.l,an)}" text-anchor="${an}" class="nl-faint">${esc(d.l)}</text>`)});
  (N.ticks||[]).forEach(t=>{const tx=x(t.v);s+=`<path d="M${tx} ${Y+18}v10" class="nl-tick"/>`;const [an,ax]=clampA(tx,t.l);lab.push(`<text x="${ax}" y="${put(below,ax,t.l,an)}" text-anchor="${an}" class="nl-strong">${esc(t.l)}</text>`)});
  if(N.arms){const xs=N.arms.vals.map(x);xs.forEach(v=>s+=`<circle cx="${v}" cy="${Y}" r="8" class="nl-arm"/>`);
    const m=(Math.min(...xs)+Math.max(...xs))/2,[an,ax]=clampA(m,N.arms.l);if(narrow)leg.unshift(`<span><i class="lg-a"></i>${esc(N.arms.l)}</span>`);else lab.push(`<text x="${ax}" y="${put(above,ax,N.arms.l,an)}" text-anchor="${an}" class="nl-mid">${esc(N.arms.l)}</text>`)}
  const aria=[...(N.bands||[]).filter(b=>b.l).map(b=>b.l),...(N.ticks||[]).map(t=>t.l),N.arms?N.arms.l:'',...(N.dated||[]).map(d=>d.l)].filter(Boolean).join('; ');
  const used=Object.keys(rows).map(Number);const maxY=Math.max(168,...used),minY=Math.min(168,...used);if(maxY>168+pitch)H=maxY+10;const y0=wv?24:Math.min(minY-16,narrow?60:70);return `<svg viewBox="0 ${y0} ${W} ${H-y0}" class="nl" role="img" aria-label="Scale ${esc(String(lo))} to ${esc(ht)}: ${esc(aria)}" style="font-size:${fs}px">${s}${lab.join('')}</svg>${leg.length?`<p class="nl-leg">${leg.join('')}</p>`:''}`}
/* a symbol unit (%, ×) sits on the number at the same size and weight; a word unit (mmHg, mL/min) stays small beside it */
const SYMU=new Set(['%','×','‰']);
const kvu=k=>k.u?(SYMU.has(k.u)?`<span class="nw">${esc(k.v)}${esc(k.u)}</span>`:`<span class="nw">${esc(k.v)}</span> <small>${esc(k.u)}</small>`):esc(k.v);
function keyHtml(K){const m=K.main;return `<div class="f2-keys n${1+(K.side||[]).length}"><div class="kb main"><span class="kl">${esc(m.l)}</span><span class="kv">${kvu(m)}</span>${m.sub?`<span class="ks">${esc(m.sub)}</span>`:''}</div>${(K.side||[]).map(k=>`<div class="kb"><span class="kl">${esc(k.l)}</span><span class="kv${String(k.v).split(/[ -]/).some(w=>w.length>9)?' long':''}">${kvu(k)}</span>${k.sub?`<span class="ks">${esc(k.sub)}</span>`:''}</div>`).join('')}</div>`}
function trialBoxHtml(B){const t=ctx.TRM[B.id];if(!t)return '';const yr=t.year?' '+t.year:'';const nm=(t.label||B.id).split(' (')[0];
  const TN={same:'same',better:'better',worse:'worse'};
  return `<div class="f2-trial"><div class="tb-h"><button class="tlb" data-trial="${esc(B.id)}"><b>${esc(nm)}${esc(yr)}</b></button>${t.n?`<span class="tb-n">n = ${esc(Number(t.n).toLocaleString('en-GB'))}</span>`:''}<span class="vpill ${TN[B.tone]||'same'}">${esc(B.verdict)}</span></div>
   <div class="tb-bars">${B.arms.map(([l,p])=>`<span class="tb-l">${esc(l)}</span><span class="tb-t"><i style="width:${Math.min(100,+p)}%"></i></span><b>${esc(p)}%</b>`).join('')}</div>
   <p class="tb-o">${esc(B.out)} · ${esc(B.ratio)}</p></div>`}
/* ---- picture box and teaching cards (order 29, 27 Dec 2026): card fields `visuals` and `layout:'know'`.
   visuals: {type:'eq',title,rows:[{l,r:[text|{n,d}],s}],legend:[[symbol,meaning]],note} | {type:'fig',...resolved picture} | {type:'flow',title,steps}
   | {type:'table',title,cols,rows,note} | {type:'list',title,items:[{h,t,x}],note}. They do not count toward the card's length limits. */
function eqHtml(v){const tk=x=>typeof x==='string'?`<span>${esc(x)}</span>`:`<span class="fr2"><i>${esc(x.n)}</i><i>${esc(x.d)}</i></span>`;
  return `${v.rows.map(r=>`<div class="eqr"><div class="eqm"><b>${esc(r.l)}</b><span>=</span>${r.r.map(tk).join('')}</div>${r.s?`<small>${esc(r.s)}</small>`:''}</div>`).join('')}${v.legend?`<dl class="eql">${v.legend.map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`:''}`}
const shortSrc=k=>esc(libSrc(k).replace(/ \(.*$/,'').replace(/, Ch \d+ .*$/,''));
function sxHtml(c){return `<nav class="sx-nav" aria-label="Sections of this card">${c.sections.map(([k,h],i)=>`<button type="button" data-sx="${k}"><b>${i+1}</b> ${esc(h)}</button>`).join('')}</nav>`+c.sections.map(([k,h],i)=>{const V=(c.visuals||[]).filter(v=>v.sec===k),R=c.recs.filter(r=>r.sec===k);return `<section class="sx" id="sx-${k}"><h3 class="sx-h"><b>${i+1}</b>${esc(h)}</h3>${V.length?`<div class="f2-vis">${V.map(visHtml).join('')}</div>`:''}${R.length?knowHtml(R):''}</section>`}).join('')}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sx]');if(b){const t=document.getElementById('sx-'+b.dataset.sx);if(t)t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}});
function visHtml(v){const note=v.note?`<p class="fnote">${esc(v.note)}</p>`:'',src=v.src2?`<p class="vsrc">${[...new Set(v.src2.map(shortSrc))].join(' · ')}</p>`:'';let b='';
  if(v.type==='fig')return `<div class="vis"><h4>${esc(v.title)}</h4><div class="vimg qimg" data-src="${esc(v.src)}" data-alt="${esc(v.alt)}" role="img" aria-label="${esc(v.alt)}"></div><p class="fnote">${esc(v.caption)}. <span class="credit">${esc(v.credit)}</span></p>${src}</div>`;
  if(v.type==='svg')b=`<div class="sx-svg" role="img" aria-label="${esc(v.alt)}">${v.svg}</div>`;if(v.type==='traces')b=`<div class="sx-tr">${v.items.map(x=>`<figure><svg viewBox="0 0 160 66" aria-hidden="true">${v.plain?'':'<line x1="0" x2="160" y1="62" y2="62" class="ax"/><line x1="0" x2="160" y1="22" y2="22" class="gd"/>'}<path d="${esc(x.d)}" class="ok"/></svg><figcaption><b>${esc(x.h)}</b><span>${esc(x.t)}</span>${x.x?`<span class="do">${esc(x.x)}</span>`:''}</figcaption></figure>`).join('')}</div>`;if(v.type==='eq')b=eqHtml(v);if(v.type==='flow')b=flowHtml(v);
  if(v.type==='table')b=`<table class="vtab${v.cols.length>4?' w5':''}"><thead><tr>${v.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${v.rows.map(r=>`<tr>${r.map((x,i)=>i?`<td>${esc(x)}</td>`:`<th>${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table>`;
  if(v.type==='list')b=`<ol class="vlist${v.plain?' plain':''}">${v.items.map(x=>`<li><b>${esc(x.h)}</b>${x.t?`<span>${esc(x.t)}</span>`:''}${x.x?`<span class="vx2">${esc(x.x)}</span>`:''}</li>`).join('')}</ol>`;
  return `<div class="vis"><h4>${esc(v.title)}</h4>${b}${note}${src}</div>`}
const knowHtml=L=>`<ul class="f2-recs know">${L.map(r=>{const v=VB[r.verb];return `<li><span>${r.verb!=='note'?`<span class="vb ${v[1]}">${v[0]}</span> `:''}${r.lead?`<b>${esc(r.lead)}${/[?!.]$/.test(r.lead)?'':'.'}</b> `:''}${esc(r.text)}${r.strength?` <span class="tag">${esc(r.strength)}</span>`:''}<small>${[...new Set([r.src,...(r.also||[])].map(shortSrc))].join(' · ')}</small></span></li>`}).join('')}</ul>`;
function det(title,summary,body,open){return `<details class="f2-row"${open?' open':''}><summary><span class="rt">${esc(title)}</span>${summary}</summary><div class="rb">${body}</div></details>`}
const abbrHtml=c=>c.abbr&&c.abbr.length?`<div class="f2-abbr"><h4>Short forms on this card</h4><dl>${c.abbr.map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>`:'';
function libCard(c){if(c.kind==='drug')return libDrug(c);const T=topicOf(c.id);const qs=libQs(c),s=Q?libStat(qs):null;const i=T.cards.indexOf(c.id);
  const STR={weak:'weak recommendation','good practice':'good practice statement'};const S=T.system||{c:'#3B4A5C',tint:'#D8E0EA',name:'',icon:''};
  const cfs=(c.conflicts||[]).map(ctx.conflict).filter(Boolean);const narrow=width()<560;
  const cnt={};c.recs.forEach(r=>cnt[r.src]=(cnt[r.src]||0)+1);const main=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];
  const dots=T.cards.map((_,j)=>`<i class="${j===i?'on':j<i?'past':''}"></i>`).join('');
  const recs=`<ul class="f2-recs">${c.recs.map(r=>{const v=VB[r.verb]||VB.do;return `<li><span class="vb ${v[1]}">${v[0]}</span><span>${esc(r.text)}${r.strength?` <span class="tag">${esc(STR[r.strength]||r.strength)}</span>`:''}${r.src!==main?`<small>${esc(libSrc(r.src))}</small>`:''}</span></li>`}).join('')}</ul>`;
  const nT=c.forest?c.forest.groups.reduce((t,g)=>t+g.rows.length,0):0;const cnum=n=>`<span class="rs">${n}</span>`;
  const rows=[
   c.changed?det('What changed since '+(c.changed.y0||'2021'),`<span class="cpill${/unchanged/i.test(c.changed.pill||'')?' same':''}">${esc(c.changed.pill||'Changed')}</span>`,`<div class="chg2"><div class="panel pad"><span class="sublbl">${esc(chgLbl(c))} ${esc(c.changed.y0||'2021')}</span>${esc(c.changed.from)}</div><div class="arrow">→</div><div class="panel pad now"><span class="sublbl">${esc(chgLbl(c))} ${esc(c.changed.y1||'2025')}</span>${esc(c.changed.to)}</div></div>`):'',
   c.compare&&c.compare.length?det('Other sources',cnum(c.compare.length+' source'+(c.compare.length===1?'':'s')),`<ul class="recs cmp">${c.compare.map(r=>`<li>${esc(r.text)}<small>${esc(libSrc(r.src))}</small></li>`).join('')}</ul>`):'',
   c.numbers.length?det('All the numbers',cnum(c.numbers.length),`<div class="nums2">${c.numbers.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</div>`):'',
   c.timeline?det('How the evidence developed',cnum(c.timeline.length+' steps'),`${timelineHtml(c.timeline)}<p class="fnote">Tap a trial to see its numbers and limitations.</p>`):'',
   c.forest?det('The trials side by side',cnum(nT+' result'+(nT===1?'':'s')),forestHtml(c.forest)):'',
   c.pearls&&c.pearls.length?det('Exam pearls',cnum(c.pearls.length),`<ul class="pearls">${c.pearls.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`):'',
   cfs.length?det('Where sources disagree',cnum(cfs.length+' conflict'+(cfs.length===1?'':'s')),cfs.map(f=>`<div class="cnote"><b>Conflict ${f.n} — ${esc(f.topic)}.</b> ${esc(f.differ)}. ${Q?'The quiz follows':'This library follows'}: ${esc(f.follows)}. ${Q&&Q.QS().some(q=>q.conflict===f.n)?`<button class="btn sm quiet" data-cfq="${f.n}">Practise</button>`:''}</div>`).join('')):'',
   Q&&qs.length?det('Questions on this card',cnum(qs.length+(s.pct==null?'':' · '+s.pct+'%')),`<table class="stack"><thead><tr><th>Question</th><th>Type</th><th class="n">Your last</th></tr></thead><tbody>${qs.map(q=>`<tr><td><button class="qref" data-q="${esc(q.id)}">${esc(q.id)}</button> ${esc(q.topic)}</td><td>${q.basis==='textbook'?'Textbook':'Guideline'} · ${q.format==='A'?'A':'K′'}</td><td class="n">${Q.P(q.id)?Math.round(Q.P(q.id).last*100)+'%':'—'}</td></tr>`).join('')}</tbody></table>`):''].join('');
  paint(`${crumb(T,c.title)}
  <article class="f2${c.numberline?'':' nonl'}" style="--sys:${esc(S.c)};--tint:${esc(S.tint)}">
   <section class="f2-open"><div class="f2-top">${S.icon?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${esc(S.icon)}"/></svg>`:''}<b>${esc(T.title)}</b>${S.name?`<span class="f2-sys">· ${esc(S.name)}</span>`:''}<span class="f2-pos"><b>${i+1}</b> of ${T.cards.length}</span><span class="f2-dots" aria-hidden="true">${dots}</span></div>
    <p class="f2-q">${esc(c.q)}</p><h2 class="f2-h">${esc(c.headline||c.title)}</h2>${c.numberline?nlHtml(c.numberline,narrow):''}</section>
   ${c.key?keyHtml(c.key):'<div class="f2-keys none"></div>'}
   <div class="f2-body"><p class="f2-bottom"><span class="sublbl">${esc(c.title)}</span>${esc(c.bottom)}</p>
    ${c.flow?`<h3 class="f2-h3">Decision pathway</h3><div class="f2-panel">${flowHtml(c.flow)}</div>`:''}
    ${c.windows?`<h3 class="f2-h3">When each test counts</h3><div class="f2-panel">${windowsHtml(c.windows)}<p class="fnote">Bars show when the sign can be used; conclusions only at the assessment at ≥ 72 h.</p></div>`:''}
    ${!c.sections&&(c.visuals||[]).length?`<div class="f2-vis">${c.visuals.map(visHtml).join('')}</div>`:''}
    ${c.sections?sxHtml(c):c.layout==='know'?(c.split?[['What the guidelines say',c.recs.filter(r=>r.g)],['Other sources',c.recs.filter(r=>!r.g)]]:[['What to know',c.recs]]).filter(x=>x[1].length).map(([h,L])=>`<h3 class="f2-h3 know">${h}</h3>${knowHtml(L)}`).join(''):`<div class="f2-sh"><h3 class="f2-h3">What the guideline says</h3><span class="srcpill">${esc(libSrc(main))}</span></div>${recs}`}
    ${c.figure&&c.figure.length?`<h3 class="f2-h3 f2-figh">On the monitor</h3><div class="f2-panel f2-figs">${c.figure.map(f=>Fig.html(f,'card')).join('')}</div>`:''}
    ${c.trialbox?trialBoxHtml(c.trialbox):''}
    ${abbrHtml(c)}</div>
   <div class="f2-rows">${rows}</div>
   ${(c.see||[]).some(k=>LIBM[k])?`<p class="f2-see"><span class="sublbl">See also</span>${c.see.filter(k=>LIBM[k]).map(k=>`<button class="qref" data-lcard="${esc(k)}">${esc(LIBM[k].title)}</button>`).join('')}</p>`:''}
   <p class="f2-src">Sources: ${c.sources.map(k=>esc(libSrc(k))).join(' · ')}.</p>
   <footer class="f2-foot"><span>Checked ${esc(fmtDate(c.checked))}${Q?` · ${s.pct==null?'not practised yet':`your accuracy ${s.pct}% (${s.seen}/${s.n})`}`:''}</span>${Q?`<button class="tme" data-lprac="${esc(c.id)}" data-ids="${esc(qs.map(q=>q.id).join(','))}" ${qs.length?'':'disabled'}>Test me · ${qs.length} question${qs.length===1?'':'s'}</button>`:''}</footer>${flagHtml(c)}</article>
  ${rnav(c,T)}`,c,T);bind();linkWords(c.id)}

/* ---- library tabs and drug cards (card kinds agreed 11 Dec 2026). Drug card: type label, dose scale (number line),
   key numbers, 'Using it' dose table with a source per row, guideline recs, linked cards; mechanism, harms/monitoring,
   stopping, trial box, all the numbers and pearls fold away. */
const drugTopic=()=>LIB.topics.find(t=>t.kind==='drugs');
function tabsHtml(){const d=drugTopic();if(!d)return '<h3>Topics</h3>';const T=[['topics','Topics',LIB.topics.filter(t=>t.kind!=='drugs').length],['drugs','Drugs',d.cards.length]];
  return `<div class="ltabs" role="tablist">${T.map(([k,l,n])=>`<button role="tab" aria-selected="${LV.tab===k}" class="ltab${LV.tab===k?' on':''}" data-ltab="${k}">${l} <small>${n}</small></button>`).join('')}</div>`}
function drugTiles(T){return `<div class="tiles">${T.cards.map(id=>LIBM[id]).map(c=>{const S=c.sysobj||{};const s=Q?libStat(libQs(c)):null;return `<button class="tile" data-lcard="${esc(c.id)}" style="border-left-color:${esc(S.c||'')}"><b>${esc(c.title)}</b><span>${esc(c.cls||'')}</span><span class="th">${esc(c.headline||c.bottom)}</span>${Q&&s.n?`<span>${s.n} questions${s.pct==null?'':' · '+s.pct+'%'}</span>`:''}</button>`}).join('')}</div><p class="fnote">Adult doses, each with its source. A study summary, not a prescribing protocol.</p>`}
function libDrug(c){const T=topicOf(c.id);const qs=libQs(c),s=Q?libStat(qs):null;const i=T.cards.indexOf(c.id);
  const STR={weak:'weak recommendation','good practice':'good practice statement'};const S=c.sysobj||T.system||{c:'#3B4A5C',tint:'#D8E0EA',name:'',icon:''};const narrow=width()<560;
  const cnt={};c.recs.forEach(r=>cnt[r.src]=(cnt[r.src]||0)+1);const main=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];
  const recs=`<ul class="f2-recs">${c.recs.map(r=>{const v=VB[r.verb]||VB.do;return `<li><span class="vb ${v[1]}">${v[0]}</span><span>${esc(r.text)}${r.strength?` <span class="tag">${esc(STR[r.strength]||r.strength)}</span>`:''}${r.src!==main?`<small>${esc(libSrc(r.src))}</small>`:''}</span></li>`}).join('')}</ul>`;
  const doses=`<table class="dose"><thead><tr><th>Use</th><th>Adult dose</th><th>Source</th></tr></thead><tbody>${c.doses.map(d=>`<tr><td><b>${esc(d.use)}</b>${d.note?`<small>${esc(d.note)}</small>`:''}</td><td class="dv">${esc(d.dose)}</td><td class="ds">${esc(libSrc(d.src))}${libSrc(d.src).includes('p. '+d.p)?'':', p. '+esc(d.p)}</td></tr>`).join('')}</tbody></table>`;
  const li=L=>`<ul class="pearls">${L.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;const cnum=n=>`<span class="rs">${n}</span>`;
  const links=(c.see||[]).filter(k=>LIBM[k]);
  const rows=[
   c.mech&&c.mech.length?det('How it works',cnum(c.mech.length),li(c.mech)):'',
   det('Harms and monitoring',cnum((c.harms||[]).length+' harms'),`${li(c.harms||[])}${c.monitor&&c.monitor.length?`<p class="sublbl">Monitor</p>${li(c.monitor)}`:''}`),
   c.stop&&c.stop.length?det('Stopping and reversal',cnum(c.stop.length),li(c.stop)):'',
   c.trialbox&&ctx.TRM[c.trialbox.id]?det('The trial behind it',cnum(esc(c.trialbox.id)),trialBoxHtml(c.trialbox)):'',
   c.compare&&c.compare.length?det('Other sources',cnum(c.compare.length),`<ul class="recs cmp">${c.compare.map(r=>`<li>${esc(r.text)}<small>${esc(libSrc(r.src))}</small></li>`).join('')}</ul>`):'',
   c.numbers.length?det('All the numbers',cnum(c.numbers.length),`<div class="nums2">${c.numbers.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</div>`):'',
   c.pearls&&c.pearls.length?det('Exam pearls',cnum(c.pearls.length),li(c.pearls)):'',
   Q&&qs.length?det('Questions on this card',cnum(qs.length+(s.pct==null?'':' · '+s.pct+'%')),`<table class="stack"><thead><tr><th>Question</th><th>Type</th><th class="n">Your last</th></tr></thead><tbody>${qs.map(q=>`<tr><td><button class="qref" data-q="${esc(q.id)}">${esc(q.id)}</button> ${esc(q.topic)}</td><td>${q.basis==='textbook'?'Textbook':'Guideline'} · ${q.format==='A'?'A':'K′'}</td><td class="n">${Q.P(q.id)?Math.round(Q.P(q.id).last*100)+'%':'—'}</td></tr>`).join('')}</tbody></table>`):''].join('');
  paint(`${crumb(T,c.title)}
  <article class="f2 drug${c.numberline?'':' nonl'}" style="--sys:${esc(S.c)};--tint:${esc(S.tint)}">
   <section class="f2-open"><div class="f2-top"><span class="f2-kind">DRUG</span>${S.icon?`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${esc(S.icon)}"/></svg>`:''}<b>${esc(c.title)}</b>${S.name?`<span class="f2-sys">· ${esc(S.name)}</span>`:''}<span class="f2-pos"><b>${i+1}</b> of ${T.cards.length}</span></div>
    <p class="f2-q">${esc(c.cls||'')}</p><h2 class="f2-h">${esc(c.headline||c.title)}</h2>${c.numberline?nlHtml(c.numberline,narrow):''}</section>
   ${c.key?keyHtml(c.key):'<div class="f2-keys none"></div>'}
   <div class="f2-body"><p class="f2-bottom"><span class="sublbl">${esc(c.q)}</span>${esc(c.bottom)}</p>
    <h3 class="f2-h3">Using it</h3>${doses}
    <div class="f2-sh"><h3 class="f2-h3">${c.recs.some(r=>r.verb!=='note')?'What the guidelines say':'What to know'}</h3><span class="srcpill">${esc(libSrc(main))}</span></div>${recs}
    ${links.length?`<p class="f2-see"><span class="sublbl">Linked cards</span>${links.map(k=>`<button class="qref chip" data-lcard="${esc(k)}">${LIBM[k].kind==='drug'?'💊 ':'📖 '}${esc(LIBM[k].title)}</button>`).join('')}</p>`:''}${abbrHtml(c)}</div>
   <div class="f2-rows">${rows}</div>
   <p class="f2-src">Sources: ${c.sources.map(k=>esc(libSrc(k))).join(' · ')}.</p>
   <p class="f2-src notproto">Study summary of adult doses, not a prescribing protocol: check your local formulary.</p>
   <footer class="f2-foot"><span>Checked ${esc(fmtDate(c.checked))}${Q?` · ${s.pct==null?(qs.length?'not practised yet':'no questions yet'):`your accuracy ${s.pct}% (${s.seen}/${s.n})`}`:''}</span>${Q?`<button class="tme" data-lprac="${esc(c.id)}" data-ids="${esc(qs.map(q=>q.id).join(','))}" ${qs.length?'':'disabled'}>Test me · ${qs.length} question${qs.length===1?'':'s'}</button>`:''}</footer>${flagHtml(c)}</article>
  ${rnav(c,T)}`,c,T);bind();linkWords(c.id)}

/* ==== Getting around the library (27 Dec 2026, order 17). Plan: project staging/library-navigation-plan.md.
   Every card, subchapter and chapter has its own address in both apps: #<card id>, #<topic id>, #ch-<chapter>; home is ctx.home.
   Each history entry is numbered (history.state.ln), so Back/Forward know their limits and each entry keeps its reading place
   (scroll + opened rows). This listener is registered before the app's own hashchange listener, so stamp() runs first. */
const CHN={C1:'Resuscitation and cardiac arrest',C2:'Shock, haemodynamic monitoring and vasoactive drugs',C3:'Sepsis, infection and antimicrobials',C4:'Respiratory failure, ventilation and ARDS',C5:'Fluids, electrolytes and acid–base',C6:'AKI and renal replacement therapy',C7:'Sedation, analgesia, delirium and recovery',C8:'Haematology, coagulation and transfusion',C9:'Nutrition, endocrine and metabolic',C10:'ICU pharmacology',C11:'Ethics, end of life, donation and brain death',C12:'Safety, organisation, transport and research',S1:'Neurocritical care',S2:'Cardiac ICU and cardiovascular emergencies',S3:'Trauma and burns',S4:'GI, liver and abdomen',S5:'Toxicology and environmental',S6:'Obstetric critical care',S7:'Paediatric critical care',S8:'Immunocompromised, oncology and transplant',S9:'Perioperative and surgical ICU',S10:'Procedures and bedside ultrasound',T:'Single topics: conditions, tests and procedures'};
const HOME=ctx.home,addr=()=>{try{return decodeURIComponent(location.hash.slice(1))}catch(e){return ''}};
const topics=()=>LIB.topics.filter(t=>t.kind!=='drugs');
const has=h=>!!(LIBM[h]||LIB.topics.some(t=>t.id===h)||(h.startsWith('ch-')&&topics().some(t=>t.ch===h.slice(3))));
const HX={n:0,max:0,m:{}};let want=0;const mem=()=>HX.m[HX.n]||(HX.m[HX.n]={y:0,open:[]});
function stamp(){const st=history.state;if(st&&typeof st.ln==='number'){HX.n=st.ln;HX.max=Math.max(HX.max,HX.n)}
  else{if(HX.m[HX.n])HX.n++;HX.max=HX.n;for(const k in HX.m)if(+k>=HX.n)delete HX.m[k];try{history.replaceState({ln:HX.n},'')}catch(e){}}
  const M=mem();M.h=addr();want=M.y||0}
try{history.scrollRestoration='manual'}catch(e){}
stamp();window.addEventListener('hashchange',()=>{clearTimeout(stepT);hidePrev();closePanel();stamp()});
window.addEventListener('scroll',()=>{mem().y=window.scrollY},{passive:true});
document.addEventListener('toggle',e=>{const d=e.target;if(d.classList&&d.classList.contains('f2-row')&&d.isConnected)mem().open=[...app().querySelectorAll('.f2-row')].map((x,i)=>x.open?i:-1).filter(i=>i>=0)},true);
const place=()=>window.scrollTo(0,want);
let stepT=0;function step(d){const to=HX.n+d,from=HX.n,h=(HX.m[to]||{}).h;if(to<0||to>HX.max)return;history.go(d);
  clearTimeout(stepT);stepT=setTimeout(()=>{if(HX.n===from&&h!=null)location.hash=h},700)}
/* text size and recently viewed: this browser only. Favourites: ctx.favs = {all(), set(id,on)} (saved with the account when signed in). */
const sget=(k,d)=>{try{return JSON.parse(localStorage.getItem('evlib-'+k))||d}catch(e){return d}},sset=(k,v)=>{try{localStorage.setItem('evlib-'+k,JSON.stringify(v))}catch(e){}};
const ZS=[.9,1,1.15,1.3];let Z=sget('text',1);if(!ZS.includes(Z))Z=1;let RECENT=sget('recent',[]);if(!Array.isArray(RECENT))RECENT=[];
const FV=ctx.favs||{all:()=>({}),set:async()=>{}};
const width=()=>app().clientWidth/Z;
const IC={back:'M15 5l-7 7 7 7',fwd:'M9 5l7 7-7 7',home:'M4 11l8-7 8 7M6 10v9h12v-9',find:'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l5 5',star:'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',text:'M3 19L9 5l6 14M5 14.5h8M16 19l3-7 3 7M17 17h4'};
const ib=(k,label,x)=>`<button type="button" class="lb" data-lb="${k}" aria-label="${label}" title="${label}" ${x||''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg></button>`;
function barHtml(c){const h=!LV.card&&!LV.topic&&!LV.ch;return `<div class="lbar" role="toolbar" aria-label="Move around the library">${ib('back','Back',HX.n>0?'':'disabled')}${ib('fwd','Forward',HX.n<HX.max?'':'disabled')}${ib('home','Library home',h?'disabled':'')}<span class="lbs"></span>${ib('find','Search the cards','aria-expanded="false"')}${c?ib('star',FV.all()[c.id]?'Remove from favourites':'Add to favourites',`aria-pressed="${!!FV.all()[c.id]}"`):''}${ib('text','Text size','aria-expanded="false"')}<div class="lpan" hidden></div></div>`}
function closePanel(){const p=document.querySelector('.lpan');if(p&&!p.hidden){p.hidden=true;p.innerHTML='';document.querySelectorAll('.lb[aria-expanded]').forEach(b=>b.setAttribute('aria-expanded','false'))}}
const words=q=>q.trim().toLowerCase().split(/\s+/).filter(Boolean);
function findCards(q){const w=words(q);if(!w.length)return [];const inT=c=>w.every(x=>c.title.toLowerCase().includes(x))?0:1;return LIB.cards.filter(c=>w.every(x=>cardText(c).includes(x))).sort((a,b)=>inT(a)-inT(b))}
function panel(k){const p=document.querySelector('.lpan'),b=document.querySelector(`.lb[data-lb="${k}"]`);if(!p)return;const was=b.getAttribute('aria-expanded')==='true';closePanel();if(was)return;b.setAttribute('aria-expanded','true');p.hidden=false;p.dataset.k=k;
  if(k==='text'){const draw=()=>{p.innerHTML=`<p class="lpt">Text size</p><div class="seg" role="group" aria-label="Text size">${ZS.map((z,i)=>`<button type="button" data-z="${z}" aria-pressed="${z===Z}">${['Small','Normal','Large','Largest'][i]}</button>`).join('')}</div>`;
    p.querySelectorAll('[data-z]').forEach(x=>x.onclick=()=>{Z=+x.dataset.z;sset('text',Z);app().querySelectorAll('.lmain').forEach(e=>e.style.zoom=Z);draw();p.querySelector('[aria-pressed=true]').focus()})};draw();return}
  p.innerHTML='<input class="search" type="search" id="lfind" aria-label="Search the cards" placeholder="Search the cards, e.g. MAP, propofol"><div class="lres" aria-live="polite"></div>';
  const i=p.querySelector('#lfind'),r=p.querySelector('.lres');i.oninput=()=>{const H=findCards(i.value);r.innerHTML=!words(i.value).length?'':H.length?`<p class="count">${H.length} card${H.length===1?'':'s'}${H.length>12?', first 12 shown':''}</p>${H.slice(0,12).map(c=>`<button type="button" class="lhit" data-lcard="${esc(c.id)}"><b>${esc(c.title)}</b><span>${esc((topicOf(c.id)||{}).title||'')}</span></button>`).join('')}`:'<p class="count">No card matches. Try fewer or shorter words.</p>'};
  i.onkeydown=e=>{if(e.key==='Enter'){const f=r.querySelector('.lhit');if(f)f.click()}};i.focus()}
document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;const b=t.closest('.lb');
  if(b){const k=b.dataset.lb;if(k==='back')step(-1);else if(k==='fwd')step(1);else if(k==='home')open();
    else if(k==='find'){const s=app().querySelector('#lsearch');if(s){s.scrollIntoView({block:'center'});s.focus()}else panel(k)}else if(k==='text')panel(k);
    else if(k==='star'&&LV.card){const id=LV.card,on=!FV.all()[id];const set=v=>{b.setAttribute('aria-pressed',v);b.title=v?'Remove from favourites':'Add to favourites';b.setAttribute('aria-label',b.title)};set(on);Promise.resolve(FV.set(id,on)).catch(()=>{set(!on);b.title='Not saved: try again'})}
    return}
  const g=t.closest('[data-lgo]');if(g){e.preventDefault();ctx.go(g.dataset.lgo||null);return}
  if(!t.closest('.lpan'))closePanel()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePanel();hidePrev()}});
/* page frame: bar, then the page; a card also gets the list of its subchapter's cards (beside it on a wide screen, folded above it otherwise) */
const WIDE=matchMedia('(min-width:1180px)');WIDE.addEventListener('change',()=>{const d=document.querySelector('.lside');if(d)d.open=WIDE.matches});
function paint(html,c,T){hidePrev();app().innerHTML=`${barHtml(c)}<div class="lframe${c?' side':''}">${c?`<details class="lside"${WIDE.matches?' open':''}><summary>Cards in this subchapter (${T.cards.indexOf(c.id)+1} of ${T.cards.length})</summary><b class="lsh">${esc(T.title)}</b><ol>${T.cards.map(id=>LIBM[id]).filter(Boolean).map(x=>`<li><button type="button" data-lcard="${esc(x.id)}"${x.id===c.id?' aria-current="page"':''}>${esc(x.title)}</button></li>`).join('')}</ol></details>`:''}<div class="lmain" style="zoom:${Z}">${html}</div></div>`;
  const o=mem().open||[];if(c&&mem().h===c.id)app().querySelectorAll('.f2-row').forEach((d,i)=>{if(o.includes(i))d.open=true})}
/* path: Library › chapter › subchapter › card. The last link before the current page keeps the id lback. */
function crumb(T,last){const L=[[HOME,Q?'Library':'All topics']];if(T&&T.kind!=='drugs'&&T.ch)L.push(['ch-'+T.ch,`${T.ch} ${CHN[T.ch]||''}`]);if(T&&last!==T.title)L.push([T.id,T.title]);
  return `<div class="crumb" role="navigation" aria-label="You are here">${L.map(([h,l],i)=>`<button class="linkb" data-lgo="${esc(h===HOME?'':h)}"${i===L.length-1?' id="lback"':''}>${esc(l)}</button> › `).join('')}<span aria-current="page">${esc(last)}</span></div>`}
/* previous / next card, running on into the neighbouring subchapter */
function rnav(c,T){const i=T.cards.indexOf(c.id),S=T.kind==='drugs'?[T]:topics(),k=S.indexOf(T);const P=S[k-1],N=S[k+1];
  const b=(id,t,d)=>id&&LIBM[id]?`<button class="btn quiet${d>0?' end':''}" data-lcard="${esc(id)}">${t?`<small>${d>0?'Next':'Previous'} subchapter: ${esc(t.title)}</small>`:''}${d<0?'‹ ':''}${esc(LIBM[id].title)}${d>0?' ›':''}</button>`:'';
  return `<div class="rnav">${i>0?b(T.cards[i-1],null,-1):P?b(P.cards[P.cards.length-1],P,-1):''}${i<T.cards.length-1?b(T.cards[i+1],null,1):N?b(N.cards[0],N,1):''}</div>`}
function shelfHtml(){const row=(t,ids)=>ids.length?`<div class="lshelf"><b>${t}</b><div class="chips">${ids.map(id=>`<button class="chip" data-lcard="${esc(id)}">${esc(LIBM[id].title)}</button>`).join('')}</div></div>`:'';const F=FV.all();
  return row('Favourites',Object.keys(F).filter(id=>LIBM[id]).sort((a,b)=>F[b]-F[a]))+row('Recently viewed',RECENT.filter(id=>LIBM[id]).slice(0,6))}

/* ---- word links: the first mention of a term links to the card about it, with a preview. Added when the text is drawn, so the card texts
   never change. The list is LIB.links, made by the build from navlinks/terms.py: {caps:[short forms that count only in capitals],
   terms:[{p: pattern, c:[card, second card..], pre: words just before it that rule it out, skip:[cards where the word means something else]}]}.
   Every change of cards is followed by a review of that list (order 42; the build stops until it is done). */
let LK=null,LKof=null;
function links(){if(LKof===LIB)return LK;LKof=LIB;const D=LIB.links;LK=null;if(!D||!D.terms.length)return LK;
  LK={caps:new Set(D.caps),t:D.terms.map(t=>({c:t.c.filter(k=>LIBM[k]),pre:t.pre?new RegExp(t.pre,'i'):null,skip:t.skip||[]})),rx:new RegExp('(?:'+D.terms.map(t=>'('+t.p+')').join('|')+')(?![\\p{L}\\d])','giu')};return LK}
function linkText(roots,id,no,qid){const K=links();if(!K)return;const done=new Set();
  for(const root of roots){const W=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest(no)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  const N=[];while(W.nextNode())N.push(W.currentNode);
  for(const n of N){const s=n.data;let at=0,fr=null;K.rx.lastIndex=0;let m;while((m=K.rx.exec(s))){const T=K.t[m.slice(1).findIndex(x=>x!=null)],pre=s.slice(0,m.index),U=m[0].toUpperCase();
      if(!T.c.length||(K.caps.has(U)&&m[0]!==U)||/[\p{L}\d]$/u.test(pre)||/[\p{L}][-–]$/u.test(pre)||(T.pre&&T.pre.test(pre))||T.skip.includes(id)||T.skip.includes(qid)||T.c.includes(id)||done.has(T.c[0]))continue;done.add(T.c[0]);fr=fr||document.createDocumentFragment();
      fr.append(s.slice(at,m.index));const a=document.createElement('a');a.className='lw';a.href='#'+T.c[0];a.dataset.lw=T.c[0];if(T.c.length>1)a.dataset.lws=T.c.join(',');a.textContent=m[0];fr.append(a);at=m.index+m[0].length}
    if(fr){fr.append(s.slice(at));n.replaceWith(fr)}}}}
function linkWords(id){const root=app().querySelector('article.f2');if(root)linkText([root],id,'.f2-open,.f2-keys,.f2-abbr,.cnote,.ds,.vsrc,.credit,.vis h4,.f2-src,.f2-foot,.f2-see,.cflag,summary,button,a,svg,small,h3,.tag,.vb,.srcpill,.sublbl,[data-lcard],[data-trial]')}
/* quiz: the explanation of an answered question (never the question itself). Questions on children get no links: the cards are about adults. */
function linkQuiz(){for(const w of document.querySelectorAll('.why[data-lq]:not([data-lk])')){w.dataset.lk='1';if(w.dataset.ch==='S7')continue;const t=w.nextElementSibling;linkText([w,...(t&&t.classList.contains('take')?[t]:[])],w.dataset.lq||'','b,em,a,button,svg',w.dataset.id)}}
if(Q)new MutationObserver(linkQuiz).observe(document.documentElement,{childList:true,subtree:true});
let PV=null,pvT=0,ptr='mouse';
function hidePrev(){clearTimeout(pvT);if(PV){PV.remove();PV=null}}
function showPrev(a){const c=LIBM[a.dataset.lw];if(!c||PV&&PV.for===a)return;hidePrev();const k=c.key&&c.key.main,more=(a.dataset.lws||'').split(',').map(x=>LIBM[x]).filter(Boolean);const d=document.createElement('div');d.className='lprev';d.setAttribute('role','group');d.setAttribute('aria-label','Preview: '+c.title);
  d.innerHTML=more.length>1?`<b class="lpk">${more.length} cards on “${esc(a.textContent)}”</b>${more.map(x=>`<button type="button" class="lpm" data-lcard="${esc(x.id)}"><b>${esc(x.title)}</b><span>${esc(x.headline||'')}</span></button>`).join('')}`:`<b class="lpk">${esc(c.title)}</b><p class="lph">${esc(c.headline||c.title)}</p>${k?`<p class="lpn"><span>${esc(k.l)}</span> <b>${kvu(k)}</b></p>`:''}<p>${esc(c.bottom)}</p><button type="button" class="btn sm" data-lcard="${esc(c.id)}">Open the card</button>`;
  document.body.appendChild(d);PV=d;d.for=a;const r=a.getClientRects()[0]||a.getBoundingClientRect(),w=d.offsetWidth,h=d.offsetHeight,H=innerHeight,top=(document.querySelector('header')||{}).offsetHeight||0;
  d.style.left=Math.max(8,Math.min(r.left,document.documentElement.clientWidth-w-8))+'px';const below=r.bottom+6,above=r.top-h-6;d.style.top=(below+h<H-60||above<top?Math.min(below,Math.max(top,H-h-60)):above)+'px';
  d.onpointerleave=e=>{if(e.pointerType==='mouse')pvT=setTimeout(hidePrev,250)};d.onpointerenter=()=>clearTimeout(pvT)}
document.addEventListener('pointerdown',e=>{ptr=e.pointerType||'mouse';if(PV&&!PV.contains(e.target)&&!(e.target.closest&&e.target.closest('.lw')))hidePrev()},true);
document.addEventListener('pointerover',e=>{const a=e.pointerType==='mouse'&&e.target.closest&&e.target.closest('.lw');if(a){clearTimeout(pvT);pvT=setTimeout(()=>showPrev(a),250)}});
document.addEventListener('pointerout',e=>{if(e.pointerType==='mouse'&&e.target.closest&&e.target.closest('.lw')){clearTimeout(pvT);pvT=setTimeout(hidePrev,250)}});
document.addEventListener('focusin',e=>{const a=e.target.closest&&e.target.closest('.lw');if(a&&a.matches(':focus-visible'))showPrev(a)});
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('.lw');if(!a)return;e.preventDefault();if(a.dataset.lws){showPrev(a);if(!e.detail&&PV)PV.querySelector('button').focus();return}
  if(e.detail&&ptr!=='mouse'&&!(PV&&PV.for===a)){showPrev(a);return}hidePrev();openCard(a.dataset.lw)});
/* show the page an address names; ch-<chapter> is the home page with that chapter opened */
function viewAt(h){const c=LIBM[h],t=LIB.topics.find(x=>x.id===h),ch=!c&&!t&&h.startsWith('ch-')?h.slice(3):null;if(c&&RECENT[0]!==h){RECENT=[h,...RECENT.filter(x=>x!==h)].slice(0,20);sset('recent',RECENT)}
  if(ch){OPEN.add('ch:'+ch);LV.q='';LV.tab='topics'}LV.ch=ch;view({topic:c?(topicOf(h)||{}).id:t?h:null,card:c?h:null});
  if(ch&&!want){const d=[...app().querySelectorAll('details[data-k]')].find(x=>x.dataset.k==='ch:'+ch);if(d)want=Math.max(0,d.getBoundingClientRect().top+scrollY-((document.querySelector('header')||{}).offsetHeight||0)-64)}place()}

return {refresh:()=>view(),setLib,view,viewAt,has,place,top:()=>{want=0},cardLink,cardOf:cardFor,open,get LIB(){return LIB},get LIBM(){return LIBM}};
};
