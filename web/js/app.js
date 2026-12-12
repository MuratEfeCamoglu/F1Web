'use strict';
/* =========================================================
   Yardımcılar
   ========================================================= */
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => RM.matches;

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const sum = a => a.reduce((x,y)=>x+y,0);
const avg = a => a.length ? sum(a)/a.length : NaN;
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function h(tag,attrs,...kids){
  const e=document.createElement(tag);
  if(attrs)for(const[k,v]of Object.entries(attrs)){
    if(v==null||v===false)continue;
    if(k==='class')e.className=v;
    else if(k.startsWith('on')&&typeof v==='function')e.addEventListener(k.slice(2),v);
    else e.setAttribute(k,v===true?'':String(v));
  }
  for(const kd of kids.flat(Infinity)){if(kd==null||kd===false)continue;e.append(kd.nodeType?kd:document.createTextNode(String(kd)))}
  return e;
}
function S(tag,attrs,...kids){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  if(attrs)for(const[k,v]of Object.entries(attrs)){if(v!=null&&v!==false)e.setAttribute(k,String(v))}
  for(const kd of kids.flat(Infinity)){if(kd==null)continue;e.append(kd.nodeType?kd:document.createTextNode(String(kd)))}
  return e;
}
const svgFrom = str => {const d=document.createElement('div');d.innerHTML=str.trim();return d.firstElementChild};
/* ikonlar: tek tip 24px çizgi seti, currentColor; metin glif yerine */
const ICONS={prev:'<path d="M15 5l-7 7 7 7"/>',next:'<path d="M9 5l7 7-7 7"/>',pause:'<path d="M9 5v14M15 5v14"/>',play:'<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  close:'<path d="M6 6l12 12M18 6L6 18"/>',left:'<path d="M19 12H5M11 6l-6 6 6 6"/>',right:'<path d="M5 12h14M13 6l6 6-6 6"/>',check:'<path d="M5 12.5l4.5 4.5L19 7"/>'};
const icon=(n,cls='')=>svgFrom(`<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`);
/* yabancı yazılan GP adları: Türkçe büyük harf kuralı (i→İ) uygulanmasın. Türkçe adlar (İtalya, Singapur…) tr kalır */
const GP_EN=new Set(['Abu Dhabi']);
const gpL=gp=>GP_EN.has(gp)?{lang:'en'}:null;
/* uzun soyad (VERSTAPPEN, HÜLKENBERG) sütuna sığsın: taşarsa yazı boyutunu orantılı küçült */
function fitText(el){
  if(!el)return;
  const run=()=>{if(!el.isConnected||!el.offsetParent)return;el.style.fontSize='';const r=el.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(el);
    const s=rg.getBoundingClientRect().width,w=Math.min(r.width,document.documentElement.clientWidth-r.left-16);
    if(s>w+1)el.style.fontSize=(parseFloat(getComputedStyle(el).fontSize)*w/s*.97)+'px'};
  run();document.fonts&&document.fonts.ready.then(run);
  if(!el._fit){let lw=0;el._fit=1;new ResizeObserver(([e])=>{const w=Math.round(e.contentRect.width);if(w!==lw){lw=w;run()}}).observe(el.parentElement)}
}
/* yatay şerit: kenar soluklaştırma + ok düğmeleri (fare) + dikey tekerlekle yatay kaydırma */
function railNav(rail){
  const btn=(d,l)=>h('button',{type:'button',class:'rail-btn rail-'+(d<0?'l':'r'),'aria-label':l,tabindex:'-1',onclick:()=>rail.scrollBy({left:d*rail.clientWidth*.8,behavior:reduced()?'auto':'smooth'})},icon(d<0?'prev':'next'));
  const wrap=h('div',{class:'rail-wrap'},rail,btn(-1,'Sola kaydır'),btn(1,'Sağa kaydır'));
  const upd=()=>{const m=rail.scrollWidth-rail.clientWidth;wrap.classList.toggle('can-l',rail.scrollLeft>2);wrap.classList.toggle('can-r',rail.scrollLeft<m-2)};
  rail.addEventListener('scroll',upd,{passive:true});new ResizeObserver(upd).observe(rail);new MutationObserver(upd).observe(rail,{childList:true});
  rail.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;const m=rail.scrollWidth-rail.clientWidth;
    if(m<=0||(e.deltaY<0&&rail.scrollLeft<=0)||(e.deltaY>0&&rail.scrollLeft>=m-1))return;e.preventDefault();rail.scrollLeft+=e.deltaY},{passive:false});
  return wrap;
}

const fmtLap = s => {if(s==null||!isFinite(s))return '—';const m=Math.floor(s/60);return m+':'+(s-m*60).toFixed(3).padStart(6,'0')};
const fmtLapShort = s => fmtLap(s).slice(0,-2);
const fmtSigned = (d,dec=3,u='s') => !isFinite(d)?'—':(d>0.0005?'+':d<-0.0005?'−':'±')+Math.abs(d).toFixed(dec)+u;
const fmtNum = (n,dec=0) => n!=null&&isFinite(n)?n.toLocaleString('tr-TR',{minimumFractionDigits:dec,maximumFractionDigits:dec}):'—';
const fmtDate = d => d.toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric'});
function deltaClass(d,lowerBetter=true){if(Math.abs(d)<0.0005)return 'delta delta-flat';return 'delta '+((d<0)===lowerBetter?'delta-good':'delta-bad')}

function luminance(hex){const n=parseInt(hex.slice(1),16);const c=[n>>16&255,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]}
function mix(hexA,hexB,t){const a=parseInt(hexA.slice(1),16),b=parseInt(hexB.slice(1),16);const ch=s=>Math.round(((a>>s)&255)*t+((b>>s)&255)*(1-t));return '#'+[16,8,0].map(s=>ch(s).toString(16).padStart(2,'0')).join('')}
const inkFor = bg => {const L=luminance(bg);return (L+.05)/(.0034+.05) >= (1.05)/(L+.05) ? '#0a0b0d' : '#eceef1'};

/* =========================================================
   VERİ KATMANI (web/data/*.json → görünümlerin beklediği şekiller)
   ========================================================= */
let SAMPLE=false,INDEX=null;
let TEAMS=[],DRIVERS=[],TRACKS=[];
let YEARS=[];
const CNAME={S:'Yumuşak',M:'Orta',H:'Sert',I:'Ara',W:'Islak',U:'Bilinmiyor'};
const DASH='—';

const FALLBACK_TEAM={id:'?',short:'?',name:DASH,color:'#8a919c',car:DASH,principal:DASH,tech:DASH};
const teamById = id => TEAMS.find(t=>t.id===id)||{...FALLBACK_TEAM,id,name:id||DASH};
const drvByCode = c => DRIVERS.find(d=>d.code===c)||{code:c,name:c,num:'',cc:'',team:''};
const trackById = id => TRACKS.find(t=>t.id===id);
const teamDrivers = id => DRIVERS.filter(d=>d.team===id);
const kmTxt = t => t.km!=null?fmtNum(t.km,3)+' km':DASH;
const shortOf = s => (s||'').replace(/[^\p{L} ]/gu,'').trim().split(/\s+/)[0].slice(0,3).toLocaleUpperCase('tr');

async function fetchJSON(url){
  const r=await fetch(url,{cache:'no-cache'});
  if(!r.ok){const e=new Error(url+' → HTTP '+r.status);e.status=r.status;throw e}
  return r.json();
}

const SEASON={},PRED={};
function normalizeSeason(raw){
  const tracks=Object.fromEntries((raw.tracks||[]).map(t=>[t.id,{...t,code:shortOf(t.gp)}]));
  const teams=(raw.teams||[]).map(t=>({...t,color:t.color&&luminance(t.color)>.45?mix(t.color,'#23251d',.62):t.color,short:shortOf(t.name),car:t.car??DASH,principal:t.principal??DASH,tech:t.tech??DASH}));
  const races=(raw.races||[]).slice().sort((a,b)=>a.round-b.round).map(r=>{
    const cancelled=!!r.cancelled,results=r.results||[],pending=!cancelled&&!results.length;
    return{...r,cancelled,pending,off:cancelled||pending,results,track:tracks[r.track_id]||{id:r.track_id,gp:r.track_id,circuit:r.track_id,cc:'',laps:0,km:null,code:shortOf(r.track_id)},date:new Date(r.date+'T12:00:00')};
  });
  return{year:raw.year,f1logo:raw.f1logo||null,teams,drivers:raw.drivers||[],races,periods:(raw.periods||[]).filter(p=>p.length)};
}
function getSeason(y){return SEASON[y]}
function applySeason(y){
  const s=SEASON[y];TEAMS=s.teams;DRIVERS=s.drivers;setF1Logo(s.f1logo);
  TRACKS=[];s.races.forEach(r=>{if(!TRACKS.includes(r.track))TRACKS.push(r.track)});
  FX.ticker();
}
async function loadYear(y){
  if(SEASON[y])return;
  const [raw,pred]=await Promise.all([fetchJSON(`data/${y}/season.json`),fetchJSON(`data/${y}/predictions.json`).catch(()=>null)]);
  SEASON[y]=normalizeSeason(raw);PRED[y]=pred;
}
const noData = rc => !rc||rc.off;
/* yatay şeritte öğeyi ortala; sayfayı dikey kaydırmaz */
function centerX(el){const r=el.parentElement;if(r)r.scrollLeft=el.offsetLeft-(r.clientWidth-el.offsetWidth)/2}
let HISTORY;
function loadHistory(){return HISTORY||(HISTORY=fetchJSON('data/history.json').catch(()=>null))}
function setF1Logo(src){
  const slot=document.getElementById('f1-mark');if(!slot)return;
  slot.textContent='';if(src)slot.append(imgOr(src,{class:'f1-mark-img',alt:'Formula 1'},()=>document.createTextNode('')));
}
function lastRound(y){const rs=getSeason(y).races;for(let i=rs.length-1;i>=0;i--)if(!rs[i].off)return i+1;return 1}
function completedCount(y,upto=Infinity){return getSeason(y).races.slice(0,upto).filter(r=>!r.off).length}

const ST_CACHE={};
function standings(y,kind,upto=Infinity){
  const key=y+kind+upto;if(ST_CACHE[key])return ST_CACHE[key];
  const s=getSeason(y);
  const ids=kind==='driver'?s.drivers.map(d=>d.code):s.teams.map(t=>t.id);
  const calc=u=>{
    const o={};ids.forEach(i=>o[i]={id:i,pts:0,wins:0,pods:0,best:99});
    s.races.slice(0,u).forEach(rc=>rc.results.forEach(x=>{const e=o[kind==='driver'?x.code:x.team];if(!e)return;e.pts+=x.points+(x.spts||0);if(x.pos===1)e.wins++;if(x.pos&&x.pos<=3)e.pods++;if(x.pos)e.best=Math.min(e.best,x.pos)}));
    return Object.values(o).sort((a,b)=>b.pts-a.pts||b.wins-a.wins||a.best-b.best||(a.id<b.id?-1:1)).map((e,k)=>({...e,pos:k+1}));
  };
  const cur=calc(upto);
  let li=Math.min(upto,s.races.length)-1;while(li>=0&&s.races[li].off)li--;
  const prev=li>0?calc(li):null;
  cur.forEach(o=>{o.prevPos=prev?prev.find(p=>p.id===o.id).pos:o.pos});
  return ST_CACHE[key]=cur;
}
function cumulative(y,kind,id){
  let acc=0;return getSeason(y).races.map(rc=>{if(rc.pending)return null;rc.results.forEach(x=>{if((kind==='driver'?x.code:x.team)===id)acc+=x.points+(x.spts||0)});return acc});
}
function driverStats(y,code){
  let starts=0,wins=0,pods=0,pts=0,dnfs=0;const fins=[],grids=[];
  getSeason(y).races.forEach(rc=>{if(rc.off)return;const x=rc.results.find(r=>r.code===code);if(!x)return;starts++;pts+=x.points+(x.spts||0);if(x.grid!=null)grids.push(x.grid);if(x.dnf)dnfs++;else if(x.pos){fins.push(x.pos);if(x.pos===1)wins++;if(x.pos<=3)pods++}});
  return{starts,wins,pods,pts,dnfs,avgFin:avg(fins),avgGrid:avg(grids)};
}

/* ---- yarış detayı: race_{round}.json (tembel yükleme, önbellek) ---- */
const DETAIL={};           // 'y-round' → {state:'loading'|'ready'|'error'|'missing', raw, merged, promise}
function loadDetail(y,round,force){
  const key=y+'-'+round,c=DETAIL[key];
  if(c&&!force&&c.state!=='error')return c.promise||Promise.resolve();
  const e=DETAIL[key]={state:'loading'};
  e.promise=fetchJSON(`data/${y}/race_${round}.json`).then(raw=>{e.raw=raw;e.state='ready'},err=>{e.state=err.status===404?'missing':'error'}).then(()=>{e.promise=null});
  return e.promise;
}
function detailState(y,round){
  const rc=getSeason(y).races[round-1];
  if(noData(rc))return 'none';
  const c=DETAIL[y+'-'+round];
  if(!c){loadDetail(y,round);return 'loading'}
  return c.state;
}
function getDetail(y,round){
  const c=DETAIL[y+'-'+round];
  if(!c||c.state!=='ready')return null;
  if(c.merged)return c.merged;
  const rc=getSeason(y).races[round-1],t=rc.track,raw=c.raw;
  const byCode=new Map((raw.rows||[]).map(r=>[r.code,r]));
  const rows=rc.results.map(x=>{
    const d=byCode.get(x.code)||{};
    const pitStops=(d.pitStops||[]).filter(p=>p.still!=null||p.lane!=null).map(p=>({lap:p.lap,lane:p.lane,fb:p.still==null,still:p.still??p.lane}));
    return{...x,laps:d.laps||[],stints:(d.stints||[]).map(s=>({...s,c:s.c||'U'})),best:d.best??NaN,sectors:d.sectors||[NaN,NaN,NaN],bestSec:(d.bestSec||[]).map(v=>v??NaN),traps:(d.traps||[]).map(v=>v??NaN),speed:d.speed??NaN,pitStops,total:d.total??null,
      gapTxt:d.gapTxt??(x.dnf?'DNF'+(x.dnfLap?' · T'+x.dnfLap:''):DASH)};
  });
  const lapsRef=Array.from({length:Math.max(t.laps||0,...rows.map(r=>r.laps.length))},()=>null);
  const fin=rows.filter(r=>isFinite(r.best));
  const fastest=raw.fastest?{code:raw.fastest.code,best:raw.fastest.t}:fin.length?(m=>({code:m.code,best:m.best}))(fin.reduce((m,x)=>x.best<m.best?x:m)):{code:null,best:NaN};
  const sp=rows.map(r=>r.speed).filter(isFinite);
  const vmin=sp.length?Math.floor(Math.min(...sp)/10)*10-10:280,vmax=sp.length?Math.ceil(Math.max(...sp)/10)*10+10:360;
  return c.merged={y,round,rc,t,rows,fastest,outline:raw.outline||null,mini:raw.mini||null,ev:raw.ev||null,lapsRef,vmin,vmax,anyFallback:rows.some(r=>r.pitStops.some(p=>p.fb))};
}

/* ---- ML tahmini: predictions.json (walk-forward, backend üretir) ---- */
function predict(y,round){
  const p=PRED[y]&&PRED[y].races&&PRED[y].races[round];
  return p?{...p,rows:p.rows.slice().sort((a,b)=>a.pred-b.pred)}:null;
}
const seasonMAE = y => PRED[y]&&PRED[y].mae!=null?PRED[y].mae:NaN;
const baselineMAE = y => PRED[y]&&PRED[y].baseline_mae!=null?PRED[y].baseline_mae:NaN;

/* ---- pist şeması (kurgusal, sade) ---- */
function trackPath(id){
  const r=mulberry32(hashStr(id)*3+1),N=14,pts=[];
  const p1=r()*6.28,p2=r()*6.28,p3=r()*6.28,sx=.8+r()*.4,sy=.8+r()*.35;
  for(let i=0;i<N;i++){
    const a=i/N*Math.PI*2;
    const rad=.6+.2*Math.sin(2*a+p1)+.11*Math.sin(3*a+p2)+.06*Math.sin(5*a+p3)+(r()-.5)*.1;
    pts.push([100+Math.cos(a)*rad*78*sx,100+Math.sin(a)*rad*78*sy]);
  }
  let d='M'+pts[0][0].toFixed(1)+' '+pts[0][1].toFixed(1);
  for(let i=0;i<N;i++){
    const p0=pts[(i-1+N)%N],p1_=pts[i],p2_=pts[(i+1)%N],p3_=pts[(i+2)%N];
    const c1=[p1_[0]+(p2_[0]-p0[0])/6,p1_[1]+(p2_[1]-p0[1])/6],c2=[p2_[0]-(p3_[0]-p1_[0])/6,p2_[1]-(p3_[1]-p1_[1])/6];
    d+=` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2_[0].toFixed(1)} ${p2_[1].toFixed(1)}`;
  }
  return{d:d+'Z',start:pts[0]};
}
function trackSVG(id,{animate=false,label}={}){
  const {d,start}=trackPath(id);
  const car=animate&&!reduced()?`<circle r="5" class="trk-car"><animateMotion dur="7s" repeatCount="indefinite" path="${d}"/></circle>`:'';
  const aria=label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"';
  return svgFrom(`<svg class="track-svg" viewBox="0 0 200 200" ${aria}><path class="trk-base" d="${d}" stroke-width="14"/><path class="trk-line" d="${d}" stroke-width="3"/><rect class="trk-start" x="${(start[0]-7).toFixed(1)}" y="${(start[1]-2).toFixed(1)}" width="14" height="4"/>${car}</svg>`);
}
/* ---- gerçek pist çizgisi: race_{rd}.json outline (OpenF1 location, en hızlı tur) ---- */
function outlineSegs(o){
  const P=o.pts,[i1,i2]=o.s;
  return[P.slice(0,i1+1),P.slice(i1,i2+1),P.slice(i2).concat([P[0]])];
}
function outlineSVG(o,{colors=['#23251d','#23251d','#23251d'],label,cls='',labels,car}={}){
  const pad=60,vb=`${-pad} ${-pad} ${o.w+pad*2} ${o.h+pad*2}`,pts=a=>a.map(p=>p.join(',')).join(' ');
  const segs=outlineSegs(o);
  const svg=S('svg',{class:'track-svg track-real '+cls,viewBox:vb,role:label?'img':null,'aria-label':label||null,'aria-hidden':label?null:'true'},
    S('polyline',{class:'trk-base',points:pts(o.pts.concat([o.pts[0]])),'stroke-width':54,fill:'none'}),
    segs.map((sg,k)=>S('polyline',{class:'trk-seg',points:pts(sg),stroke:colors[k],'stroke-width':18,fill:'none',pathLength:1,style:'--k:'+k})),
    S('circle',{class:'trk-start-dot',cx:o.pts[0][0],cy:o.pts[0][1],r:22}),
    car&&!reduced()?S('circle',{class:'trk-car',r:26},S('animateMotion',{dur:'9s',repeatCount:'indefinite',path:'M'+o.pts.map(p=>p.join(' ')).join(' L')+' Z'})):null,
    labels?segs.map((sg,k)=>{const m=sg[Math.floor(sg.length/2)];return S('g',{class:'trk-lbl'},S('circle',{cx:m[0],cy:m[1],r:46,fill:colors[k]}),S('text',{x:m[0],y:m[1]+16,'text-anchor':'middle'},labels[k]))}):null);
  return svg;
}
function miniSVG(o,segs,colors,labels,label,tips=[]){
  const pad=60,vb=`${-pad} ${-pad} ${o.w+pad*2} ${o.h+pad*2}`,n=o.pts.length,pts=a=>a.map(p=>p.join(',')).join(' ');
  const part=g=>{const a=[];for(let i=g[1];i<=g[2];i++)a.push(o.pts[i%n]);return a};
  return S('svg',{class:'track-svg track-real draw mini-map',viewBox:vb,role:'img','aria-label':label},
    S('polyline',{class:'trk-base',points:pts(o.pts.concat([o.pts[0]])),'stroke-width':54,fill:'none'}),
    segs.map((g,k)=>S('polyline',{class:'trk-seg mini-seg is-'+g[0],'data-seg':k,'data-tip':tips[k]||null,points:pts(part(g)),stroke:colors[k],'stroke-width':g[0]==='V'?24:16,fill:'none',pathLength:1,style:`--k:${(k/3).toFixed(2)};color:${colors[k]}`})),
    S('circle',{class:'trk-start-dot',cx:o.pts[0][0],cy:o.pts[0][1],r:22}),
    segs.map((g,k)=>{const m=part(g)[Math.floor((g[2]-g[1])/2)];return S('g',{class:'trk-lbl mini-lbl is-'+g[0],'data-tip':tips[k]||null},S('circle',{cx:m[0],cy:m[1],r:g[0]==='V'?36:28,fill:colors[k]}),S('text',{x:m[0],y:m[1]+12,'text-anchor':'middle'},labels[k]))}));
}
/* ---- sade araç silueti ---- */
function carSVG(t){
  return svgFrom(`<svg viewBox="0 0 260 70" role="img" aria-label="${esc(t.name)} araç silueti"><rect x="6" y="49" width="40" height="5" rx="1" fill="${esc(t.color)}"/><path d="M12 47 C46 45 78 42 104 35 L126 32 C132 24 141 20 151 20 L160 20 C166 25 170 31 179 33 L222 35 L228 30 L228 48 L12 52 Z" fill="${esc(t.color)}"/><path d="M60 46 L200 43" stroke="#0a0b0d" stroke-width="2" opacity=".35"/><path d="M127 32 Q138 16 158 21" fill="none" stroke="#eceef1" stroke-width="3" stroke-linecap="round"/><rect x="224" y="14" width="28" height="7" rx="1" fill="${esc(t.color)}"/><rect x="246" y="14" width="6" height="34" fill="${esc(t.color)}" opacity=".8"/><circle cx="54" cy="50" r="14" fill="#0a0b0d" stroke="#3b414b" stroke-width="3"/><circle cx="206" cy="50" r="15" fill="#0a0b0d" stroke="#3b414b" stroke-width="3"/><circle cx="54" cy="50" r="4" fill="#3b414b"/><circle cx="206" cy="50" r="4" fill="#3b414b"/></svg>`);
}
/* ---- dış görseller (formula1.com, hotlink): hata olursa monogram / siluet yedeği ---- */
function imgOr(src,attrs,fallback){
  if(!src)return fallback();
  const i=h('img',{src,alt:'',loading:'lazy',decoding:'async',referrerpolicy:'no-referrer',...attrs});
  i.addEventListener('error',()=>i.replaceWith(fallback()),{once:true});
  return i;
}
const monoText = (t,size) => h('span',{class:'monogram'+(size?' monogram-'+size:''),style:'--team:'+t.color,'aria-hidden':'true'},t.short);
const monogram = (t,size='') => t.logo
  ? h('span',{class:'monogram monogram-logo'+(size?' monogram-'+size:''),style:'--team:'+t.color,'aria-hidden':'true'},imgOr(t.logo,{class:'mono-img'},()=>document.createTextNode(t.short)))
  : monoText(t,size);
const face = (d,cls='face') => {const t=teamById(d.team);
  return h('span',{class:cls,style:'--team:'+t.color,'aria-hidden':'true'},imgOr(d.img,{class:'face-img'},()=>h('span',{class:'face-fb'},d.code)))};
const carImg = (t,cls='car-img') => imgOr(t.carImg,{class:cls,alt:t.name+' aracı'},()=>carSVG(t));
const sampleBadge = () => SAMPLE?h('span',{class:'badge-sample'},'ÖRNEK VERİ'):null;
function sparkline(values,color,label){
  const vals=values.filter(v=>v!=null),mx=Math.max(1,...vals),n=vals.length;
  const pts=vals.map((v,i)=>`${(i/(n-1||1)*200).toFixed(1)},${(38-v/mx*34).toFixed(1)}`).join(' ');
  return svgFrom(`<svg class="spark" viewBox="0 0 200 40" preserveAspectRatio="none" ${label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"'}><polyline points="0,38 ${pts} 200,38" fill="${esc(color)}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${esc(color)}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`);
}
function stat(label,val,dec=0,suffix=''){
  return h('div',{class:'stat'},h('dt',null,label),h('dd',null,h('span',{class:'num','data-count':isFinite(val)?val:'','data-dec':dec,'data-suffix':suffix},isFinite(val)?'0':'—')));
}

/* =========================================================
   UI çekirdeği: tooltip, sayaç, panel durumları
   ========================================================= */
const tipEl=document.getElementById('tip');
function showTip(t){
  tipEl.textContent=t.dataset.tip;tipEl.hidden=false;
  const b=t.getBoundingClientRect(),w=tipEl.offsetWidth,hh=tipEl.offsetHeight;
  let x=b.left+b.width/2-w/2,y=b.top-hh-8;
  if(y<8)y=b.bottom+8;
  tipEl.style.left=clamp(x,8,innerWidth-w-8)+'px';tipEl.style.top=y+'px';
}
document.addEventListener('pointerover',e=>{const t=e.target.closest('[data-tip]');if(t)showTip(t)});
document.addEventListener('pointerout',e=>{const t=e.target.closest('[data-tip]');if(t&&!t.contains(e.relatedTarget))tipEl.hidden=true});
document.addEventListener('focusin',e=>{const t=e.target.closest&&e.target.closest('[data-tip]');if(t)showTip(t)});
document.addEventListener('focusout',()=>{tipEl.hidden=true});
addEventListener('scroll',()=>{tipEl.hidden=true},{passive:true});

function countUp(root){
  root.querySelectorAll('[data-count]').forEach(el=>{
    const raw=el.dataset.count;if(raw===''){el.textContent='—';return}
    const to=parseFloat(raw),dec=+(el.dataset.dec||0),suf=el.dataset.suffix||'';
    const f=v=>fmtNum(v,dec)+suf;
    if(reduced()){el.textContent=f(to);return}
    const t0=performance.now(),D=900;
    const tick=now=>{const k=Math.min(1,(now-t0)/D),e=1-Math.pow(1-k,3);el.textContent=f(to*e);if(k<1)requestAnimationFrame(tick)};
    requestAnimationFrame(tick);
  });
}

const ICON={
  empty:'<svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 18h16M6 18V9l6-4 6 4v9"/><path d="M10 13h4"/></svg>',
  error:'<svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/></svg>'
};
function stateLoading(){
  return h('div',{class:'state state-loading',role:'status','aria-label':'Veriler yükleniyor'},
    h('span',{class:'sk sk-40'}),h('span',{class:'sk sk-lg'}),
    h('div',{class:'sk-row'},h('span',{class:'sk sk-md'}),h('span',{class:'sk sk-md'}),h('span',{class:'sk sk-md'})),
    h('span',{class:'sk sk-80'}),h('span',{class:'sk sk-60'}),h('span',{class:'sr-only'},'Yükleniyor…'));
}
function stateEmpty(msg){
  return h('div',{class:'state state-empty',role:'status'},svgFrom(ICON.empty),h('p',{class:'state-title'},msg||'Bu yarış için veri yok'),h('p',{class:'state-msg'},'Seçimi değiştirin ya da farklı bir sezon deneyin.'));
}
function stateError(onRetry){
  return h('div',{class:'state state-error',role:'alert'},svgFrom(ICON.error),h('p',{class:'state-title'},'Veri kaynağına ulaşılamadı'),h('p',{class:'state-msg'},'Veri dosyası yüklenemedi. Bağlantıyı kontrol edip yeniden deneyin.'),h('button',{type:'button',class:'btn btn-primary btn-sm',onclick:onRetry},'↻ Tekrar dene'));
}

const PANELS={};
function panel(id,{title,sub,render,empty,cls='',sample=true,tools,needs}){
  const el=h('section',{class:'panel '+cls,'data-panel':id,'aria-labelledby':id+'-t'},
    h('header',{class:'panel-head'},
      h('div',null,h('h2',{class:'panel-title',id:id+'-t'},title),sub?h('p',{class:'panel-sub'},sub):null),
      h('div',{class:'panel-tools'},tools||null,sample?sampleBadge():null)),
    h('div',{class:'panel-body'}));
  PANELS[id]={el,render,empty,needs,waiting:null,override:null};
  return el;
}
function renderPanel(id){
  const p=PANELS[id];if(!p)return;
  const body=p.el.querySelector('.panel-body');
  const st=p.override==='data'?null:p.override;
  body.textContent='';body.removeAttribute('aria-busy');p.el.dataset.state=st||'data';
  if(st==='loading'){body.setAttribute('aria-busy','true');body.append(stateLoading());return}
  if(st==='empty'){body.append(stateEmpty(typeof p.empty==='function'?p.empty():p.empty));return}
  if(st==='error'){body.append(stateError(()=>retryPanel(id)));return}
  const n=p.needs&&p.needs();
  if(n){
    const ds=detailState(n.y,n.round),key=n.y+'-'+n.round;
    if(ds==='loading'){
      p.el.dataset.state='loading';body.setAttribute('aria-busy','true');body.append(stateLoading());
      if(p.waiting!==key){p.waiting=key;loadDetail(n.y,n.round).then(()=>{if(p.waiting===key){p.waiting=null;renderPanel(id)}})}
      return;
    }
    p.waiting=null;
    if(ds==='error'){p.el.dataset.state='error';body.append(stateError(()=>retryPanel(id)));return}
  }
  const res=p.render(body);
  if(res==='empty'){body.textContent='';p.el.dataset.state='empty';body.append(stateEmpty(typeof p.empty==='function'?p.empty():p.empty));return}
  countUp(body);
}
function retryPanel(id){
  const p=PANELS[id],n=p.needs&&p.needs();
  if(n&&detailState(n.y,n.round)==='error'){
    const k=n.y+'-'+n.round;loadDetail(n.y,n.round,true);
    Object.keys(PANELS).forEach(q=>{const m=PANELS[q].needs&&PANELS[q].needs();if(m&&m.y+'-'+m.round===k)renderPanel(q)});
    return;
  }
p.override='loading';renderPanel(id);
  setTimeout(()=>{p.override='data';renderPanel(id);const b=p.el.querySelector('.panel-title');b&&b.setAttribute('tabindex','-1');},750);
}
const renderPanels = ids => ids.forEach(renderPanel);

/* ---- segmentli kontrol (radio) ---- */
function segmented({items,value,label,onChange,role='radio'}){
  const g=h('div',{class:'seg',role:role==='tab'?'tablist':'radiogroup','aria-label':label});
  const btns=items.map(it=>h('button',{type:'button',class:'seg-btn',role,id:it.id||null,'aria-controls':it.controls||null,onclick:()=>set(it.value,true)},it.label,it.small?h('small',null,it.small):null));
  function set(v,fire){
    value=v;
    btns.forEach((b,i)=>{const on=items[i].value===v;b.setAttribute(role==='tab'?'aria-selected':'aria-checked',String(on));b.tabIndex=on?0:-1});
    if(fire&&onChange)onChange(v);
  }
  g.addEventListener('keydown',e=>{
    const i=items.findIndex(it=>it.value===value);let j=null;
    if(e.key==='ArrowRight'||e.key==='ArrowDown')j=(i+1)%items.length;
    if(e.key==='ArrowLeft'||e.key==='ArrowUp')j=(i-1+items.length)%items.length;
    if(e.key==='Home')j=0;if(e.key==='End')j=items.length-1;
    if(j!=null){e.preventDefault();set(items[j].value,true);btns[j].focus()}
  });
  g.append(...btns);set(value,false);g.set=v=>set(v,false);
  return g;
}

/* ---- aramalı seçici (combobox) ---- */
let comboSeq=0;
function combo({label,labelPrefix,getOptions,value,onChange,placeholder}){
  const id='cb'+(++comboSeq);
  const input=h('input',{id:id+'-in',class:'combo-input',type:'text',role:'combobox','aria-expanded':'false','aria-controls':id+'-lb','aria-autocomplete':'list',autocomplete:'off',spellcheck:'false',placeholder:placeholder||'Ara…'});
  const sw=h('span',{class:'combo-swatch','aria-hidden':'true'});
  const lb=h('ul',{id:id+'-lb',class:'combo-list',role:'listbox','aria-label':label,hidden:true});
  let cur=value,active=-1,filtered=[];
  const find=v=>getOptions().find(o=>o.value===v);
  function sync(){const o=find(cur);input.value=o?o.label:'';sw.style.background=o&&o.color?o.color:'transparent'}
  function open(q){
    const ql=(q||'').toLocaleLowerCase('tr');
    filtered=getOptions().filter(o=>!ql||(o.label+' '+(o.sub||'')+' '+(o.keys||'')).toLocaleLowerCase('tr').includes(ql));
    lb.textContent='';
    filtered.forEach((o,i)=>lb.append(h('li',{id:id+'-o'+i,role:'option',class:'combo-opt','aria-selected':String(o.value===cur),onmousedown:e=>{e.preventDefault();choose(o.value)}},
      h('span',{class:'combo-swatch',style:'background:'+(o.color||'transparent'),'aria-hidden':'true'}),h('span',{class:'combo-opt-label'},o.label),o.sub?h('span',{class:'combo-opt-sub'},o.sub):null)));
    if(!filtered.length)lb.append(h('li',{class:'combo-none'},'Sonuç bulunamadı'));
    lb.hidden=false;input.setAttribute('aria-expanded','true');
    setActive(q?0:filtered.findIndex(o=>o.value===cur));
  }
  function close(){lb.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1}
  function setActive(i){
    active=i;[...lb.children].forEach((li,j)=>li.classList.toggle('is-active',j===i));
    const li=lb.children[i];
    if(i>=0&&li&&filtered[i]){input.setAttribute('aria-activedescendant',li.id);if(li.offsetTop<lb.scrollTop)lb.scrollTop=li.offsetTop;else if(li.offsetTop+li.offsetHeight>lb.scrollTop+lb.clientHeight)lb.scrollTop=li.offsetTop+li.offsetHeight-lb.clientHeight}
    else input.removeAttribute('aria-activedescendant');
  }
  function choose(v){const changed=v!==cur;cur=v;sync();close();if(changed&&onChange)onChange(v)}
  input.addEventListener('focus',()=>{input.select();open('')});
  input.addEventListener('click',()=>{if(lb.hidden)open('')});
  input.addEventListener('input',()=>open(input.value));
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();if(lb.hidden)open('');else setActive(Math.min(active+1,filtered.length-1))}
    else if(e.key==='ArrowUp'){e.preventDefault();setActive(Math.max(active-1,0))}
    else if(e.key==='Enter'){if(!lb.hidden&&active>=0&&filtered[active]){e.preventDefault();choose(filtered[active].value)}}
    else if(e.key==='Escape'){if(!lb.hidden){e.preventDefault();close();sync()}}
    else if(e.key==='Tab'){close();sync()}
  });
  input.addEventListener('blur',()=>setTimeout(()=>{close();sync()},120));
  const lab=h('label',{class:'field-label',for:id+'-in'},labelPrefix?h('span',{class:'ab-tag','aria-hidden':'true'},labelPrefix):null,label);
  const wrap=h('div',{class:'combo field'},lab,h('div',{class:'combo-field'},sw,input,svgFrom('<svg class="combo-chev" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>')),lb);
  sync();
  wrap.setValue=v=>{cur=v;sync()};wrap.getValue=()=>cur;
  return wrap;
}
function selectField(id,label,opts,value,onChange){
  return h('div',{class:'field'},h('label',{class:'field-label',for:id},label),
    h('select',{id,class:'select',onchange:e=>onChange(e.target.value)},opts.map(o=>h('option',{value:o.v,selected:o.v===value},o.l))));
}

/* =========================================================
   Grafikler
   ========================================================= */
const RO=new ResizeObserver(entries=>{for(const e of entries){const el=e.target,w=Math.round(e.contentRect.width);if(el._redraw&&w>0&&w!==el._w){el._w=w;el._redraw(false)}}});

/* yarış olayları (OpenF1 race_control): grafik bantları + tur açıklaması */
const EV_WHY={Accident:'kaza',Collision:'çarpışma','Collision damage':'çarpışma hasarı',Retired:'çekildi',Engine:'motor',Gearbox:'şanzıman',Hydraulics:'hidrolik',Brakes:'fren',Disqualified:'diskalifiye','Did not start':'start almadı',Withdrew:'çekildi','Power unit':'güç ünitesi'};
const evWhy=w=>EV_WHY[w]||w;
const inSpan=(sp,l)=>sp.some(([a,b])=>l>=a&&l<=b);
function evDecor(ev,{incidents=true}={}){
  if(!ev)return null;
  const band=(sp,cls,label)=>sp.map(([a,b])=>({a:a-1,b:b-1,cls,label}));
  return{bands:[...ev.yellow.filter(l=>!inSpan(ev.sc,l)&&!inSpan(ev.vsc,l)&&!inSpan(ev.red,l)).map(l=>({a:l-1,b:l-1,cls:'ev-y'})),
      ...band(ev.vsc,'ev-vsc','VSC'),...band(ev.sc,'ev-sc','GÜVENLİK ARACI'),...band(ev.red,'ev-red','KIRMIZI BAYRAK')],
    marks:[...ev.dnf.map(d=>({i:d.lap-1,cls:'ev-dnf',label:'✕ '+d.code})),...(incidents?ev.inc.filter(x=>x.lap>1).map(x=>({i:x.lap-1,cls:'ev-inc',label:'!'})):[])]};
}
function evText(ev,lap,pitters=[]){
  const out=[];
  if(ev){
    if(inSpan(ev.red,lap))out.push('Kırmızı bayrak');
    if(inSpan(ev.sc,lap))out.push('Güvenlik aracı (yavaş tur)');
    if(inSpan(ev.vsc,lap))out.push('Sanal güvenlik aracı (VSC)');
    if(ev.yellow.includes(lap)&&!inSpan(ev.sc,lap)&&!inSpan(ev.vsc,lap))out.push('Sarı bayrak');
    ev.dnf.filter(d=>d.lap===lap).forEach(d=>out.push(`✕ ${d.code} yarış dışı (${evWhy(d.why)})`));
    ev.inc.filter(x=>x.lap===lap).forEach(x=>out.push(`! Olay${x.turn?' · '+x.turn+'. viraj':''}: ${x.cars.join(', ')}${x.why?' – '+x.why:''}`));
  }
  if(pitters.length)out.push('P Pit stop: '+pitters.join(', '));
  return out.length?out.join('\n'):null;
}
function evLegend(ev){
  if(!ev)return h('p',{class:'note'},'Bu yarış için bayrak / güvenlik aracı verisi yok.');
  const it=(cls,txt)=>h('span',{class:'ev-key '+cls},h('i'),txt);
  return h('div',{class:'ev-legend','aria-label':'Grafik işaretleri'},it('ev-sc','Güvenlik aracı'),it('ev-vsc','VSC'),it('ev-red','Kırmızı bayrak'),it('ev-y','Sarı bayrak'),
    it('ev-pit','P = pit turu'),it('ev-dnf','✕ yarış dışı'),it('ev-inc','! olay (hakem notu)'),h('small',null,'Yavaş turların nedeni için tura gelin.'));
}
function lineChart(host,opt){
  host.classList.add('chart');host.tabIndex=0;host.setAttribute('role','img');
  host.setAttribute('aria-label',(opt.aria||'Çizgi grafik')+'. Değerleri okumak için sol ve sağ ok tuşlarını kullanın.');
  let idx=-1;
  function draw(anim){
    const W=Math.max(260,Math.round(host.clientWidth||0)),H=opt.height||260,m={l:opt.ml||58,r:14,t:14,b:28};
    const n=opt.x.length,ser=opt.series.filter(s=>!s.hidden);
    host.textContent='';
    const vals=[];ser.forEach(s=>s.values.forEach(v=>{if(v!=null&&isFinite(v))vals.push(v)}));
    if(!vals.length||!n){host.append(h('div',{class:'chart-empty'},opt.emptyText||'Gösterilecek seri seçilmedi'));host._setIdx=null;return}
    let lo=Math.min(...vals),hi=Math.max(...vals);
    if(opt.zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}
    if(opt.lapScale){const q=[...vals].sort((a,b)=>a-b);lo=q[0]-.25;hi=Math.min(hi,q[Math.floor(q.length*.92)]+1.2)} // SC/VSC/yavaş turlar ölçeği ezmesin: üst ~%8 kırpılır
    else{const pad=(hi-lo)*.08||1;if(opt.yMin==null)lo-=pad;else lo=opt.yMin;hi+=pad}
    const top=v=>Math.min(v,hi);
    const iw=W-m.l-m.r,ih=H-m.t-m.b,stepW=iw/Math.max(1,n-1);
    const X=i=>m.l+(n<=1?iw/2:i*stepW),Y=v=>m.t+(1-(v-lo)/(hi-lo))*ih;
    const svg=S('svg',{width:W,height:H,viewBox:`0 0 ${W} ${H}`,'aria-hidden':'true'});
    if(opt.band){const[a,b]=opt.band;const x1=Math.max(m.l,X(a)-stepW/2),x2=Math.min(W-m.r,X(b)+stepW/2);
      svg.append(S('rect',{class:'band',x:x1,y:m.t,width:Math.max(0,x2-x1),height:ih}),S('text',{class:'band-label',x:x1+6,y:m.t+12},opt.bandLabel||''))}
    const g=S('g',{class:'grid'}),ax=S('g',{class:'axis'});
    const st=opt.lapScale&&[.1,.2,.25,.5,1,2,5,10].find(x=>(hi-lo)/x<=8);
    const ticks=st?Array.from({length:Math.floor(hi/st)-Math.ceil(lo/st)+1},(_,k)=>(Math.ceil(lo/st)+k)*st):[0,1,2,3,4].map(k=>lo+(hi-lo)*k/4);
    for(const v of ticks){const yy=Y(v);g.append(S('line',{x1:m.l,x2:W-m.r,y1:yy,y2:yy}));ax.append(S('text',{x:m.l-8,y:yy+4,'text-anchor':'end'},opt.yFmt?opt.yFmt(v):v.toFixed(1)))}
    if(opt.zero)g.append(S('line',{class:'zero',x1:m.l,x2:W-m.r,y1:Y(0),y2:Y(0)}));
    const step=Math.max(1,Math.ceil(n/Math.max(2,Math.floor(iw/52))));
    for(let i=0;i<n;i+=step)ax.append(S('text',{x:X(i),y:H-8,'text-anchor':'middle'},opt.x[i]));
    svg.append(g,ax);
    if(opt.events){const{bands=[],marks=[]}=opt.events,eg=S('g',{class:'ev-layer'});
      bands.forEach(b=>{const x1=Math.max(m.l,X(b.a)-stepW/2),x2=Math.min(W-m.r,X(b.b)+stepW/2);
        eg.append(S('rect',{class:'ev-band '+b.cls,x:x1,y:m.t,width:Math.max(2,x2-x1),height:ih}));
        if(b.label&&x2-x1>=8)eg.append(S('text',{class:'ev-label '+b.cls,x:x1+4,y:m.t+12},b.label))});
      marks.forEach(k=>{const x=X(k.i);eg.append(S('line',{class:'ev-mark '+k.cls,x1:x,x2:x,y1:m.t,y2:m.t+ih}),S('text',{class:'ev-tag '+k.cls,x,y:m.t+ih-6,'text-anchor':'middle'},k.label))});
      svg.insertBefore(eg,g)}
    ser.forEach((s,si)=>{
      let d='',pen=false;
      s.values.forEach((v,i)=>{if(v==null||!isFinite(v)||v>hi){pen=false;return}d+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);pen=true});
      if(!d)return;
      const animDraw=anim&&!s.dash&&!reduced();
      const p=S('path',{d,class:'line'+(animDraw?' draw':anim?' fade':'')+(opt.highlight&&opt.highlight!==s.key?' dim':''),stroke:s.color,'stroke-width':s.width||2,'stroke-dasharray':s.dash||null,pathLength:animDraw?1:null});
      if(animDraw||anim)p.style.animationDelay=Math.min(si*35,500)+'ms';
      svg.append(p);
      (s.pits||[]).forEach(i=>{const j=[i-1,i+1,i].find(k=>s.values[k]!=null&&isFinite(s.values[k]));if(j==null)return;
        svg.append(S('g',{class:'pit-mark'},S('circle',{cx:X(i),cy:Y(top(s.values[j])),r:7,fill:s.color}),S('text',{x:X(i),y:Y(top(s.values[j]))+3.5,'text-anchor':'middle'},'P')))});
    });
    const cur=S('line',{class:'cursor',y1:m.t,y2:m.t+ih,x1:-10,x2:-10,visibility:'hidden'});
    const dots=S('g');svg.append(cur,dots);
    const tip=h('div',{class:'chart-tip',hidden:true});
    function setIdx(i){
      idx=i;dots.textContent='';
      if(i<0){cur.setAttribute('visibility','hidden');tip.hidden=true;return}
      const x=X(i);cur.setAttribute('x1',x);cur.setAttribute('x2',x);cur.setAttribute('visibility','visible');
      const rows=ser.map(s=>({s,v:s.values[i]})).filter(o=>o.v!=null&&isFinite(o.v));
      rows.forEach(o=>dots.append(S('circle',{class:'dot',cx:x,cy:Y(top(o.v)),r:4,fill:o.s.color})));
      if(opt.tipSort)rows.sort((a,b)=>opt.tipSort==='asc'?a.v-b.v:b.v-a.v);
      tip.textContent='';
      tip.append(h('div',{class:'tt-title'},opt.xTitle?opt.xTitle(i):opt.x[i]));
      rows.slice(0,10).forEach(o=>tip.append(h('div',{class:'tt-row'},h('span',{class:'tt-name'},h('i',{style:'background:'+o.s.color}),o.s.name),h('b',null,(opt.tipFmt||opt.yFmt||(v=>v.toFixed(2)))(o.v)))));
      if(rows.length>10)tip.append(h('div',{class:'tt-row'},'+'+(rows.length-10)+' daha'));
      if(!rows.length)tip.append(h('div',{class:'tt-row'},'Veri yok'));
      const ex=opt.tipExtra&&opt.tipExtra(i);if(ex)tip.append(h('div',{class:'tt-extra'},ex));
      tip.hidden=false;
      const tw=tip.offsetWidth;tip.style.left=(x+14+tw>W?x-14-tw:x+14)+'px';tip.style.top=m.t+'px';
    }
    svg.addEventListener('pointermove',e=>{const b=svg.getBoundingClientRect();const i=Math.round((e.clientX-b.left-m.l)/(stepW||1));setIdx(clamp(i,0,n-1))});
    svg.addEventListener('pointerleave',()=>setIdx(-1));
    host._setIdx=setIdx;host.append(svg,tip);
    if(idx>=0)setIdx(Math.min(idx,n-1));
  }
  host.onkeydown=e=>{
    if(!host._setIdx)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const n=opt.x.length;host._setIdx(clamp(idx<0?0:idx+(e.key==='ArrowRight'?1:-1),0,n-1))}
    else if(e.key==='Home'){e.preventDefault();host._setIdx(0)}
    else if(e.key==='End'){e.preventDefault();host._setIdx(opt.x.length-1)}
    else if(e.key==='Escape'){host._setIdx(-1)}
  };
  host.onblur=()=>host._setIdx&&host._setIdx(-1);
  host._redraw=draw;draw(true);host._w=Math.round(host.clientWidth);RO.observe(host);
  return{redraw:o=>{Object.assign(opt,o||{});draw(true)}};
}
function legend(items){return h('div',{class:'chart-legend','aria-hidden':'true'},items.map(it=>h('span',null,h('i',{class:it.dash?'dashed':'',style:'--c:'+it.color}),it.name)))}

function barList(rows,{fmt=v=>v,min=0,max,label}={}){
  const mx=max!=null?max:Math.max(...rows.map(r=>r.value));
  const wrap=h('div',{class:'hbars',role:'list','aria-label':label||null});
  rows.forEach(r=>{
    const pct=clamp((r.value-min)/((mx-min)||1)*100,2,100);
    const fill=h('div',{class:'hbar-fill'+(r.dash?' is-dashed':''),style:'--bar:'+(r.color||'var(--c-accent)')});
    wrap.append(h('div',{class:'hbar',role:'listitem','data-tip':r.tip||null},
      h('span',{class:'hbar-label'},r.label,r.sub?h('small',null,r.sub):null),
      h('div',{class:'hbar-track','aria-hidden':'true'},fill),
      h('span',{class:'hbar-val'},fmt(r.value))));
    if(reduced())fill.style.width=pct+'%';else requestAnimationFrame(()=>requestAnimationFrame(()=>{fill.style.width=pct+'%'}));
  });
  return wrap;
}

function stintStrip(rows,L){
  const grid=h('div',{class:'stint-grid'});
  const ticks=[1,Math.round(L*.25),Math.round(L*.5),Math.round(L*.75),L];
  grid.append(h('div',{class:'stint-row','aria-hidden':'true'},h('span',{class:'field-label'},'Tur'),h('div',{class:'stint-scale'},ticks.map(t=>h('span',{style:`left:${((t-1)/(L-1)*100).toFixed(2)}%`},t)))));
  rows.forEach((r,ri)=>{
    const desc=r.stints.map(s=>`${CNAME[s.c]} ${s.from}–${s.to}`).join(', ')+(r.dnfLap?`; ${r.dnfLap}. turda DNF`:'');
    const track=h('div',{class:'stint-track',role:'img','aria-label':`${r.label}: ${desc}`});
    r.stints.forEach(s=>{const w=(s.to-s.from+1)/L*100;
      track.append(h('div',{class:'stint-bar','data-c':s.c,style:`width:${w.toFixed(2)}%;animation-delay:${Math.min(ri*28,600)}ms`,'data-tip':`${r.label} · ${CNAME[s.c]}\nTur ${s.from}–${s.to} · ${s.to-s.from+1} tur`},w>3.5?s.c:''))});
    if(r.dnfLap&&r.dnfLap<L)track.append(h('div',{class:'stint-dnf',style:`width:${((L-r.dnfLap)/L*100).toFixed(2)}%`,'data-tip':`${r.label} · ${r.dnfLap}. turda yarış dışı`},'DNF'));
    grid.append(h('div',{class:'stint-row'},h('span',{class:'stint-label'},h('span',{class:'team-dot',style:'--team:'+r.color}),r.label),track));
  });
  const lg=h('div',{class:'tyre-legend'},['S','M','H'].map(c=>h('span',null,h('span',{class:'tyre-chip',style:`background:var(--tyre-${c.toLowerCase()})`},c),CNAME[c])),h('span',null,h('span',{class:'stint-dnf',style:'width:22px;height:14px;border-radius:2px'}),'Yarış dışı'));
  return h('div',null,h('div',{class:'stint-wrap',tabindex:'0','aria-label':'Lastik stint şeridi, yatay kaydırılabilir'},grid),lg);
}

function gauge(value,color,min=280,max=360,who){
  const R=80,C=Math.PI*R,frac=clamp((value-min)/(max-min),0,1);
  const svg=S('svg',{viewBox:'0 0 200 118','aria-hidden':'true'});
  svg.append(S('path',{class:'g-track',d:'M20 100 A80 80 0 0 1 180 100'}));
  const val=S('path',{class:'g-val',d:'M20 100 A80 80 0 0 1 180 100',stroke:color,'stroke-dasharray':C,'stroke-dashoffset':C});
  svg.append(val);
  for(let k=0;k<=8;k++){const a=Math.PI*(1-k/8),x1=100+Math.cos(a)*92,y1=100-Math.sin(a)*92,x2=100+Math.cos(a)*98,y2=100-Math.sin(a)*98;svg.append(S('line',{x1,y1,x2,y2,stroke:'#bdbbab','stroke-width':1.5}))}
  const go=()=>val.setAttribute('stroke-dashoffset',C*(1-frac));
  if(reduced())go();else requestAnimationFrame(()=>requestAnimationFrame(go));
  return h('div',{class:'gauge',role:'img','aria-label':`${who}: ${value.toFixed(1)} km/s`},svg,
    h('div',{class:'gauge-num'},h('span',{'data-count':value,'data-dec':1},'0'),h('small',null,'km/s')),
    h('div',{class:'gauge-who',style:'color:'+color},who));
}

function heatColor(pos){const t=1-(pos-1)/19;return mix('#b8e000','#eceae0',.08+t*.92)}

/* =========================================================
   Uygulama durumu & yönlendirme
   ========================================================= */
let YEAR=2026;
const ROUTES={'ana-sayfa':'home','pilotlar':'drivers','pistler':'tracks','puan-durumu':'standings','takimlar':'teams','yaris-analizi':'race'};
const SLUG=Object.fromEntries(Object.entries(ROUTES).map(([k,v])=>[v,k]));
const TITLES={home:'Ana Sayfa',drivers:'Pilotlar',tracks:'Pistler',standings:'Puan Durumu',teams:'Takımlar',race:'Yarış Analizi'};
const V={};
let currentView=null;
const silentHash = path => history.replaceState(null,'','#/'+path);

function viewHead(id,eyebrow,title,desc,right){
  return h('div',{class:'view-head'},h('div',null,h('p',{class:'eyebrow'},eyebrow),h('h1',{class:'view-title',id,tabindex:'-1'},title),desc?h('p',{class:'view-desc'},desc):null),right||null);
}

/* ---------------- 1 · ANA SAYFA (açılış vitrini) ---------------- */
const bigSrc = (u,from,to) => u?u.replace(from,to):u;
V.home={
  timers:[],idx:0,playing:true,hold:false,DUR:6000,
  mount(root){
    this.seasonSeg=segmented({label:'Sezon seç',value:YEAR,items:YEARS.map(y=>({value:y,label:String(y)})),onChange:y=>setYear(y)});
    this.stage=h('div',{class:'sc-stage'});
    this.rail=h('div',{class:'sc-rail',role:'tablist','aria-label':'Takım seç'});
    this.next=h('aside',{class:'sc-next','aria-label':'Yarış kartı'});
    this.playBtn=h('button',{type:'button',class:'btn btn-icon btn-ghost sc-play','aria-label':'Otomatik geçişi duraklat',onclick:()=>this.toggle()},icon('pause'));
    const nav=(d,l,s)=>h('button',{type:'button',class:'btn btn-icon btn-ghost',  'aria-label':l,onclick:()=>{this.go(this.idx+d,d);this.restart()}},s);
    root.append(
      h('section',{class:'showcase',id:'hero','aria-label':'Takım vitrini',
          onkeydown:e=>{if(e.key==='ArrowRight'){this.go(this.idx+1,1);this.restart()}else if(e.key==='ArrowLeft'){this.go(this.idx-1,-1);this.restart()}}},
        svgFrom(`<svg class="sc-lines" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true"><path class="sl" d="M-40 520 C300 500 640 260 1240 200"/><path class="sl sl-2" d="M-40 560 C340 540 700 320 1240 280"/><path class="sl sl-3" d="M-40 600 C380 590 760 400 1240 360"/></svg>`),
        h('div',{class:'sc-top'},
          h('div',{class:'start-lights',role:'img','aria-label':'Start ışıkları'},[0,1,2,3,4].map(i=>h('div',{class:'light-col','data-i':i},h('span',{class:'lamp'}),h('span',{class:'lamp'})))),
          h('h1',{class:'sc-brand',id:'home-h',tabindex:'-1'},'PIT',h('span',null,'WALL')),
          h('p',{class:'sc-tag'},'F1 sezon analizi · telemetri · tahmin'),
          h('div',{class:'sc-season'},this.seasonSeg)),
        this.stage,this.next,
        h('div',{class:'sc-bottom'},
          h('div',{class:'sc-ctrl'},nav(-1,'Önceki takım',icon('prev')),this.playBtn,nav(1,'Sonraki takım',icon('next'))),
          this.rail,
          h('nav',{class:'sc-cta','aria-label':'Bölümler'},
            h('a',{class:'btn btn-primary',href:'#/yaris-analizi'},'Yarış analizi →'),
            h('a',{class:'btn btn-ghost',href:'#/puan-durumu'},'Puan durumu'),
            h('a',{class:'btn btn-ghost',href:'#/pilotlar'},'Pilotlar')))));
    pauseOffscreen(root.querySelector('.sc-lines'));
    this.intro();
  },
  intro(){
    const hero=document.getElementById('hero');if(!hero)return;
    this.timers.forEach(clearTimeout);this.timers=[];
    const cols=[...hero.querySelectorAll('.light-col')];
    cols.forEach(c=>c.classList.remove('is-lit'));hero.classList.remove('is-go');
    if(reduced()){hero.classList.add('is-go');return}
    hero.classList.add('is-intro');
    cols.forEach((c,i)=>this.timers.push(setTimeout(()=>c.classList.add('is-lit'),200+i*260)));
    this.timers.push(setTimeout(()=>{cols.forEach(c=>c.classList.remove('is-lit'));hero.classList.remove('is-intro');hero.classList.add('is-go');this.go(0,1,true);this.restart()},200+5*260+380));
  },
  order(){return standings(YEAR,'team').map(o=>({...teamById(o.id),st:o}))},
  update(){
    this.seasonSeg.set(YEAR);
    this.list=this.order();this.idx=0;
    this.rail.textContent='';
    this.list.forEach((t,i)=>this.rail.append(h('button',{type:'button',class:'sc-dot',role:'tab',style:'--team:'+t.color,'aria-label':`${t.name}, P${t.st.pos}`,'aria-selected':'false',onclick:()=>{this.go(i,i>=this.idx?1:-1);this.restart()}},h('i'))));
    this.nextCard();
    const hero=document.getElementById('hero');
    if(hero&&!hero.classList.contains('is-intro')){this.go(0,1,true);this.restart()}
  },
  nextCard(){
    const rs=getSeason(YEAR).races,nx=rs.find(r=>r.pending),rc=nx||rs[lastRound(YEAR)-1];
    this.next.textContent='';if(!rc)return;
    const days=nx?Math.max(0,Math.ceil((rc.date-Date.now())/864e5)):null,t=rc.track;
    this.next.append(
      h('p',{class:'scribble','aria-hidden':'true'},nx?'Sıradaki yarış':'Son yarış'),
      h('a',{class:'sc-next-card',href:'#/pistler'},
        h('div',{class:'sc-next-map'},trackSVG(t.id,{label:t.circuit+' pist şeması'})),
        h('div',{class:'sc-next-meta'},
          h('b',gpL(t.gp),t.gp),
          h('dl',null,
            h('div',null,h('dt',null,'Uzunluk'),h('dd',{class:'num'},kmTxt(t))),
            nx?h('div',null,h('dt',null,'Kalan'),h('dd',{class:'num'},days+' GÜN'))
              :h('div',null,h('dt',null,'Kazanan'),h('dd',{class:'num'},rc.off?'—':rc.results[0].code))))));
  },
  toggle(){this.playing=!this.playing;this.playBtn.replaceChildren(icon(this.playing?'pause':'play'));this.playBtn.setAttribute('aria-label',this.playing?'Otomatik geçişi duraklat':'Otomatik geçişi başlat');this.stage.setAttribute('aria-live',this.playing?'off':'polite');this.restart()},
  auto(){return this.playing&&!reduced()},
  restart(){
    clearTimeout(this.tick);
    const dot=this.rail.children[this.idx];
    [...this.rail.children].forEach(d=>d.classList.remove('is-run'));
    if(!this.auto())return;
    if(dot){void dot.offsetWidth;dot.classList.add('is-run');dot.style.setProperty('--dur',this.DUR+'ms')}
    const step=()=>{
      const view=document.getElementById('view-home');
      if(!view||view.hidden||document.hidden||this.hold){this.tick=setTimeout(step,400);return}
      this.go(this.idx+1,1);this.restart();
    };
    this.tick=setTimeout(()=>{this.tick=null;step()},this.DUR);
  },
  go(i,dir=1,first){
    const L=this.list;if(!L||!L.length)return;
    this.idx=(i+L.length)%L.length;const t=L[this.idx];
    [...this.rail.children].forEach((d,k)=>d.setAttribute('aria-selected',String(k===this.idx)));
    const old=[...this.stage.querySelectorAll('.sc-slide:not(.is-leaving)')];
    old.forEach(o=>{o.classList.add('is-leaving');o.classList.toggle('to-left',dir<0);setTimeout(()=>o.remove(),reduced()?0:900)});
    const drv=teamDrivers(t.id),dst=standings(YEAR,'driver');
    const slide=h('article',{class:'sc-slide v'+(this.idx%5)+(dir<0?' from-right':'')+(first?' is-first':''),style:'--team:'+t.color,'aria-label':`${t.name}, şampiyona ${t.st.pos}. sırada, ${t.st.pts} puan`},
      h('div',{class:'sc-word','aria-hidden':'true',lang:'en'},t.name),
      h('div',{class:'sc-glow','aria-hidden':'true'}),
      h('div',{class:'sc-info'},
        h('p',{class:'sc-eyebrow'},monogram(t,'sm'),`${YEAR} · P${t.st.pos} · `,h('b',{class:'num'},t.st.pts),' PUAN'),
        h('h2',{class:'sc-team',lang:'en'},t.name),
        h('p',{class:'sc-car-name'},t.car!==DASH?t.car:''),
        h('div',{class:'sc-drivers'},drv.map((d,k)=>h('a',{class:'sc-driver',href:'#/pilotlar/'+d.code,style:'--k:'+k},
          face({...d,img:bigSrc(d.img,'w_320','w_240')},'face sc-face'),
          h('span',null,h('b',null,d.code),h('small',null,((dst.find(x=>x.id===d.code)||{}).pts??0)+' p')))))),
      h('div',{class:'sc-car','aria-hidden':'true'},h('span',{class:'sc-road'}),h('span',{class:'sc-streak'}),h('span',{class:'sc-streak s2'}),
        carImg({...t,carImg:bigSrc(t.carImg,'h_224','h_520')},'sc-car-img'),h('span',{class:'sc-shadow'})),
      h('span',{class:'sc-count num','aria-hidden':'true'},String(this.idx+1).padStart(2,'0')+' / '+String(L.length).padStart(2,'0')));
    this.stage.append(slide);
  }
};

/* ---------------- 2 · PİLOTLAR ---------------- */
V.drivers={
  S:{q:'',team:'ALL',sort:'pts',sel:null},
  mount(root){
    const S_=this.S;
    this.hero=h('div',{class:'drv-hero-host'});
    root.append(viewHead('drivers-h','Sezon kadrosu','Pilotlar','Aşağıdaki şeritten pilot seçin: portre, sezon istatistikleri ve pist bazlı performans.'),
      this.hero,
      h('div',{class:'drivers-layout is-stacked'},
        h('div',null,
          h('div',{class:'filter-bar',role:'search','aria-label':'Pilot filtresi'},
            h('div',{class:'field'},h('label',{class:'field-label',for:'drv-q'},'Ara'),h('input',{id:'drv-q',class:'input',type:'search',placeholder:'İsim, kod, numara veya ülke…',oninput:e=>{S_.q=e.target.value;renderPanel('drv-grid')}})),
            selectField('drv-team','Takım',[],'ALL',v=>{S_.team=v;renderPanel('drv-grid')}),
            selectField('drv-sort','Sırala',[{v:'pts',l:'Puan'},{v:'num',l:'Numara'},{v:'name',l:'İsim'}],'pts',v=>{S_.sort=v;renderPanel('drv-grid')})),
          panel('drv-grid',{title:'Pilot seç',sub:'Yatay kaydır · tıkla',empty:'Filtreye uyan pilot yok',render:b=>this.grid(b)})),
        panel('drv-profile',{title:'Sezon formu',sub:'Yarış yarış · pist bazlı',cls:'driver-profile',empty:'Bu pilot için sezon verisi yok',render:b=>this.profile(b)})));
  },
  update(param){
    if(this._y!==YEAR){this._y=YEAR;this.S.team='ALL';const sel=document.getElementById('drv-team');sel.textContent='';
      [{v:'ALL',l:'Tüm takımlar'},...TEAMS.map(t=>({v:t.id,l:t.name}))].forEach(o=>sel.append(h('option',{value:o.v},o.l)))}
    const has=c=>DRIVERS.some(d=>d.code===c);
    this.S.sel=param&&has(param.toUpperCase())?param.toUpperCase():has(this.S.sel)?this.S.sel:(standings(YEAR,'driver')[0]||{}).id;
    renderPanels(['drv-grid','drv-profile']);
  },
  select(code){
    this.S.sel=code;silentHash('pilotlar/'+code);
    document.querySelectorAll('#view-drivers .driver-card').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.code===code)));
    renderPanel('drv-profile');
  },
  grid(body){
    const S_=this.S,q=S_.q.trim().toLocaleLowerCase('tr');
    const st=standings(YEAR,'driver');
    let list=DRIVERS.filter(d=>(S_.team==='ALL'||d.team===S_.team)&&(!q||(d.name+' '+d.code+' '+d.num+' '+d.cc+' '+teamById(d.team).name).toLocaleLowerCase('tr').includes(q)));
    const pts=c=>st.find(s=>s.id===c).pts;
    list.sort(S_.sort==='num'?(a,b)=>a.num-b.num:S_.sort==='name'?(a,b)=>a.name.localeCompare(b.name,'tr'):(a,b)=>pts(b.code)-pts(a.code));
    if(!list.length)return 'empty';
    body.append(h('p',{class:'result-count',role:'status'},list.length+' pilot listeleniyor'),
      railNav(h('div',{class:'driver-rail',role:'group','aria-label':'Pilot seç'},list.map(d=>{const t=teamById(d.team);
        return h('button',{type:'button',class:'driver-card driver-chip','data-code':d.code,style:'--team:'+t.color,'aria-pressed':String(d.code===S_.sel),'aria-label':`${d.name}, ${t.name}, ${pts(d.code)} puan`,onclick:()=>this.select(d.code)},
          h('span',{class:'dc-photo'},face(d,'face dc-face'),h('span',{class:'dc-badge num'},d.num)),
          h('b',{class:'chip-code'},d.code),h('small',{class:'chip-pts num'},pts(d.code)+' p'));
      }))));
    const cur=body.querySelector('[aria-pressed="true"]');if(cur)requestAnimationFrame(()=>centerX(cur));
  },
  profile(body){
    const d=drvByCode(this.S.sel),t=teamById(d.team),ds=driverStats(YEAR,d.code);
    const s=getSeason(YEAR),pos=standings(YEAR,'driver').find(x=>x.id===d.code).pos;
    const [fn,...ln]=d.name.split(' ');
    this.hero.textContent='';
    this.hero.append(
      h('section',{class:'spotlight is-hero',style:'--team:'+t.color,'aria-label':d.name+' profili'},
        h('span',{class:'sp-num','aria-hidden':'true'},d.num),
        h('span',{class:'sp-word','aria-hidden':'true'},ln.join(' ')||fn),
        h('div',{class:'sp-photo'},imgOr(d.img&&d.img.replace('c_lfill,w_320','c_scale,w_1800/c_crop,g_north,w_1200,h_1300'),{class:'sp-img',alt:d.name+' portresi'},()=>h('span',{class:'sp-fb','aria-hidden':'true'},d.code))),
        h('div',{class:'sp-info'},
          h('span',{class:'scribble sp-script','aria-hidden':'true'},'#'+d.num),
          h('p',{class:'eyebrow'},`#${d.num} · ${d.cc} · ${YEAR}`),
          h('h2',{class:'sp-name',lang:'en'},h('span',null,fn),h('b',null,ln.join(' ')||fn)),
          h('p',{class:'ph-team'},monogram(t,'sm'),t.name,t.car!==DASH?' · '+t.car:''),
          h('div',{class:'sp-pos'},h('small',null,'Şampiyona'),h('b',null,'P'+pos),h('small',null,ds.pts+' puan'))),
        h('dl',{class:'sp-stats'},stat('Start',ds.starts),stat('Galibiyet',ds.wins),stat('Podyum',ds.pods),stat('Puan',ds.pts),stat('Ort. bitiş',ds.avgFin,1),stat('Ort. sıralama',ds.avgGrid,1))));
    countUp(this.hero);
    fitText(this.hero.querySelector('.sp-name b'));
    FX.hero(this.hero);
    body.append(
      h('h3',{class:'sub-h'},'Yarış yarış bitiş',h('small',null,'yüksek çubuk = iyi sonuç')),
      h('div',{class:'form-strip',style:'--team:'+t.color,role:'img','aria-label':'Sezon boyunca yarış sonuçları'},s.races.map(rc=>{
        const x=rc.off?null:rc.results.find(r=>r.code===d.code);
        if(!x)return h('div',{class:'form-col is-off','data-tip':`R${rc.round} ${rc.track.gp}\n${rc.cancelled?'İptal':'Veri yok'}`},h('i',{style:'height:4%'}));
        if(x.dnf)return h('div',{class:'form-col is-dnf','data-tip':`R${rc.round} ${rc.track.gp}\nDNF · ${x.dnfLap}. tur`},h('i'));
        return h('div',{class:'form-col'+(x.pos===1?' is-win':''),'data-tip':`R${rc.round} ${rc.track.gp}\nP${x.pos} · grid ${x.grid} · ${x.points} puan`},h('i',{style:`height:${((21-x.pos)/20*100).toFixed(0)}%`}))})),
      h('h3',{class:'sub-h'},'Pist bazlı performans',h('small',null,'ısı haritası · sıralama / yarış')),
      this.heat(d,s));
  },
  heat(d,s){
    const cell=(v,dnf,off,tip)=>{
      if(off)return h('td',null,h('span',{class:'heat-cell is-off','data-tip':tip},'—'));
      if(dnf)return h('td',null,h('span',{class:'heat-cell is-dnf','data-tip':tip},'DNF'));
      const bg=heatColor(v);return h('td',null,h('span',{class:'heat-cell',style:`background:${bg};color:${inkFor(bg)}`,'data-tip':tip},v));
    };
    const X=rc=>rc.results.find(r=>r.code===d.code),none=rc=>cell(0,false,true,rc.track.gp+' · veri yok');
    const rows=[['Sıralama',rc=>{const x=X(rc);return x&&x.grid!=null?cell(x.grid,false,false,`${rc.track.gp} · sıralama P${x.grid}`):none(rc)}],
      ['Yarış',rc=>{const x=X(rc);return x?cell(x.pos,x.dnf||x.pos==null,false,`${rc.track.gp} · ${x.dnf?'DNF':'P'+x.pos}`):none(rc)}],
      ['Puan',rc=>{const x=X(rc);return x?h('td',{class:'c num',style:'font-size:12px;color:'+(x.points?'var(--c-text)':'var(--c-text-3)')},x.points):none(rc)}]];
    return h('div',null,
      h('div',{class:'table-scroll',tabindex:'0',role:'region','aria-label':'Pist bazlı performans tablosu, yatay kaydırılabilir'},
        h('table',{class:'data-table heat-table'},
          h('caption',{class:'sr-only'},d.name+' pist bazlı sıralama ve yarış sonuçları'),
          h('thead',null,h('tr',null,h('th',{scope:'col'},'Pist'),s.races.map(rc=>h('th',{scope:'col',title:rc.track.gp},rc.track.code)))),
          h('tbody',null,rows.map(([lab,fn])=>h('tr',null,h('th',{scope:'row',style:'position:static;background:none;border:0'},lab),s.races.map(rc=>rc.off?cell(0,false,true,rc.track.gp+(rc.cancelled?' · iptal':' · veri yok')):fn(rc))))))),
      h('div',{class:'heat-legend','aria-hidden':'true'},'P1',h('span',{class:'ramp'}),'P20',h('span',{class:'heat-cell is-dnf',style:'width:34px;height:16px'},'DNF')));
  }
};

/* ---------------- 3 · PİSTLER ---------------- */
const BLANK={grid:null,pos:null,dnf:false,laps:[],stints:[],best:NaN,sectors:[NaN,NaN,NaN],bestSec:[NaN,NaN,NaN],traps:[NaN,NaN,NaN],speed:NaN,pitStops:[]};
const finTxt = r => r.dnf?'DNF':r.pos?'P'+r.pos:DASH;
const FB_NOTE='Duruş süresi bulunmayan pit stoplarda pit şeridi süresi gösterilir.';
/* iki taraf aynı ölçüyle: birinde duruş süresi eksikse ikisi de pit yolu süresiyle karşılaştırılır */
const pitAvg = (A,B) => {const lane=[...A.pits,...B.pits].some(x=>x.fb),f=e=>avg(e.pits.map(x=>lane?x.lane:x.still).filter(v=>v!=null));return{a:f(A),b:f(B),lane}};
const pitTip = (who,p) => `${who} · ${p.lap}. tur\n${p.fb?'Pit şeridi':'Duruş'} ${p.still.toFixed(2)}s`+(!p.fb&&p.lane!=null?` · pit yolu ${p.lane.toFixed(1)}s`:'');
const TRK_NEEDS=()=>({y:YEAR,round:V.tracks.roundOf(V.tracks.S.track)});
const RACE_NEEDS=()=>V.race.S.round?{y:YEAR,round:V.race.S.round}:null;
V.tracks={
  S:{track:null,mode:'driver',A:null,B:null,At:null,Bt:null,q:''},
  mount(root){
    const S_=this.S;
    const opts=()=>S_.mode==='driver'
      ?DRIVERS.map(d=>({value:d.code,label:`${d.code} · ${d.name}`,sub:teamById(d.team).short,color:teamById(d.team).color,keys:d.num+' '+teamById(d.team).name}))
      :TEAMS.map(t=>({value:t.id,label:t.name,sub:t.short,color:t.color}));
    this.cA=combo({label:'Seçim A',labelPrefix:'A',getOptions:opts,value:S_.A,onChange:v=>this.setAB('A',v)});
    this.cB=combo({label:'Seçim B',labelPrefix:'B',getOptions:opts,value:S_.B,onChange:v=>this.setAB('B',v)});
    this.modeSeg=segmented({label:'Karşılaştırma türü',value:'driver',items:[{value:'driver',label:'Pilot'},{value:'team',label:'Takım'}],onChange:m=>{S_.mode=m;this.syncCombos();this.renderCompare()}});
    this.listEl=h('ul',{class:'track-list track-rail','aria-label':'Pistler'});
    this.heroEl=h('div');
    root.append(viewHead('tracks-h','Pist seçici · A vs B','Pistler','Bir pist seçin, iki pilotu veya iki takımı karşılaştırın: tur süresi, sektörler, hız tuzağı, lastik stintleri ve pit stoplar.'),
      h('div',{class:'tracks-layout is-stacked'},
        h('div',{class:'track-aside track-railbox','aria-label':'Pist listesi',role:'region'},
          h('div',{class:'field'},h('label',{class:'field-label',for:'trk-q'},'Pist ara'),h('input',{id:'trk-q',class:'input',type:'search',placeholder:'GP, pist veya ülke…',oninput:e=>{S_.q=e.target.value;this.renderList()}})),
          railNav(this.listEl)),
        h('div',{class:'track-main'},
          panel('trk-hero',{needs:TRK_NEEDS,title:'Pist',sub:'Şema · temel bilgiler',empty:()=>'Bu pist için veri yok',render:b=>this.hero(b)}),
          h('div',{class:'compare-controls'},h('div',{class:'field'},h('span',{class:'field-label',id:'mode-l'},'Mod'),this.modeSeg),this.cA,
            h('button',{type:'button',class:'btn btn-icon btn-ghost','aria-label':'A ile B’yi değiştir',onclick:()=>this.swap()},'⇄'),this.cB),
          h('div',{class:'dash'},
            panel('trk-map',{needs:TRK_NEEDS,title:'Pistte kim nerede hızlı?',sub:'Viraj (V) ve düzlük (D) bazında · en hızlı turlar',empty:'Bu yarış için veri yok',render:b=>this.mapCmp(b)}),
            panel('trk-sum',{needs:TRK_NEEDS,title:'A vs B özet',sub:'Δ = A − B · negatif = A daha hızlı',empty:'Bu yarış için veri yok',render:b=>this.summary(b)}),
            panel('trk-lap',{needs:TRK_NEEDS,title:'Tur süreleri',sub:'1. tur ve pit turları hariç',empty:'Bu yarış için veri yok',render:b=>this.laps(b)}),
            panel('trk-sec',{needs:TRK_NEEDS,title:'Sektör süreleri',sub:'En iyi tur · S1 / S2 / S3',cls:'md-6',empty:'Bu yarış için veri yok',render:b=>this.sectors(b)}),
            panel('trk-spd',{needs:TRK_NEEDS,title:'Hız tuzağı',sub:'En yüksek hız · km/s',cls:'md-6',empty:'Bu yarış için veri yok',render:b=>this.speed(b)}),
            panel('trk-stint',{needs:TRK_NEEDS,title:'Lastik stint şeridi',sub:'Hamur · tur aralığı',empty:'Bu yarış için veri yok',render:b=>this.stints(b)}),
            panel('trk-pit',{needs:TRK_NEEDS,title:'Pit stop süreleri',sub:'Duruş süresi (s)',empty:'Bu yarışta pit stop verisi yok',render:b=>this.pits(b)})))));
  },
  update(param){
    const S_=this.S;
    if(param&&trackById(param))S_.track=param;
    if(!S_.track||!trackById(S_.track))S_.track=getSeason(YEAR).races[lastRound(YEAR)-1].track.id;
    const top=standings(YEAR,'driver').map(o=>o.id),topT=standings(YEAR,'team').map(o=>o.id);
    const fix=(a,b,list)=>{if(!list.includes(a))a=list.find(x=>x!==b);if(!list.includes(b)||b===a)b=list.find(x=>x!==a);return[a,b]};
    [S_.A,S_.B]=fix(S_.A,S_.B,top);[S_.At,S_.Bt]=fix(S_.At,S_.Bt,topT);
    this.renderList();this.syncCombos();
    renderPanel('trk-hero');this.renderCompare();
  },
  roundOf(id){return getSeason(YEAR).races.findIndex(r=>r.track.id===id)+1},
  renderList(){
    const S_=this.S,q=S_.q.trim().toLocaleLowerCase('tr');this.listEl.textContent='';
    const list=TRACKS.filter(t=>!q||(t.gp+' '+t.circuit+' '+t.cc+' '+t.id).toLocaleLowerCase('tr').includes(q));
    if(!list.length){this.listEl.append(h('li',{class:'combo-none'},'Eşleşen pist yok'));return}
    list.forEach(t=>{const rd=this.roundOf(t.id),cx=getSeason(YEAR).races[rd-1].cancelled;
      this.listEl.append(h('li',null,h('button',{type:'button',class:'track-item track-chip','aria-pressed':String(t.id===S_.track),onclick:()=>this.selectTrack(t.id)},
        h('span',{class:'tch-rd num'},'R'+String(rd).padStart(2,'0')),h('b',gpL(t.gp),t.gp),cx?h('small',null,'İPTAL'):null)))});
    const cur=this.listEl.querySelector('[aria-pressed="true"]');if(cur)requestAnimationFrame(()=>centerX(cur));
  },
  selectTrack(id){
    this.S.track=id;silentHash('pistler/'+id);
    this.renderList();
    renderPanel('trk-hero');this.renderCompare();
  },
  syncCombos(){const S_=this.S;this.modeSeg.set(S_.mode);this.cA.setValue(S_.mode==='driver'?S_.A:S_.At);this.cB.setValue(S_.mode==='driver'?S_.B:S_.Bt)},
  setAB(which,v){
    const S_=this.S,k=S_.mode==='driver'?which:which+'t',other=S_.mode==='driver'?(which==='A'?'B':'A'):(which==='A'?'Bt':'At');
    if(S_[other]===v)S_[other]=S_[k];
    S_[k]=v;this.syncCombos();this.renderCompare();
  },
  swap(){const S_=this.S;if(S_.mode==='driver')[S_.A,S_.B]=[S_.B,S_.A];else[S_.At,S_.Bt]=[S_.Bt,S_.At];this.syncCombos();this.renderCompare()},
  renderCompare(){renderPanels(['trk-map','trk-sum','trk-lap','trk-sec','trk-spd','trk-stint','trk-pit'])},
  det(){return getDetail(YEAR,this.roundOf(this.S.track))},
  ent(det,which){
    const S_=this.S;
    if(S_.mode==='driver'){
      const code=which==='A'?S_.A:S_.B,d=drvByCode(code),r=det.rows.find(x=>x.code===code)||{...BLANK,code,team:d.team},t=teamById(r.team||d.team);
      return{label:d.code,name:d.name,color:t.color,img:d.img?d.img.replace('c_lfill,w_320','c_scale,w_760/c_crop,g_north,w_760,h_440'):null,laps:r.laps.map((o,i)=>o&&!o.pit&&i>0?o.t:null),best:r.best,sectors:r.sectors,bestSec:r.bestSec||BLANK.bestSec,traps:r.traps||BLANK.traps,speed:r.speed,
        mini:det.mini&&det.mini.t[code]||null,
        stintRows:[{label:d.code,color:t.color,stints:r.stints,dnfLap:r.dnf?r.dnfLap:null}],pits:r.pitStops.map(p=>({...p,who:d.code})),finish:finTxt(r),grid:r.grid??DASH};
    }
    const id=which==='A'?S_.At:S_.Bt,t=teamById(id),rs=det.rows.filter(x=>x.team===id);
    const laps=det.lapsRef.map((_,i)=>{const v=rs.map(r=>r.laps[i]).filter((o,_k)=>o&&!o.pit&&i>0).map(o=>o.t);return v.length?avg(v):null});
    return{label:t.short,name:t.name,color:t.color,logo:t.logo,laps,best:Math.min(...rs.map(r=>r.best).filter(isFinite)),sectors:[0,1,2].map(k=>avg(rs.map(r=>r.sectors[k]).filter(isFinite))),speed:Math.max(...rs.map(r=>r.speed).filter(isFinite)),
      bestSec:[0,1,2].map(k=>Math.min(...rs.map(r=>r.bestSec[k]).filter(isFinite))),
      mini:(()=>{const m=det.mini&&rs.map(r=>det.mini.t[r.code]).filter(Boolean);return m&&m.length?m[0].map((_,i)=>Math.min(...m.map(x=>x[i]))):null})(),traps:[0,1,2].map(k=>Math.max(...rs.map(r=>r.traps[k]).filter(isFinite))),
      stintRows:rs.map(r=>({label:r.code,color:t.color,stints:r.stints,dnfLap:r.dnf?r.dnfLap:null})),pits:rs.flatMap(r=>r.pitStops.map(p=>({...p,who:r.code}))),
      finish:rs.map(finTxt).join(' / ')||DASH,grid:rs.map(r=>r.grid??DASH).join(' / ')||DASH};
  },
  /* seçili pilotun bu yarışta turu/konum verisi yoksa (erken DNF vb.) yarış sırasına göre verisi olana geç; yarış başına bir kez */
  ensurePair(det){const S_=this.S;if(S_.mode!=='driver'||this._fixed===det)return;this._fixed=det;
    const ok=c=>{const r=det.rows.find(x=>x.code===c);return!!(r&&r.best&&(!det.mini||det.mini.t[c]))},pool=det.rows.map(r=>r.code).filter(ok);
    if(pool.length<2)return;
    if(!ok(S_.A))S_.A=pool.find(c=>c!==S_.B);if(!ok(S_.B))S_.B=pool.find(c=>c!==S_.A);this.syncCombos()},
  pair(){const det=this.det();if(!det)return null;this.ensurePair(det);const A=this.ent(det,'A'),B=this.ent(det,'B');B.plotColor=B.color===A.color?'#d4007a':B.color;A.plotColor=A.color;return{det,A,B}},
  hero(body){
    const t=trackById(this.S.track),rd=this.roundOf(t.id),rc=getSeason(YEAR).races[rd-1],det=getDetail(YEAR,rd);
    body.append(h('div',{class:'track-hero is-big'},
      h('div',{class:'th-map'},det&&det.outline?outlineSVG(det.outline,{label:t.circuit+' pist çizgisi ('+(det.outline.ref||'en hızlı tur')+', OpenF1 konum verisi)',colors:['#8a3ffc','#1f8bd6','#e0602b'],labels:['S1','S2','S3'],cls:'draw',car:true}):trackSVG(t.id,{animate:true,label:t.circuit+' pist şeması (sade, ölçeksiz)'})),
      h('div',{class:'th-info'},
        h('p',{class:'eyebrow'},`${YEAR} · R${String(rd).padStart(2,'0')} · ${fmtDate(rc.date)}${rc.cancelled?' · İPTAL':rc.pending?' · HENÜZ YAPILMADI':''}`),
        h('h3',gpL(t.gp),t.gp+' GP'),h('p',{style:'color:var(--c-text-2)'},t.circuit+' · '+t.cc),
        h('dl',{class:'th-dl'},
          h('div',null,h('dt',null,'Tur'),h('dd',null,t.laps)),
          h('div',null,h('dt',null,'Uzunluk'),h('dd',null,kmTxt(t))),
          h('div',null,h('dt',null,'En hızlı tur'),h('dd',null,det?fmtLap(det.fastest.best):'—')),
          h('div',null,h('dt',null,'Kazanan'),h('dd',null,rc.off?'—':rc.results[0].code))))));
  },
  mapCmp(body){
    const p=this.pair();if(!p)return 'empty';const{det,A,B}=p;
    const NEU='#a19e8c',trapN=['I1 (S1 hız noktası)','I2 (S2 hız noktası)','Hız tuzağı'];
    const traps=h('ul',{class:'trap-list','aria-label':'Hız noktaları'},[0,1,2].map(k=>{const a=A.traps[k],b=B.traps[k],d=a-b;
      return h('li',null,h('span',null,trapN[k]),h('span',{class:'num'},(isFinite(a)?a:DASH)+' / '+(isFinite(b)?b:DASH)+' km/s'),h('span',{class:isFinite(d)?deltaClass(d,false):'delta delta-flat'},isFinite(d)?fmtSigned(d,0,''):DASH))}));
    const chip=(e,tag)=>h('span',{class:'map-chip',style:'--team:'+e.plotColor},h('i'),tag+' · '+e.label);
    if(!(det.mini&&det.outline&&A.mini&&B.mini)){
      body.append(h('p',{class:'note'},det.mini?'Seçilen pilotlardan biri için konum verisi yok.':'Bu yarış için viraj/düzlük verisi yok (OpenF1 konum verisi eksik veya bozuk).'),traps);
      return;
    }
    if(det.mini.src==='q')body.append(h('p',{class:'note'},'Yarışta OpenF1 konum verisi eksik/bozuk: karşılaştırma sıralama seansındaki en hızlı turlarla.'));
    const segs=det.mini.segs,km=det.t.km,L=sum(segs.map(g=>g[3]));
    let nV=0,nD=0;
    const rows=segs.map((g,i)=>{const a=A.mini[i],b=B.mini[i],d=a-b,w=Math.abs(d)<0.005?null:d<0?A:B;
      const kmh=t=>km?g[3]/L*km*1000/t*3.6:NaN;
      return{i,kind:g[0],name:g[0]+(g[0]==='V'?++nV:++nD),a,b,d,w,va:kmh(a),vb:kmh(b)}});
    const tip=r=>`${r.name} · ${r.w?r.w.label+' daha hızlı':'eşit'} (${fmtSigned(r.d)})\n${A.label} ${fmtNum(r.a,3)}s${isFinite(r.va)?' · '+Math.round(r.va)+' km/s':''}\n${B.label} ${fmtNum(r.b,3)}s${isFinite(r.vb)?' · '+Math.round(r.vb)+' km/s':''}`;
    const svg=miniSVG(det.outline,segs,rows.map(r=>r.w?r.w.plotColor:NEU),rows.map(r=>r.name),`${det.t.circuit}: viraj ve düzlük bazında ${A.label} ve ${B.label} karşılaştırması`,rows.map(tip));
    const hot=(i,on)=>{const el=svg.querySelector(`[data-seg="${i}"]`);if(el)el.classList.toggle('is-hot',on)};
    const maxD=Math.max(0.05,...rows.map(r=>Math.abs(r.d)));
    const list=(kind,title)=>{const rs=rows.filter(r=>r.kind===kind),cA=rs.filter(r=>r.w===A).length,cB=rs.filter(r=>r.w===B).length,dt=sum(rs.map(r=>r.d));
      return h('div',{class:'mini-col'},
        h('div',{class:'mini-head'},h('h3',null,title),h('span',{class:'mini-score'},h('b',{style:'color:'+A.plotColor},cA),' – ',h('b',{style:'color:'+B.plotColor},cB)),
          h('span',{class:deltaClass(dt)},fmtSigned(dt))),
        h('ol',{class:'mini-list'},rs.map(r=>h('li',{class:'mini-row',tabindex:'0',style:'--team:'+(r.w?r.w.plotColor:NEU),
            onpointerenter:()=>hot(r.i,true),onpointerleave:()=>hot(r.i,false),onfocus:()=>hot(r.i,true),onblur:()=>hot(r.i,false),
            'data-tip':tip(r)},
          h('b',null,r.name),
          h('span',{class:'num mini-v'},isFinite(r.va)?`${Math.round(r.va)} / ${Math.round(r.vb)}`:fmtNum(r.a,2)+' / '+fmtNum(r.b,2)),
          h('span',{class:'mini-bar'},h('i',{style:`--w:${(Math.abs(r.d)/maxD*50).toFixed(1)}%;--side:${r.d<0?-1:1}`})),
          h('span',{class:deltaClass(r.d)},fmtSigned(r.d))))))};
    body.append(h('div',{class:'cmp-wrap mini-wrap'},
      h('div',{class:'cmp-map'},svg,h('div',{class:'map-legend'},chip(A,'A'),chip(B,'B'),h('span',{class:'map-chip',style:'--team:'+NEU},h('i'),'Eşit'),
        h('span',{class:'map-chip'},h('b',null,'V'),' viraj · ',h('b',null,'D'),' düzlük'))),
      h('div',{class:'cmp-side'},
        h('dl',{class:'kpis'},
          h('div',{class:'kpi'},h('dt',null,`En hızlı tur Δ · ${A.label}–${B.label}`),h('dd',{class:deltaClass(sum(A.mini)-sum(B.mini))},fmtSigned(sum(A.mini)-sum(B.mini))))),
        h('div',{class:'mini-cols'},list('V','Virajlar'),list('D','Düzlükler')),
        traps)),
      h('p',{class:'note'},(det.mini.src==='q'?'Her pilotun sıralamadaki':'Her pilotun yarıştaki')+' en hızlı turu karşılaştırılır. Pist; referans turun hız profiline göre virajlara (belirgin hız düşüşü) ve düzlüklere bölünür. Blok süreleri OpenF1 konum verisinin (~3,7 Hz) pist çizgisine izdüşümünden hesaplanır, yaklaşıktır (±0,05 s). Hız = blok uzunluğu / süre (ortalama). Satıra gelince pistte vurgulanır.'));
  },
  summary(body){
    const p=this.pair();if(!p)return 'empty';const{A,B}=p;
    const card=(e,tag)=>h('div',{class:'compare-panel compare-'+tag.toLowerCase(),style:'--team:'+e.color},
      h('div',{class:'cp-portrait','aria-hidden':'true'},e.img!==undefined?imgOr(e.img,{class:'cp-img'},()=>h('span',{class:'cp-fb'},e.label)):(e.logo?imgOr(e.logo,{class:'cp-logo'},()=>h('span',{class:'cp-fb'},e.label)):h('span',{class:'cp-fb'},e.label))),
      h('div',{class:'cp-id'},h('span',{class:'ab-tag'},tag),h('b',null,e.label),h('span',null,e.name)),
      h('dl',{class:'cp-dl'},h('div',null,h('dt',null,'Bitiş'),h('dd',null,e.finish)),h('div',null,h('dt',null,'Grid'),h('dd',null,e.grid)),
        h('div',null,h('dt',null,'En iyi tur'),h('dd',null,fmtLap(e.best))),h('div',null,h('dt',null,'Hız tuzağı'),h('dd',null,fmtNum(e.speed,1)+' km/s'))));
    const aAvg=avg(A.laps.filter(v=>v!=null)),bAvg=avg(B.laps.filter(v=>v!=null));
    const pa=pitAvg(A,B),aPit=pa.a,bPit=pa.b;
    const row=(l,d,lowerBetter=true,dec=3,u='s')=>h('div',{class:'vs-row'},h('span',null,l),isFinite(d)?h('span',{class:deltaClass(d,lowerBetter)},fmtSigned(d,dec,u)):h('span',{class:'delta delta-flat'},'—'));
    body.append(h('div',{class:'compare-head'},card(A,'A'),
      h('div',{class:'compare-vs','aria-label':'Fark değerleri, A eksi B'},h('div',{class:'vs-head'},'Δ A − B'),
        row('En iyi tur',A.best-B.best),row('Ort. tur',aAvg-bAvg),row('Hız tuzağı',A.speed-B.speed,false,1,' km/s'),row(pa.lane?'Ort. pit yolu':'Ort. pit',aPit-bPit)),
      card(B,'B')));
  },
  laps(body){
    const p=this.pair();if(!p)return 'empty';const{det,A,B}=p;
    const host=h('div');body.append(host,legend([{name:'A · '+A.label,color:A.plotColor},{name:'B · '+B.label,color:B.plotColor,dash:true}]),evLegend(det.ev));
    const pl=e=>[...new Set(e.pits.map(p=>p.lap-1))];
    lineChart(host,{aria:`${A.label} ve ${B.label} tur süresi grafiği`,height:440,lapScale:true,events:evDecor(det.ev),x:det.lapsRef.map((_,i)=>String(i+1)),xTitle:i=>'Tur '+(i+1),
      series:[{key:'A',name:A.label,color:A.plotColor,values:A.laps,width:2.2,pits:pl(A)},{key:'B',name:B.label,color:B.plotColor,values:B.laps,dash:'6 4',width:2.2,pits:pl(B)}],
      yFmt:fmtLapShort,tipFmt:fmtLap,tipExtra:i=>{const a=A.laps[i],b=B.laps[i];
        return [a!=null&&b!=null?'Δ A−B '+fmtSigned(a-b):null,evText(det.ev,i+1,[...A.pits,...B.pits].filter(p=>p.lap===i+1).map(p=>p.who))].filter(Boolean).join('\n')||null}});
  },
  sectors(body){
    const p=this.pair();if(!p)return 'empty';const{A,B}=p;
    ['S1','S2','S3'].forEach((s,k)=>{
      const a=A.sectors[k],b=B.sectors[k],mn=Math.min(a,b)*.985,mx=Math.max(a,b)*1.002,d=a-b;
      body.append(h('div',{class:'sector-group'},
        h('div',{class:'sector-head'},h('span',null,s),h('span',{class:deltaClass(d)},fmtSigned(d))),
        barList([{label:A.label,sub:'A',value:a,color:A.plotColor,tip:`${s} · ${A.label}: ${a.toFixed(3)}s`},{label:B.label,sub:'B',value:b,color:B.plotColor,dash:true,tip:`${s} · ${B.label}: ${b.toFixed(3)}s`}],{fmt:v=>v.toFixed(3)+'s',min:mn,max:mx,label:s+' sektör süreleri'})));
    });
    body.append(h('p',{class:'note'},'Çubuk ölçeği farkı vurgulamak için daraltılmıştır.'));
  },
  speed(body){
    const p=this.pair();if(!p)return 'empty';const{A,B}=p;const d=A.speed-B.speed;
    body.append(h('div',{class:'gauges'},gauge(A.speed,A.plotColor,p.det.vmin,p.det.vmax,'A · '+A.label),gauge(B.speed,B.plotColor,p.det.vmin,p.det.vmax,'B · '+B.label)),
      h('p',{class:'note',style:'text-align:center'},'Fark: ',h('span',{class:deltaClass(d,false)},fmtSigned(d,1,' km/s'))));
  },
  stints(body){
    const p=this.pair();if(!p)return 'empty';const{det,A,B}=p;
    body.append(stintStrip([...A.stintRows.map(r=>({...r,label:'A·'+r.label,color:A.plotColor})),...B.stintRows.map(r=>({...r,label:'B·'+r.label,color:B.plotColor}))],det.t.laps));
  },
  pits(body){
    const p=this.pair();if(!p)return 'empty';const{A,B}=p;
    const rows=[...A.pits.map(x=>({...x,e:A,tag:'A'})),...B.pits.map(x=>({...x,e:B,tag:'B'}))];
    if(!rows.length)return 'empty';
    const pa=pitAvg(A,B),aPit=pa.a,bPit=pa.b,lbl=pa.lane?'ort. pit yolu':'ort. duruş';
    body.append(h('dl',{class:'kpis',style:'margin:0 0 16px'},
        h('div',{class:'kpi'},h('dt',null,'A · '+lbl),h('dd',null,isFinite(aPit)?aPit.toFixed(2)+'s':'—')),
        h('div',{class:'kpi'},h('dt',null,'B · '+lbl),h('dd',null,isFinite(bPit)?bPit.toFixed(2)+'s':'—')),
        h('div',{class:'kpi'},h('dt',null,'Δ A − B'),h('dd',{class:isFinite(aPit-bPit)?deltaClass(aPit-bPit):''},isFinite(aPit-bPit)?fmtSigned(aPit-bPit,2):'—')),
        h('div',{class:'kpi'},h('dt',null,'Toplam pit'),h('dd',null,A.pits.length+' / '+B.pits.length))),
      barList(rows.sort((a,b)=>a.lap-b.lap).map(x=>({label:x.tag+'·'+x.who,sub:'T'+x.lap,value:x.still,color:x.e.plotColor,dash:x.tag==='B',tip:pitTip(x.who,x)})),{fmt:v=>v.toFixed(2)+'s',min:0,max:Math.max(5,...rows.map(r=>r.still)),label:'Pit stop duruş süreleri'}),
      p.det.anyFallback?h('p',{class:'note'},FB_NOTE):'');
  }
};

/* ---------------- 4 · PUAN DURUMU ---------------- */
V.standings={
  S:{kind:'driver',period:0},
  mount(root){
    const S_=this.S;
    this.tabs=segmented({role:'tab',label:'Puan tablosu türü',value:'driver',items:[{value:'driver',label:'Pilotlar',id:'tab-drv',controls:'stand-panel'},{value:'team',label:'Takımlar',id:'tab-team',controls:'stand-panel'}],
      onChange:k=>{S_.kind=k;this.tabpanel.setAttribute('aria-labelledby',k==='driver'?'tab-drv':'tab-team');this.renderAll()}});
    this.periodWrap=h('div',{style:'display:flex;flex-wrap:wrap;gap:10px;align-items:center'},h('span',{class:'field-label'},'Dönem'));
    this.tabpanel=h('div',{class:'dash',id:'stand-panel',role:'tabpanel','aria-labelledby':'tab-drv'},
      panel('st-cum',{title:'Şampiyonanın hikâyesi',sub:'Kümülatif puan · ilk 6 · liderlik değişimleri işaretli',cls:'lg-12 st-story',empty:'Bu dönem için veri yok',render:b=>this.cum(b)}),
      panel('st-per',{title:'Dönem puanları',sub:'Seçili dönemde kazanılan puan',cls:'lg-12 st-big',empty:'Bu dönem için veri yok',render:b=>this.per(b)}),
      panel('st-table',{title:'Puan tablosu',sub:'Dönem sonu itibarıyla',cls:'lg-12 st-big',empty:'Bu dönem için puan verisi yok',render:b=>this.table(b)}));
    root.append(viewHead('standings-h','Şampiyona','Puan Durumu','Tamamlanan yarışlar dört döneme (D1–D4) ayrılır. Tablo, seçilen dönemin sonundaki durumu gösterir.'),
      h('div',{class:'standings-controls'},this.tabs,this.periodWrap),
      this.tabpanel);
  },
  update(){
    if(this._y!==YEAR){
      this._y=YEAR;const S_=this.S,ps=getSeason(YEAR).periods;S_.period=ps.length;
      const old=this.periodWrap.querySelector('.seg');if(old)old.remove();
      this.periodSeg=segmented({label:'Sezon dönemi',value:S_.period,items:ps.map((r,i)=>({value:i+1,label:'D'+(i+1),small:`R${r[0]}–${r[r.length-1]}`})),onChange:p=>{S_.period=p;this.renderAll()}});
      this.periodWrap.append(this.periodSeg);
    }
    this.renderAll();
  },
  renderAll(){renderPanels(['st-table','st-cum','st-per'])},
  table(body){
    const S_=this.S,ps=getSeason(YEAR).periods[S_.period-1],isD=S_.kind==='driver';
    if(!ps)return 'empty';const upto=ps[ps.length-1];
    if(!completedCount(YEAR,upto))return 'empty';
    const st=standings(YEAR,S_.kind,upto);
    const chg=o=>{const d=o.prevPos-o.pos;return d>0?h('span',{class:'chg chg-up','aria-label':d+' sıra yükseldi'},'▲'+d):d<0?h('span',{class:'chg chg-down','aria-label':-d+' sıra düştü'},'▼'+(-d)):h('span',{class:'chg chg-same','aria-label':'değişmedi'},'—')};
    body.append(h('div',{class:'table-scroll',tabindex:'0',role:'region','aria-label':'Puan tablosu, yatay kaydırılabilir'},
      h('table',{class:'data-table'},
        h('caption',{class:'sr-only'},`${YEAR} ${isD?'pilotlar':'takımlar'} puan durumu, D${S_.period} sonu`),
        h('thead',null,h('tr',null,h('th',{scope:'col'},'Poz'),h('th',{scope:'col'},'Δ'),h('th',{scope:'col'},isD?'Pilot':'Takım'),h('th',{scope:'col'},isD?'Takım':'Pilotlar'),h('th',{scope:'col',class:'r'},'Gal.'),h('th',{scope:'col',class:'r'},'Pod.'),h('th',{scope:'col',class:'r'},'Puan'))),
        h('tbody',null,st.map(o=>{
          if(isD){const d=drvByCode(o.id),t=teamById(d.team);
            return h('tr',null,h('td',null,h('span',{class:'pos pos-'+o.pos},o.pos)),h('td',null,chg(o)),
              h('td',null,h('a',{href:'#/pilotlar/'+d.code,class:'cell-driver',style:'--team:'+t.color+';text-decoration:none'},h('span',{class:'stripe'}),h('b',null,d.code),h('span',null,d.name))),
              h('td',{style:'color:var(--c-text-2)'},t.name),h('td',{class:'r num'},o.wins),h('td',{class:'r num'},o.pods),h('td',{class:'r num'},h('b',null,o.pts)))}
          const t=teamById(o.id);
          return h('tr',null,h('td',null,h('span',{class:'pos pos-'+o.pos},o.pos)),h('td',null,chg(o)),
            h('td',null,h('span',{class:'cell-driver',style:'--team:'+t.color},h('span',{class:'stripe'}),h('b',null,t.short),h('span',null,t.name))),
            h('td',{style:'color:var(--c-text-2)'},teamDrivers(t.id).map(d=>d.code).join(' · ')),h('td',{class:'r num'},o.wins),h('td',{class:'r num'},o.pods),h('td',{class:'r num'},h('b',null,o.pts)))})))));
  },
  cum(body){
    const S_=this.S,isD=S_.kind==='driver',p=S_.period,ps=getSeason(YEAR).periods[p-1],sn=getSeason(YEAR);
    if(!ps)return 'empty';
    const top=standings(YEAR,S_.kind,ps[ps.length-1]).slice(0,6);
    const seen={};
    const series=top.map(o=>{const t=isD?teamById(drvByCode(o.id).team):teamById(o.id);const dash=isD&&seen[t.id]?'6 4':null;seen[t.id]=1;
      return{key:o.id,name:isD?o.id:t.short,color:t.color,dash,width:3.2,values:cumulative(YEAR,S_.kind,o.id)}});
    const upto=ps[ps.length-1],end=standings(YEAR,S_.kind,upto),start=ps[0]>1?standings(YEAR,S_.kind,ps[0]-1):null;
    const nm=id=>isD?drvByCode(id).name:teamById(id).name,col=id=>isD?teamById(drvByCode(id).team).color:teamById(id).color;
    // liderlik değişimleri: her yarış sonrası lider
    const ids=end.map(o=>o.id),cums=Object.fromEntries(ids.map(id=>[id,cumulative(YEAR,S_.kind,id)]));
    const marks=[];let lead=null,changes=0;
    sn.races.slice(0,upto).forEach((rc,i)=>{if(rc.off)return;const L=ids.reduce((a,b)=>(cums[b][i]??0)>(cums[a][i]??0)?b:a);
      if(L!==lead){if(lead)changes++;marks.push({i,cls:'ev-lead',label:(isD?L:teamById(L).short),id:L});lead=L}});
    const [p1,p2]=end,per=ids.map(id=>({id,v:(p1&&cums[id][upto-1]||0)-(start?(cums[id][ps[0]-2]||0):0)})).sort((a,b)=>b.v-a.v)[0];
    const climb=start?end.map(o=>({o,d:start.find(x=>x.id===o.id).pos-o.pos})).sort((a,b)=>b.d-a.d)[0]:null;
    const card=(k,big,txt,id)=>h('div',{class:'story-card',style:'--team:'+(id?col(id):'var(--c-ink)')},h('small',null,k),h('b',null,big),h('p',null,txt));
    body.append(h('div',{class:'story'},
      h('div',{class:'story-lead',style:'--team:'+col(p1.id)},
        h('span',{class:'scribble','aria-hidden':'true'},'D'+p+' sonu lider'),
        h('h3',null,...(n=>{const k=isD?n.lastIndexOf(' '):-1;return[h('span',null,k>0?n.slice(0,k):''),h('b',null,k>0?n.slice(k+1):n)]})(nm(p1.id))),
        h('p',null,`${p1.pts} puan · ${p2?`${nm(p2.id)} karşısında ${p1.pts-p2.pts>0?'+'+(p1.pts-p2.pts):'eşit'} puan fark`:''} · ${p1.wins} galibiyet`)),
      h('div',{class:'story-cards'},
        card('Liderlik',changes?changes+' kez el değiştirdi':'Hiç el değiştirmedi',changes?'Grafikteki dikey çizgiler liderin değiştiği yarışlar.':`${nm(p1.id)} sezon boyunca zirvede.`),
        per?card('Dönemin en çok puan alanı',nm(per.id),`D${p} içinde ${per.v} puan topladı.`,per.id):null,
        climb&&climb.d>0?card('En çok yükselen',nm(climb.o.id),`D${p} başından sonuna ${climb.d} sıra yukarı (P${climb.o.pos}).`,climb.o.id):null)));
    const host=h('div',{class:'chart-xl'});body.append(host,legend(series.map(s=>({name:s.name,color:s.color,dash:!!s.dash}))));
    lineChart(host,{aria:'Kümülatif puan grafiği',height:520,events:{bands:[],marks},tipExtra:i=>{const m=marks.find(k=>k.i===i);return m?'Yeni lider: '+nm(m.id):null},x:sn.races.map(r=>r.track.code),xTitle:i=>`R${i+1} · ${sn.races[i].track.gp}`,series,yFmt:v=>Math.round(v),tipFmt:v=>v+' p',tipSort:'desc',yMin:0,ml:64,band:[ps[0]-1,ps[ps.length-1]-1],bandLabel:'D'+p});
  },
  per(body){
    const S_=this.S,isD=S_.kind==='driver',p=S_.period,s=getSeason(YEAR),ps=s.periods[p-1];
    if(!ps)return 'empty';const races=s.races.filter(r=>ps.includes(r.round));if(!races.some(r=>!r.off))return 'empty';
    const ids=isD?DRIVERS.map(d=>d.code):TEAMS.map(t=>t.id);
    const rows=ids.map(id=>({id,v:sum(races.flatMap(rc=>rc.results.filter(x=>(isD?x.code:x.team)===id).map(x=>x.points+(x.spts||0))))})).sort((a,b)=>b.v-a.v).slice(0,10);
    body.append(barList(rows.map(o=>{const t=isD?teamById(drvByCode(o.id).team):teamById(o.id);const lab=isD?o.id:t.short;return{label:lab,value:o.v,color:t.color,tip:`D${p} · ${lab}: ${o.v} puan`}}),{fmt:v=>v+' p',label:'Dönem puanları'}));
  }
};

/* ---------------- 5 · TAKIMLAR ---------------- */
V.teams={
  mount(root){
    root.append(viewHead('teams-h','Takım kadroları','Takımlar','Takım rengi, kod monogramı, araç silueti, pilot kadrosu, teknik ekip ve sezon puan özeti.'),
      panel('teams-grid',{title:'Takım kartları',sub:'Sezon puan sırasına göre',empty:'Takım verisi yok',render:b=>this.grid(b)}));
  },
  update(){renderPanel('teams-grid')},
  grid(body){
    const st=standings(YEAR,'team'),dst=standings(YEAR,'driver');
    body.append(h('div',{class:'team-grid'},st.map(s=>{const t=teamById(s.id);
      return h('article',{class:'team-card is-clickable',style:'--team:'+t.color,'aria-labelledby':'tc-'+t.id,onclick:e=>{if(!e.target.closest('a,button'))this.open(t.id,e.currentTarget)}},
        h('div',{class:'tc-strip','aria-hidden':'true'}),
        h('div',{class:'tc-head'},monogram(t,'lg'),h('div',null,h('h3',{id:'tc-'+t.id,lang:'en'},t.name),h('p',{class:'tc-car'},'Araç · '+t.car)),h('span',{class:'tc-pos','aria-label':'Şampiyona sırası '+s.pos},'P'+s.pos)),
        h('div',{class:'tc-silhouette'},carImg(t,'tc-car-img')),
        h('div',{class:'tc-drivers'},teamDrivers(t.id).map(d=>h('a',{class:'tc-driver',href:'#/pilotlar/'+d.code},face(d,'face tc-face'),h('b',null,d.code),h('span',null,d.name+' · '+dst.find(x=>x.id===d.code).pts+' p')))),
        h('dl',{class:'tc-staff'},h('div',null,h('dt',null,'Takım patronu'),h('dd',null,t.principal)),h('div',null,h('dt',null,'Teknik direktör'),h('dd',null,t.tech))),
        h('dl',{class:'tc-summary'},stat('Puan',s.pts),stat('Galibiyet',s.wins),stat('Podyum',s.pods)),
        h('div',{class:'tc-spark'},sparkline(cumulative(YEAR,'team',t.id),t.color,t.name+' kümülatif puan eğrisi')),
        h('button',{type:'button',class:'btn btn-sm tc-open',onclick:e=>this.open(t.id,e.currentTarget)},'Kadroyu aç →'));
    })));
  },
  open(id,from){
    this.close(true);
    const t=teamById(id),s=standings(YEAR,'team').find(x=>x.id===id),dst=standings(YEAR,'driver');
    const close=()=>this.close();
    const big=u=>u?u.replace('w_320','w_960'):u;
    const person=(role,name,cls)=>h('div',{class:'td-person '+cls},h('span',{class:'td-avatar'},h('span',null,(name&&name!==DASH?name.split(/\s+/).map(w=>w[0]).slice(0,2).join(''):'?'))),
      h('div',null,h('small',null,role),h('b',null,name)));
    const hist=h('div',{class:'tp-hist'},h('p',{class:'note'},'Takım geçmişi yükleniyor…'));
    const page=h('section',{class:'team-page',role:'dialog','aria-modal':'true','aria-labelledby':'td-h',style:'--team:'+t.color,tabindex:'-1',
        onkeydown:e=>{if(e.key==='Escape')close()}},
      h('header',{class:'tp-bar'},monogram(t,'lg'),h('p',{class:'eyebrow'},`${YEAR} · P${s.pos} · ${s.pts} puan · ${t.car}`),
        h('button',{type:'button',class:'btn btn-icon td-close','aria-label':'Kapat',onclick:close},icon('close'))),
      h('div',{class:'tp-hero'},
        h('span',{class:'tp-word','aria-hidden':'true'},t.name),
        h('h2',{id:'td-h',class:'tp-name',lang:'en'},t.name),
        h('div',{class:'tp-car'},h('span',{class:'sc-streak','aria-hidden':'true'}),h('span',{class:'sc-streak s2','aria-hidden':'true'}),
          t.carImg?imgOr(t.carImg.replace('h_224','h_520'),{class:'tp-car-img',alt:t.name+' aracı'},()=>carImg(t,'tp-car-img')):carImg(t,'tp-car-img'))),
      h('div',{class:'tp-drivers'},teamDrivers(t.id).map((d,i)=>{const ds=driverStats(YEAR,d.code),pos=(dst.find(x=>x.id===d.code)||{}).pos;
        const [fn,...ln]=String(d.name).split(' ');
        return h('a',{class:'tp-driver',href:'#/pilotlar/'+d.code,style:'--i:'+i,onclick:()=>this.close(true)},
          h('span',{class:'tp-num','aria-hidden':'true'},d.num),
          h('div',{class:'tp-photo'},imgOr(big(d.img),{class:'tp-img',alt:d.name},()=>h('span',{class:'tp-fb'},d.code))),
          h('div',{class:'tp-dinfo'},h('p',{class:'eyebrow'},`#${d.num} · ${d.cc||''} · P${pos??DASH}`),
            h('h3',{class:'tp-dname'},h('span',null,fn),h('b',null,ln.join(' ')||fn)),
            h('dl',{class:'fc-stats'},stat('Puan',ds.pts),stat('Galibiyet',ds.wins),stat('Podyum',ds.pods))))})),
      h('h3',{class:'td-sub'},'Yönetim'),
      h('div',{class:'td-staff'},person('Takım patronu',t.principal,'is-boss'),person('Teknik direktör',t.tech,'')),
      h('h3',{class:'td-sub'},'Takım tarihi'),hist);
    const dlg=h('div',{class:'td-backdrop tp-backdrop'},page);
    this.dlg=dlg;this.from=from;document.body.append(dlg);document.body.classList.add('no-scroll');
    countUp(dlg);
    loadHistory().then(H=>{hist.textContent='';this.history(hist,H&&H[t.id],t)});
    requestAnimationFrame(()=>{dlg.classList.add('is-open');page.focus()});
  },
  history(box,H,t){
    if(!H||!H.seasons){box.append(h('p',{class:'note'},'Bu takım için geçmiş verisi yok.'));return}
    const maxW=Math.max(1,...H.winners.map(w=>w.n));
    box.append(
      h('dl',{class:'tp-kpis'},h('div',{class:'stat'},h('dt',null,'İlk sezon'),h('dd',null,h('span',{class:'num'},String(H.first)))),stat('Sezon',H.seasons),stat('Galibiyet',H.wins),stat('Podyum',H.podiums),
        stat('Takımlar şamp.',H.titles.length),stat('Pilotlar şamp.',H.dTitles.length)),
      H.names&&H.names.length>1?h('div',{class:'tp-block'},h('h4',null,'Takımın adları'),h('ol',{class:'tp-lineage'},H.names.map((n,i)=>h('li',{style:'--i:'+i,class:i===H.names.length-1?'is-now':''},h('b',null,n.name),h('small',{class:'num'},n.from===n.to?String(n.from):`${n.from}–${n.to}`))))):'',
      H.titles.length?h('div',{class:'tp-block'},h('h4',null,'Takımlar şampiyonlukları'),h('div',{class:'tp-years'},H.titles.map((x,i)=>h('span',{class:'tp-year',style:'--i:'+i,title:x.as},String(x.y),x.as!==t.name&&x.as!==H.names[H.names.length-1].name?h('small',null,x.as):'')))):'',
      H.dTitles.length?h('div',{class:'tp-block'},h('h4',null,'Pilotlar şampiyonları'),h('ul',{class:'tp-champs'},H.dTitles.map(c=>h('li',null,h('b',{class:'num'},c.y),' ',c.name,c.as!==H.names[H.names.length-1].name?h('small',null,' · '+c.as):'')))):'',
      H.winners.length?h('div',{class:'tp-block'},h('h4',null,'Yarış kazanan pilotlar'),h('ol',{class:'tp-winners'},H.winners.slice(0,15).map(w=>
        h('li',null,h('span',{class:'tp-wn'},w.name),h('span',{class:'tp-wbar'},h('i',{style:`width:${w.n/maxW*100}%`})),
          h('b',{class:'num'},w.n),h('small',{class:'num'},w.from===w.to?String(w.from):`${w.from}–${w.to}`))))):h('p',{class:'note'},'Bu kayıt altında yarış galibiyeti yok.'),
      h('details',{class:'tp-block tp-all'},h('summary',null,`Takımda yarışmış tüm pilotlar (${H.drivers.length})`),
        h('div',{class:'tp-names'},H.drivers.map(n=>h('span',null,n)))),
      h('p',{class:'fineprint'},`Kaynak: Jolpica-F1. Takımın önceki adları (aynı fabrika/yarış girişi) dahil: ${H.names.map(n=>n.name).join(' → ')}.`));
    countUp(box);
  },
  close(instant){
    const d=this.dlg;if(!d)return;this.dlg=null;document.body.classList.remove('no-scroll');
    if(instant||reduced())d.remove();else{d.classList.remove('is-open');setTimeout(()=>d.remove(),320)}
    if(!instant&&this.from&&this.from.isConnected)this.from.focus();
  }
};

/* ---------------- 6 · YARIŞ ANALİZİ ---------------- */
V.race={
  S:{round:null,year:null,A:null,B:null,vis:null},
  IDS:['race-results','race-laps','race-cmp','race-stints','race-pits'],
  mount(root){
    const S_=this.S;
    this.cRace=combo({label:'Yarış seç',getOptions:()=>getSeason(YEAR).races.map(rc=>({value:rc.round,label:`R${String(rc.round).padStart(2,'0')} · ${rc.track.gp} GP`,sub:rc.cancelled?'İptal':rc.pending?'Henüz yok':rc.track.code,keys:rc.track.circuit})),value:1,onChange:v=>this.setRound(v,true)});
    this.info=h('div',{class:'race-info',role:'status'});
    const drvOpts=()=>{const rc=getSeason(YEAR).races[(S_.round||1)-1];const codes=rc&&rc.results.length?rc.results.map(r=>r.code):DRIVERS.map(d=>d.code);
      return codes.map(c=>{const d=drvByCode(c),t=teamById(d.team);return{value:d.code,label:`${d.code} · ${d.name}`,sub:t.short,color:t.color,keys:String(d.num)}})};
    this.cA=combo({label:'Pilot A',labelPrefix:'A',getOptions:drvOpts,value:null,onChange:v=>{if(v===S_.B)S_.B=S_.A;S_.A=v;this.cB.setValue(S_.B);renderPanel('race-cmp')}});
    this.cB=combo({label:'Pilot B',labelPrefix:'B',getOptions:drvOpts,value:null,onChange:v=>{if(v===S_.A)S_.A=S_.B;S_.B=v;this.cA.setValue(S_.A);renderPanel('race-cmp')}});
    root.append(viewHead('race-h','Sezon + yarış seçici','Yarış Analizi','Sonuçlar, tüm gridin tur süreleri, iki pilot karşılaştırması, lastik stratejisi, pit stop analizi ve makine öğrenmesi tahmini.'),
      h('div',{class:'race-controls'},this.cRace,
        h('div',{class:'race-nav'},h('button',{type:'button',class:'btn btn-icon','aria-label':'Önceki yarış',onclick:()=>this.step(-1)},icon('left')),h('button',{type:'button',class:'btn btn-icon','aria-label':'Sonraki yarış',onclick:()=>this.step(1)},icon('right'))),
        this.info),
      h('div',{class:'dash'},
        panel('race-results',{needs:RACE_NEEDS,title:'Yarış sonucu',sub:'Klasman · grid · fark',cls:'lg-7',empty:'Bu yarış için veri yok',render:b=>this.results(b)}),
        panel('race-ml',{title:'ML tahmin kartı',sub:'Yarış öncesi tahmin vs gerçek',cls:'lg-5 ml-card',empty:'Bu yarış için veri yok',render:b=>this.ml(b),tools:h('span',{class:'badge-predict'},'TAHMİN')}),
        panel('race-laps',{needs:RACE_NEEDS,title:'Tur süreleri · tüm grid',sub:'Çizgileri seçin · 1. tur ve pit turları hariç',empty:'Bu yarış için veri yok',render:b=>this.laps(b)}),
        panel('race-cmp',{needs:RACE_NEEDS,title:'İki pilot karşılaştırma',sub:'Kümülatif fark · A − B',empty:'Bu yarış için veri yok',render:b=>this.cmp(b)}),
        panel('race-stints',{needs:RACE_NEEDS,title:'Lastik stratejisi · tüm grid',sub:'Bitiş sırasına göre',empty:'Bu yarış için veri yok',render:b=>this.stints(b)}),
        panel('race-pits',{needs:RACE_NEEDS,title:'Pit stop analizi',sub:'Duruş süresi · takım ortalaması',empty:'Bu yarış için veri yok',render:b=>this.pits(b)})));
  },
  update(param){
    const n=getSeason(YEAR).races.length;let r=parseInt(param,10);
    if(!(r>=1&&r<=n))r=this.S.year===YEAR&&this.S.round?this.S.round:lastRound(YEAR);
    this.setRound(r,false);
  },
  step(d){const n=getSeason(YEAR).races.length;this.setRound(clamp(this.S.round+d,1,n),true)},
  setRound(r,silent){
    const S_=this.S;S_.round=r;S_.year=YEAR;S_.vis=null;
    if(silent)silentHash('yaris-analizi/'+r);
    this.cRace.setValue(r);
    const rc=getSeason(YEAR).races[r-1];
    if(rc.results.length>1){S_.A=rc.results[0].code;S_.B=rc.results[1].code;this.cA.setValue(S_.A);this.cB.setValue(S_.B)}
    this.info.textContent='';
    this.info.append(h('b',gpL(rc.track.gp),rc.track.gp+' GP'),h('span',null,rc.track.circuit),h('span',null,fmtDate(rc.date)),h('span',null,rc.track.laps+' tur'),rc.cancelled?h('span',{class:'tag-dnf'},'İPTAL'):rc.pending?h('span',null,'Henüz yapılmadı'):h('span',null,'Kazanan: '+rc.results[0].code));
    this.load();
  },
  load(){renderPanels([...this.IDS,'race-ml'])},
  det(){return getDetail(YEAR,this.S.round)},
  results(body){
    const det=this.det();if(!det)return 'empty';
    body.append(h('div',{class:'table-scroll',tabindex:'0',role:'region','aria-label':'Yarış sonuç tablosu'},
      h('table',{class:'data-table'},h('caption',{class:'sr-only'},det.t.gp+' GP sonuçları'),
        h('thead',null,h('tr',null,['Poz','Pilot','Takım','Grid','+/−','Süre / Fark','Pit','En iyi tur','Puan'].map((c,i)=>h('th',{scope:'col',class:i>=3&&i!==5?'r':null},c)))),
        h('tbody',null,det.rows.map(x=>{const d=drvByCode(x.code),t=teamById(x.team),gain=x.dnf||x.grid==null||x.pos==null?null:x.grid-x.pos;
          return h('tr',null,
            h('td',null,x.dnf?h('span',{class:'tag-dnf'},'DNF'):h('span',{class:'pos pos-'+x.pos},x.pos)),
            h('td',null,h('span',{class:'cell-driver',style:'--team:'+t.color},h('span',{class:'stripe'}),h('b',null,d.code),h('span',null,d.name))),
            h('td',{style:'color:var(--c-text-2)'},t.name),
            h('td',{class:'r num'},x.grid??DASH),
            h('td',{class:'r'},gain==null?h('span',{class:'chg chg-same'},'—'):gain>0?h('span',{class:'chg chg-up'},'▲'+gain):gain<0?h('span',{class:'chg chg-down'},'▼'+(-gain)):h('span',{class:'chg chg-same'},'±0')),
            h('td',{class:'num'},x.gapTxt),
            h('td',{class:'r num'},x.pitStops.length),
            h('td',{class:'r num'},x.code===det.fastest.code?h('span',{class:'fl-pill',title:'Yarışın en hızlı turu'},fmtLap(x.best)):fmtLap(x.best)),
            h('td',{class:'r num'},h('b',null,x.points)))})))));
  },
  laps(body){
    const det=this.det();if(!det)return 'empty';const S_=this.S;
    if(!S_.vis)S_.vis=new Set(det.rows.slice(0,5).map(x=>x.code));
    const seen={};
    const series=det.rows.map(x=>{const t=teamById(x.team);const dash=seen[t.id]?'5 4':null;seen[t.id]=1;
      return{key:x.code,name:x.code,color:t.color,dash,width:1.8,values:x.laps.map((o,i)=>o&&!o.pit&&i>0?o.t:null),pits:x.pitStops.map(p=>p.lap-1),hidden:!S_.vis.has(x.code)}});
    const host=h('div');let chart;
    const chips=h('div',{class:'chip-row',role:'group','aria-label':'Grafikte gösterilecek pilotlar'});
    const sync=()=>{series.forEach(s=>s.hidden=!S_.vis.has(s.key));chips.querySelectorAll('[data-code]').forEach(c=>c.setAttribute('aria-pressed',String(S_.vis.has(c.dataset.code))));chart.redraw()};
    chips.append(
      h('button',{type:'button',class:'chip chip-ctrl',onclick:()=>{S_.vis=new Set(det.rows.slice(0,5).map(x=>x.code));sync()}},'İlk 5'),
      h('button',{type:'button',class:'chip chip-ctrl',onclick:()=>{S_.vis=new Set(det.rows.map(x=>x.code));sync()}},'Tümü'),
      h('button',{type:'button',class:'chip chip-ctrl',onclick:()=>{S_.vis=new Set();sync()}},'Temizle'),
      ...det.rows.map(x=>h('button',{type:'button',class:'chip','data-code':x.code,style:'--team:'+teamById(x.team).color,'aria-pressed':String(S_.vis.has(x.code)),onclick:()=>{S_.vis.has(x.code)?S_.vis.delete(x.code):S_.vis.add(x.code);sync()}},h('i'),x.code)));
    body.append(chips,host,evLegend(det.ev),h('p',{class:'note'},'Aynı takımın ikinci pilotu kesikli çizgiyle gösterilir. Pit turları ve 1. tur çizgide yok (doğal olarak yavaş); pit turu P ile işaretli.'));
    chart=lineChart(host,{aria:'Tüm pilotların tur süresi grafiği',height:500,lapScale:true,events:evDecor(det.ev),
      tipExtra:i=>evText(det.ev,i+1,det.rows.filter(r=>S_.vis.has(r.code)&&r.pitStops.some(p=>p.lap===i+1)).map(r=>r.code)),x:det.lapsRef.map((_,i)=>String(i+1)),xTitle:i=>'Tur '+(i+1),series,yFmt:fmtLapShort,tipFmt:fmtLap,tipSort:'asc',emptyText:'Grafikte gösterilecek pilot seçin'});
  },
  cmp(body){
    const det=this.det();if(!det)return 'empty';const S_=this.S;
    const a=det.rows.find(x=>x.code===S_.A),b=det.rows.find(x=>x.code===S_.B);
    const ca=teamById(a.team).color,cb0=teamById(b.team).color,cb=cb0===ca?'#23251d':cb0;
    let ta=0,tb=0;const gap=det.lapsRef.map((_,i)=>{const la=a.laps[i],lb=b.laps[i];if(!la||!lb)return null;ta+=la.t;tb+=lb.t;return ta-tb});
    const pa=avg(a.pitStops.map(p=>p.still)),pb=avg(b.pitStops.map(p=>p.still));
    const host=h('div');
    body.append(h('div',{class:'cmp-pickers'},this.cA,h('span',{class:'vs-head','aria-hidden':'true',style:'padding-bottom:12px'},'VS'),this.cB),
      h('dl',{class:'kpis',style:'margin:0 0 16px'},
        h('div',{class:'kpi'},h('dt',null,'Bitiş A / B'),h('dd',null,finTxt(a)+' / '+finTxt(b))),
        h('div',{class:'kpi'},h('dt',null,'Δ en iyi tur'),h('dd',{class:deltaClass(a.best-b.best)},fmtSigned(a.best-b.best))),
        h('div',{class:'kpi'},h('dt',null,'Δ hız tuzağı'),h('dd',{class:deltaClass(a.speed-b.speed,false)},fmtSigned(a.speed-b.speed,1,''))),
        h('div',{class:'kpi'},h('dt',null,'Δ ort. pit'),h('dd',{class:isFinite(pa-pb)?deltaClass(pa-pb):''},isFinite(pa-pb)?fmtSigned(pa-pb,2):'—'))),
      host,legend([{name:'Kümülatif fark (negatif = A önde)',color:'#23251d'},{name:'Tur farkı A − B',color:ca,dash:true}]));
    lineChart(host,{aria:`${a.code} ile ${b.code} arasındaki kümülatif süre farkı`,height:320,ml:52,zero:true,events:evDecor(det.ev,{incidents:false}),tipExtra:i=>evText(det.ev,i+1,[a,b].filter(r=>r.pitStops.some(p=>p.lap===i+1)).map(r=>r.code)),x:gap.map((_,i)=>String(i+1)),xTitle:i=>'Tur '+(i+1),
      series:[{key:'g',name:'Kümülatif',color:'#23251d',values:gap,width:2.4},{key:'l',name:'Tur farkı',color:ca,values:det.lapsRef.map((_,i)=>{const la=a.laps[i],lb=b.laps[i];return la&&lb&&!la.pit&&!lb.pit&&i>0?la.t-lb.t:null}),width:1.4,dash:'3 3'}],
      yFmt:v=>(v>0?'+':'')+v.toFixed(1)+'s',tipFmt:v=>fmtSigned(v)});
  },
  stints(body){
    const det=this.det();if(!det)return 'empty';
    body.append(stintStrip(det.rows.map(x=>({label:x.code,color:teamById(x.team).color,stints:x.stints,dnfLap:x.dnf?x.dnfLap:null})),det.t.laps));
  },
  pits(body){
    const det=this.det();if(!det)return 'empty';
    const all=det.rows.flatMap(x=>x.pitStops.map(p=>({...p,code:x.code,team:x.team})));
    if(!all.length)return 'empty';
    const fastest=[...all].sort((a,b)=>a.still-b.still);
    const teamAvg=TEAMS.map(t=>{const v=all.filter(p=>p.team===t.id).map(p=>p.still);return{t,v:v.length?avg(v):null,n:v.length}}).filter(o=>o.v!=null).sort((a,b)=>a.v-b.v);
    body.append(h('dl',{class:'kpis',style:'margin:0 0 16px'},
        h('div',{class:'kpi'},h('dt',null,'Toplam pit'),h('dd',null,h('span',{'data-count':all.length},'0'))),
        h('div',{class:'kpi'},h('dt',null,'En hızlı duruş'),h('dd',null,fastest[0].still.toFixed(2)+'s')),
        h('div',{class:'kpi'},h('dt',null,'Ortalama'),h('dd',null,avg(all.map(p=>p.still)).toFixed(2)+'s')),
        h('div',{class:'kpi'},h('dt',null,'Ort. pit / pilot'),h('dd',null,fmtNum(all.length/det.rows.length,2)))),
      h('div',{class:'two-col'},
        h('div',null,h('h3',{class:'sub-h',style:'margin-top:0'},'En hızlı 10 duruş'),barList(fastest.slice(0,10).map(p=>({label:p.code,sub:'T'+p.lap,value:p.still,color:teamById(p.team).color,tip:pitTip(p.code,p)})),{fmt:v=>v.toFixed(2)+'s',max:Math.max(4,fastest[Math.min(9,fastest.length-1)].still),label:'En hızlı 10 pit stop'})),
        h('div',null,h('h3',{class:'sub-h',style:'margin-top:0'},'Takım ortalaması'),barList(teamAvg.map(o=>({label:o.t.short,sub:o.n+' duruş',value:o.v,color:o.t.color,tip:`${o.t.name}\nOrt. ${o.v.toFixed(2)}s · ${o.n} duruş`})),{fmt:v=>v.toFixed(2)+'s',max:Math.max(...teamAvg.map(o=>o.v)),label:'Takım ortalama pit süreleri'}))),
      det.anyFallback?h('p',{class:'note'},FB_NOTE):null);
  },
  ml(body){
    const pr=predict(YEAR,this.S.round),P=PRED[YEAR];if(!pr)return 'empty';
    const base=baselineMAE(YEAR);
    body.append(h('div',{class:'ml-head'},
        h('div',null,h('p',{class:'ml-model'},'Model · '+(P.model||DASH)),h('p',{class:'ml-model'},'Özellik: '+((P.features||[]).join(' · ')||DASH))),
        h('div',{style:'text-align:right'},h('p',{class:'ml-model'},'MAE'),h('p',{class:'ml-mae'},h('span',{'data-count':pr.mae,'data-dec':2},'0'),h('small',null,'poz.')))),
      h('div',{class:'table-scroll',tabindex:'0',role:'region','aria-label':'Tahmin tablosu, yatay kaydırılabilir'},h('table',{class:'data-table',style:'min-width:340px'},
        h('caption',{class:'sr-only'},'Tahmini sıralama ve gerçek sonuç'),
        h('thead',null,h('tr',null,h('th',{scope:'col'},'Tah.'),h('th',{scope:'col'},'Pilot'),h('th',{scope:'col',class:'r'},'Gerçek'),h('th',{scope:'col',class:'r'},'Hata'))),
        h('tbody',null,pr.rows.slice(0,10).map(o=>{const d=drvByCode(o.code),t=teamById(o.team),err=o.actual?o.pred-o.actual:null;
          return h('tr',null,h('td',null,h('span',{class:'pos'},o.pred)),h('td',null,h('span',{class:'cell-driver',style:'--team:'+t.color},h('span',{class:'stripe'}),h('b',null,d.code),h('span',null,t.short))),
            h('td',{class:'r num'},o.actual?'P'+o.actual:h('span',{class:'tag-dnf'},'DNF')),
            h('td',{class:'r'},err==null?'—':h('span',{class:'delta '+(err===0?'delta-good':Math.abs(err)<=2?'delta-flat':'delta-bad')},err===0?'✓':(err>0?'+':'−')+Math.abs(err))))})))),
      h('p',{class:'note'},`İlk 3 isabeti: ${pr.top3hit}/3 · Sezon ort. MAE ${fmtNum(seasonMAE(YEAR),2)}`),
      h('p',{class:'note'},`Grid tabanlı tahmin MAE: ${fmtNum(base,2)} poz. (başlangıç sırası = tahmin). Model değeri bu farktır.`),
      h('div',{class:'ml-warn',role:'note'},h('b',null,'TAHMİN'),h('span',null,SAMPLE?'Bu kart istatistiksel bir model çıktısıdır ve örnek veriyle üretilmiştir; yarış sonucu yerine kullanılmamalıdır.':'Bu kart, yalnızca o yarıştan önceki sonuçlarla eğitilmiş istatistiksel bir model çıktısıdır; yarış sonucu yerine kullanılmamalıdır.')));
  }
};

/* =========================================================
   Yönlendirici & global kontroller
   ========================================================= */
const mainEl=document.getElementById('main');
function clearFatal(){const f=document.getElementById('fatal');if(f)f.remove();if(currentView)document.getElementById('view-'+currentView).hidden=false}
function showFatal(retry){
  clearFatal();document.querySelectorAll('.view').forEach(v=>v.hidden=true);
  mainEl.prepend(h('div',{id:'fatal',class:'panel',style:'margin:24px auto;max-width:640px'},h('div',{class:'panel-body'},stateError(retry))));
}
async function setYear(y){
  y=+y;if(y===YEAR)return;
  const go=async()=>{
    try{await loadYear(y)}catch(e){
      document.getElementById('season-select').value=String(YEAR);V.home.seasonSeg&&V.home.seasonSeg.set(YEAR);
      showFatal(go);return;
    }
    YEAR=y;applySeason(y);clearFatal();
    document.getElementById('season-select').value=String(y);
    V.tracks.S.track=null;
    if(currentView)V[currentView].update(null);
  };
  return go();
}
/* ---------------- FX · GSAP katmanı (web/vendor/gsap). GSAP yoksa veya reduced-motion'da hepsi no-op ---------------- */
const G=window.gsap,ST=window.ScrollTrigger,SPLIT=window.SplitText;
if(G&&ST)G.registerPlugin(ST,...(SPLIT?[SPLIT]:[]));
const fxOn=()=>!!(G&&ST)&&!reduced();
/* ekran dışındaki sonsuz animasyonları duraklat (.is-off → animation-play-state:paused) */
const offIO='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle('is-off',!e.isIntersecting))):null;
const pauseOffscreen=el=>{if(offIO&&el&&!el._io){el._io=1;offIO.observe(el)}};
const FX={
  st:[],
  /* sayfa geçişi: ekranı süpüren üç eğik şerit (içeriği örtmez, üstünden geçer) */
  sweep(color){
    if(!fxOn())return;
    if(!this.sw){this.sw=h('div',{class:'fx-sweep','aria-hidden':'true'},h('i'),h('i'),h('i'));document.body.append(this.sw)}
    this.sw.style.setProperty('--fx-team',color||'var(--c-ink)');
    G.killTweensOf(this.sw.children);
    G.timeline().set(this.sw,{display:'block'})
      .fromTo(this.sw.children,{xPercent:-120},{xPercent:420,duration:.85,ease:'power2.inOut',stagger:.07})
      .set(this.sw,{display:'none'});
  },
  enter(sec){
    this.st.forEach(t=>t.kill());this.st=[];
    if(!fxOn())return;
    const head=sec.querySelector('.view-head'),title=head&&head.querySelector('.view-title');
    if(title&&SPLIT){
      if(!title._split)title._split=SPLIT.create(title,{type:'chars',mask:'chars'});
      G.fromTo(title._split.chars,{yPercent:115},{yPercent:0,duration:.7,ease:'back.out(1.4)',stagger:.03,overwrite:true});
    }
    if(head)G.fromTo(head.querySelectorAll('.eyebrow,.view-desc'),{y:16,opacity:0},{y:0,opacity:1,duration:.6,stagger:.1,delay:.2,ease:'power3.out',clearProps:'transform,opacity'});
    /* paneller: ekrana girince sırayla (yatay kayma yok: mobilde taşma yapar) */
    const panels=[...sec.querySelectorAll('.panel')];
    G.set(panels,{opacity:0,y:56,scale:.97,transformOrigin:'50% 0'});
    this.st.push(...ST.batch(panels,{start:'top 94%',once:true,
      onEnter:b=>G.to(b,{opacity:1,y:0,scale:1,duration:.8,ease:'power3.out',stagger:.09,overwrite:true,clearProps:'transform,opacity'})}));
    ST.refresh();
  },
  /* pilot hero: portre kaydırmada parallax + imleçle hafif dönüş */
  hero(root){
    if(!fxOn())return;
    const ph=root.querySelector('.sp-photo'),spot=root.querySelector('.spotlight');if(!ph||!spot)return;
    this.st.push(G.to(ph,{yPercent:12,ease:'none',scrollTrigger:{trigger:spot,start:'top top',end:'bottom top',scrub:.6}}).scrollTrigger);
    const rx=G.quickTo(ph,'rotationY',{duration:.6,ease:'power3'}),ry=G.quickTo(ph,'rotationX',{duration:.6,ease:'power3'});
    G.set(ph,{transformPerspective:900});
    spot.addEventListener('pointermove',e=>{const r=spot.getBoundingClientRect();rx(((e.clientX-r.left)/r.width-.5)*10);ry(-((e.clientY-r.top)/r.height-.5)*6)});
    spot.addEventListener('pointerleave',()=>{rx(0);ry(0)});
  },
  /* son yarış bandı: gerçek sonuçlar, sonsuz kayma; üzerine gelince durur */
  ticker(){
    const el=document.getElementById('ticker');if(!el)return;
    const s=getSeason(YEAR),rd=lastRound(YEAR),rc=s.races[rd-1];
    el.textContent='';
    if(!rc||rc.off||!rc.results.length){el.hidden=true;return}
    el.hidden=false;
    const lead=standings(YEAR,'driver')[0];
    const item=(txt,color,strong)=>h('span',{class:'tk-item'},color?h('i',{style:'background:'+color}):null,strong?h('b',null,strong):null,txt);
    const group=hid=>h('div',{class:'tk-group','aria-hidden':hid?'true':null},
      item(`${YEAR} · R${rd} ${rc.track.gp} GP`,null,'SON YARIŞ'),
      ...rc.results.slice(0,10).map(x=>item(x.code+(x.points?' +'+(x.points+(x.spts||0)):''),teamById(x.team).color,'P'+x.order)),
      item(`${lead.id} ${lead.pts} puan`,teamById(drvByCode(lead.id).team).color,'LİDER'));
    const track=h('div',{class:'tk-track'},group(false),group(true));
    el.append(track);
    /* CSS animasyonu (compositor, karede JS yok); hız sabit ~70px/sn */
    requestAnimationFrame(()=>{el.style.setProperty('--tk-dur',Math.max(20,track.firstChild.offsetWidth/70)+'s');el.classList.add('is-run')});
    pauseOffscreen(el);
  }
};
/* kart eğme: pilot / takım / pist kartları imleci izler */
document.addEventListener('pointermove',e=>{
  if(!fxOn()||e.pointerType!=='mouse')return;
  const c=e.target.closest&&e.target.closest('.team-card,.driver-card,.track-chip');if(!c)return;
  if(!c._tilt){G.set(c,{transformPerspective:700});c._tilt=[G.quickTo(c,'rotationY',{duration:.4,ease:'power3'}),G.quickTo(c,'rotationX',{duration:.4,ease:'power3'})];
    c.addEventListener('pointerleave',()=>{c._tilt[0](0);c._tilt[1](0)})}
  const r=c.getBoundingClientRect();c._tilt[0](((e.clientX-r.left)/r.width-.5)*12);c._tilt[1](-((e.clientY-r.top)/r.height-.5)*12);
},{passive:true});
/* animasyonlu imleç: dönen lastik; tıklanabilirde büyür, yazı alanında sistem imleci */
(()=>{
  if(!fxOn()||!matchMedia('(pointer:fine)').matches)return;
  const c=h('div',{class:'fx-cursor','aria-hidden':'true',hidden:''},h('i',null,svgFrom('<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" class="cu-tyre"/><circle cx="16" cy="16" r="9.5" class="cu-band"/><path class="cu-spoke" d="M16 7.5v17M8.6 11.8l14.8 8.4M8.6 20.2l14.8-8.4"/><circle cx="16" cy="16" r="2.4" class="cu-hub"/></svg>')));
  document.body.append(c);document.documentElement.classList.add('has-cursor');
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    c.style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;
    const t=e.target.closest?e.target:document.body;
    c.hidden=!!t.closest('input,textarea,[contenteditable]');
    c.classList.toggle('is-link',!!t.closest('a,button,select,label,[role=tab],[role=button],.is-clickable,.driver-card,.track-chip'));
  },{passive:true});
  addEventListener('pointerdown',()=>c.classList.add('is-down'),{passive:true});
  addEventListener('pointerup',()=>c.classList.remove('is-down'),{passive:true});
  document.documentElement.addEventListener('mouseleave',()=>{c.hidden=true});
})();
let fxRefresh;new ResizeObserver(()=>{clearTimeout(fxRefresh);fxRefresh=setTimeout(()=>ST&&ST.refresh(),200)}).observe(document.getElementById('main'));

function route(){
  if(V.teams.dlg)V.teams.close(true);
  const parts=location.hash.replace(/^#\/?/,'').split('/');
  const name=ROUTES[parts[0]]||'home',param=parts[1]?decodeURIComponent(parts[1]):null;
  const changed=name!==currentView;
  const sec=document.getElementById('view-'+name);
  if(!V[name].mounted){V[name].mount(sec);V[name].mounted=true}
  if(changed){
    document.querySelectorAll('.view').forEach(v=>{v.hidden=v!==sec;v.classList.remove('is-entering')});
    if(!reduced()){void sec.offsetWidth;sec.classList.add('is-entering')}
    document.querySelectorAll('[data-route]').forEach(a=>{if(a.dataset.route===name)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    document.title=TITLES[name]+' · PITWALL';
    const prev=currentView;currentView=name;
    V[name].update(param);
    if(prev)FX.sweep();
    FX.enter(sec);
    if(prev){window.scrollTo(0,0);const hd=sec.querySelector('#'+name+'-h');hd&&hd.focus({preventScroll:true})}
  }else V[name].update(param);
}
document.getElementById('season-select').addEventListener('change',e=>setYear(e.target.value));
addEventListener('hashchange',route);
RM.addEventListener&&RM.addEventListener('change',()=>{if(currentView)V[currentView].update(null)});
if(!location.hash)history.replaceState(null,'','#/ana-sayfa');
async function boot(){
  clearFatal();
  mainEl.prepend(h('div',{id:'fatal',class:'panel',style:'margin:24px auto;max-width:640px'},h('div',{class:'panel-body'},stateLoading())));
  try{
    INDEX=await fetchJSON('data/index.json');
    YEARS=(INDEX.years||[]).slice().sort((a,b)=>b-a);
    if(!YEARS.length)throw new Error('index.json: yıl yok');
    YEAR=YEARS[0];await loadYear(YEAR);
  }catch(e){showFatal(boot);return}
  SAMPLE=INDEX.sample===true;
  document.getElementById('sample-pill').hidden=!SAMPLE;
  if(SAMPLE)document.getElementById('footer-note').textContent='PITWALL bağımsız bir veri bilimi projesidir. Bu sürümde gösterilen veriler ÖRNEK VERİDİR; gerçek sonuçları yansıtmaz.';
  document.getElementById('footer-meta').textContent=[(INDEX.sources||[]).join(' · '),INDEX.generated_at?'güncelleme '+INDEX.generated_at.slice(0,10):''].filter(Boolean).join(' · ');
  const sel=document.getElementById('season-select');YEARS.forEach(y=>sel.append(h('option',{value:y},y)));sel.value=String(YEAR);
  applySeason(YEAR);clearFatal();route();
}
boot();
