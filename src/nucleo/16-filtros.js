/* ---------- filtros das listas ----------
   Cada lista tem um nome ("tela"): a barra de filtros usa data-flt="tela" e data-k="campo";
   o contêiner da lista usa data-flt-lista="tela" e cada linha filtrável usa data-fr.
   A regra de cada tela (FLT_REGRAS) recebe a linha e os valores escolhidos e diz se ela aparece.
   Os valores ficam em FLT (e na sessão do navegador), então continuam valendo quando a tela é redesenhada. */
let FLT={};
try{FLT=JSON.parse(sessionStorage.getItem('pts-filtros')||'{}')||{}}catch(e){FLT={}}
function fltGuardar(){try{sessionStorage.setItem('pts-filtros',JSON.stringify(FLT))}catch(e){}}
const fltV=(t,k)=>(FLT[t]||{})[k]||'';
function fltDef(t,k,v){(FLT[t]=FLT[t]||{})[k]=v;fltGuardar()}
const fltNorm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const em=(lista,v)=>(' '+(lista||'')+' ').includes(' '+v+' ');
const diasAte=d=>d?Math.round((new Date(d+'T12:00:00')-new Date(todayStr()+'T12:00:00'))/86400000):null;
const desdeMeses=m=>{const d=new Date();d.setMonth(d.getMonth()-m);return d.toISOString().slice(0,10)};

/* peças da barra */
function fltBusca(t,ph,id){return `<label class="flt-f flt-q"><span>Buscar</span><input type="search" ${id?`id="${id}"`:''} data-flt="${t}" data-k="q" value="${esc(fltV(t,'q'))}" placeholder="${esc(ph)}"></label>`}
function fltSel(t,k,rot,ops,id){const v=fltV(t,k);
  const op=o=>Array.isArray(o)?`<option value="${esc(o[0])}" ${String(o[0])===v?'selected':''}>${esc(o[1])}</option>`:`<optgroup label="${esc(o.g)}">${o.ops.map(op).join('')}</optgroup>`;
  return `<label class="flt-f"><span>${rot}</span><select ${id?`id="${id}"`:''} data-flt="${t}" data-k="${k}"${v&&k!=='ord'?' class="on"':''}>${ops.map(op).join('')}</select></label>`}
function fltCheck(t,k,rot){return `<label class="flt-ck"><input type="checkbox" data-flt="${t}" data-k="${k}" ${fltV(t,k)?'checked':''}> ${rot}</label>`}
function fltRodape(t){return `<span class="flt-fim"><span class="small muted" data-flt-n="${t}"></span><button type="button" class="btn sm ghost" data-act="flt-limpar" data-tela="${t}" hidden>Limpar filtros</button></span>`}
/* profissionais agrupados por área, para os seletores */
function fltProfs(ids,todos){const u=[...new Set(ids)].map(prof).filter(Boolean);
  return [['',todos],...AREAS.map(a=>({g:a.nome,ops:u.filter(p=>p.area===a.k).sort((x,y)=>x.nome.localeCompare(y.nome)).map(p=>[p.id,p.nome])})).filter(g=>g.ops.length)]}
const fltAreas=todas=>[['',todas],...AREAS.map(a=>[a.k,a.nome])];

/* regras de cada tela: r = dataset da linha, f = valores escolhidos */
const FLT_REGRAS={
  lista(r,f){
    if(f.q&&!r.q.includes(fltNorm(f.q).trim()))return false;
    if(f.st){if(f.st==='andamento'?!['fill','atraso','gov','ready'].includes(r.st2):r.st2!==f.st)return false}
    if(f.resp&&r.resp!==f.resp)return false;
    if(f.prof&&!em(r.eq,f.prof))return false;
    if(f.area&&!em(r.eqa,f.area))return false;
    if(f.and==='pend'&&!(f.area?em(r.pend,f.area):r.pend))return false;
    if(f.and==='conc'&&(f.area?(em(r.pend,f.area)||!em(r.ar,f.area)):!!r.pend||!r.ar))return false;
    if(f.pz){const dp=diasAte(r.prazo),dv=diasAte(r.venc),aberto=['fill','atraso'].includes(r.st2);
      if(f.pz==='venc'&&!(aberto&&dp!=null&&dp<0))return false;
      if(f.pz==='p7'&&!(aberto&&dp!=null&&dp>=0&&dp<=7))return false;
      if(f.pz==='p30'&&!(aberto&&dp!=null&&dp>=0&&dp<=30))return false;
      if(f.pz==='ren'&&r.st2!=='renovar')return false;
      if(f.pz==='ren60'&&!(r.st2==='signed'&&dv!=null&&dv<=60))return false}
    if(f.cri&&!(r.cri>=desdeMeses(+f.cri)))return false;
    if(f.nl&&!(+r.nl>0))return false;
    return true},
  sup(r,f){
    if(r.kind==='prof')return !f.area||r.area===f.area;
    if(f.q&&!r.q.includes(fltNorm(f.q).trim()))return false;
    if(f.prof&&r.pid!==f.prof)return false;
    if(f.area&&r.area!==f.area)return false;
    if(f.tipo&&r.tipo!==f.tipo)return false;
    if(f.pz==='late'&&!r.late)return false;
    if(f.pz==='ok'&&r.late)return false;
    if(f.cob==='nunca'&&+r.cob)return false;
    if(f.cob==='ja'&&!+r.cob)return false;
    return true},
  pedidos(r,f){
    if(f.q&&!r.q.includes(fltNorm(f.q).trim()))return false;
    if(f.st==='atrasado'?!(r.st==='aguardando'&&r.late):f.st&&r.st!==f.st)return false;
    if(f.para&&r.para!==f.para)return false;
    if(f.de&&r.de!==f.de)return false;
    if(f.cri&&!(r.cri>=desdeMeses(+f.cri)))return false;
    return true},
  equipe(r,f){
    if(f.q&&!r.q.includes(fltNorm(f.q).trim()))return false;
    if(f.area&&r.area!==f.area)return false;
    if(f.papel&&r.papel!==f.papel)return false;
    return true}
};
/* ordenação: cada linha traz as chaves (data-o-*) */
const FLT_ORDEM={
  lista:{sit:(a,b)=>a.oSit-b.oSit||(b.oCri>a.oCri?1:-1),nome:(a,b)=>a.oNome.localeCompare(b.oNome),prazo:(a,b)=>(a.oPz||'9')<(b.oPz||'9')?-1:(a.oPz||'9')>(b.oPz||'9')?1:0,novos:(a,b)=>b.oCri>a.oCri?1:-1,antigos:(a,b)=>a.oCri>b.oCri?1:-1}
};
function aplicarFiltros(t){
  const box=document.querySelector(`[data-flt-lista="${t}"]`);if(!box)return;
  const f=FLT[t]||{},regra=FLT_REGRAS[t];
  const rows=[...box.querySelectorAll('[data-fr]')];
  let n=0,tot=0;
  rows.forEach(tr=>{const ok=regra(tr.dataset,f);tr.hidden=!ok;if(tr.dataset.kind!=='prof'){tot++;if(ok)n++}});
  const ord=FLT_ORDEM[t]&&FLT_ORDEM[t][f.ord||'sit'];
  if(ord){const tb=rows[0]?.parentElement;if(tb)rows.slice().sort((a,b)=>ord(a.dataset,b.dataset)).forEach(tr=>tb.appendChild(tr))}
  const ativo=Object.entries(f).some(([k,v])=>v&&k!=='ord');
  box.querySelectorAll('[data-flt-grupo]').forEach(g=>{g.hidden=ativo&&!g.querySelector('[data-fr]:not([hidden])')});
  box.querySelectorAll('[data-flt-vazio]').forEach(v=>{v.hidden=!(ativo&&!n)});
  document.querySelectorAll(`[data-flt-n="${t}"]`).forEach(el=>{el.textContent=ativo?`${n} de ${tot}`:`${tot} ${tot===1?'item':'itens'}`});
  document.querySelectorAll(`[data-act="flt-limpar"][data-tela="${t}"]`).forEach(b=>{b.hidden=!ativo});
  document.querySelectorAll(`[data-flt="${t}"]`).forEach(el=>{if(el.tagName==='SELECT')el.classList.toggle('on',!!el.value&&el.dataset.k!=='ord')});
  document.querySelectorAll(`[data-act="flt-set"][data-tela="${t}"]`).forEach(b=>{const on=!!b.dataset.v&&fltV(t,b.dataset.k)===b.dataset.v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
}
function aplicarTodosFiltros(){document.querySelectorAll('[data-flt-lista]').forEach(el=>aplicarFiltros(el.dataset.fltLista))}
function fltMudou(el){const t=el.dataset.flt;fltDef(t,el.dataset.k,el.type==='checkbox'?(el.checked?'1':''):el.value);aplicarFiltros(t)}
document.addEventListener('input',e=>{const el=e.target;if(el.dataset&&el.dataset.flt&&el.type==='search')fltMudou(el)});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.flt&&el.type!=='search')fltMudou(el)});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act="flt-limpar"],[data-act="flt-set"]');if(!b)return;e.preventDefault();const t=b.dataset.tela;
  if(b.dataset.act==='flt-limpar'){const ord=fltV(t,'ord');FLT[t]=ord?{ord}:{};fltGuardar();render();return}
  // atalho (cartão ou nome): clicar de novo desfaz; valor vazio limpa tudo
  if(!b.dataset.v){FLT[t]={};fltGuardar();render();return}
  fltDef(t,b.dataset.k,fltV(t,b.dataset.k)===b.dataset.v?'':b.dataset.v);render();
  document.querySelector(`[data-flt-lista="${t}"]`)?.scrollIntoView({behavior:'smooth',block:'start'});
});
const fltPessoa=p=>`data-fr data-q="${esc(fltNorm(p.nome+' '+(p.registro||'')))}" data-area="${p.area}" data-papel="${p.papel||'prof'}"`;
