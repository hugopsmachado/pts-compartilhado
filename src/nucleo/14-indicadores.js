/* ---------- painel de indicadores (coordenação e supervisão) ----------
   Tudo é calculado na hora a partir dos PTS que a pessoa pode ver. A supervisão vê só a sua área. */
let indFiltro={meses:6,area:'',prof:''};
const DIA=86400000;
const diasEntre=(a,b)=>(new Date(b)-new Date(a))/DIA;
const media=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
function mediana(xs){if(!xs.length)return null;const v=[...xs].sort((a,b)=>a-b),m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2}
const fmtDias=x=>x==null?'—':(x<1?'menos de 1':String(Math.round(x)));
function dataPTS(x){return x?(x.length<=10?x+'T12:00:00':x):null}
function indicadores(){
  const u=me(),areaFixa=ehSup(u)?u.area:'',area=areaFixa||indFiltro.area;
  const ini=indFiltro.meses?new Date(Date.now()-indFiltro.meses*30.44*DIA).toISOString():'0000';
  const todos=S.pts.filter(p=>podeVer(p,u)&&(!area||p.equipe[area])&&(!indFiltro.prof||naEquipe(p,indFiltro.prof)));
  const periodo=todos.filter(p=>(p.criadoEm||'')>=ini);
  const st=p=>status(p).k;
  const ativos=todos.filter(p=>!p.encerradoEm&&!p.assinadoEm);
  const situacao={
    preenchimento:ativos.filter(p=>st(p)==='fill').length,
    atrasado:ativos.filter(p=>st(p)==='late').length,
    assinaturas:ativos.filter(p=>['gov','ready'].includes(st(p))).length,
    vigentes:todos.filter(p=>p.assinadoEm&&!p.encerradoEm&&st(p)==='signed').length,
    renovar:todos.filter(p=>p.assinadoEm&&!p.encerradoEm&&st(p)==='late').length,
    encerrados:todos.filter(p=>p.encerradoEm).length};
  // tempo da abertura à assinatura da família
  const assinados=todos.filter(p=>p.assinadoEm&&p.criadoEm&&dataPTS(p.assinadoEm)>=ini);
  const tAss=assinados.map(p=>Math.max(0,diasEntre(p.criadoEm,dataPTS(p.assinadoEm))));
  // concluído no prazo: todas as áreas da equipe concluídas até a data do prazo
  const fechados=periodo.filter(p=>{const at=ativas(p);return p.prazo&&at.length&&feitas(p).length===at.length});
  const fimAreas=p=>AREAS.map(a=>p.areas[a.k]?.concluidoEm).filter(Boolean).sort().pop();
  const noPrazo=fechados.filter(p=>(fimAreas(p)||'').slice(0,10)<=p.prazo);
  // tempo médio de cada área e pendências de agora
  const porArea=AREAS.filter(a=>!area||a.k===area).map(a=>{
    const ts=periodo.filter(p=>p.equipe[a.k]&&p.areas[a.k]?.concluidoEm&&p.criadoEm).map(p=>Math.max(0,diasEntre(p.criadoEm,p.areas[a.k].concluidoEm)));
    const pend=ativos.filter(p=>p.equipe[a.k]&&!p.areas[a.k]?.concluidoEm&&!altaDe(p,a.k)).length;
    return {a,media:media(ts),n:ts.length,pend}});
  // PTS abertos por mês
  const nMeses=indFiltro.meses||12,meses=[];
  for(let i=nMeses-1;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const k=d.toISOString().slice(0,7);
    meses.push({k,rot:d.toLocaleDateString('pt-BR',{month:'short'}).replace('.',''),ano:d.getFullYear(),n:todos.filter(p=>(p.criadoEm||'').slice(0,7)===k).length})}
  // atenção agora
  const atencao=todos.filter(p=>!p.encerradoEm&&st(p)==='late').sort((a,b)=>(a.prazo||'')<(b.prazo||'')?-1:1);
  const em30=new Date(Date.now()+30*DIA).toISOString().slice(0,10);
  const renovarLogo=todos.filter(p=>p.assinadoEm&&!p.encerradoEm&&st(p)==='signed'&&status(p).venc<=em30);
  // discussão
  const desde30=new Date(Date.now()-30*DIA).toISOString();
  const msgs=todos.flatMap(p=>(p.mensagens||[]).filter(m=>m.em>=desde30&&!String(m.texto||'').startsWith('Registro automático')));
  // resultados dos objetivos registrados no período (com profissional escolhido, só a área dele)
  const areaRes=area||(indFiltro.prof&&prof(indFiltro.prof)?prof(indFiltro.prof).area:'');
  const resAreas=AREAS.filter(a=>!areaRes||a.k===areaRes).map(a=>{const rs=todos.map(p=>p.equipe[a.k]&&p.areas[a.k]?.resultado).filter(r=>r&&RES[r.v]&&(r.em||'')>=ini);
    return {a,n:rs.length,sim:rs.filter(r=>r.v==='sim').length,parcial:rs.filter(r=>r.v==='parcial').length,nao:rs.filter(r=>r.v==='nao').length}});
  const res={porArea:resAreas,n:resAreas.reduce((s,x)=>s+x.n,0),sim:resAreas.reduce((s,x)=>s+x.sim,0),parcial:resAreas.reduce((s,x)=>s+x.parcial,0),nao:resAreas.reduce((s,x)=>s+x.nao,0)};
  return {res,area,areaFixa,todos,periodo,situacao,tAss,assinados,fechados,noPrazo,porArea,meses,atencao,renovarLogo,
    msgs:msgs.length,autores:new Set(msgs.map(m=>m.autorId)).size};
}
function barrasH(linhas,unidade){
  const max=Math.max(1,...linhas.map(l=>l.v||0));
  return `<div class="ind-barras">${linhas.map(l=>`<div class="ind-linha" title="${esc(l.rot)}: ${l.v==null?'sem dados':esc(l.txt)}"><span class="ind-rot">${esc(l.rot)}</span><span class="ind-trilho">${l.v?`<i style="width:${Math.max(2,100*l.v/max)}%"></i>`:''}</span><span class="ind-val">${l.v==null?'<span class="muted">—</span>':esc(l.txt)}${l.sub?`<span class="ind-sub">${esc(l.sub)}</span>`:''}</span></div>`).join('')}</div>`}
function colunas(meses){
  const max=Math.max(1,...meses.map(m=>m.n));
  return `<div class="ind-cols" style="--n:${meses.length}">${meses.map(m=>`<div class="ind-col" title="${m.rot}/${m.ano}: ${m.n} PTS aberto${m.n===1?'':'s'}"><span class="ind-cv">${m.n||''}</span><span class="ind-cb">${m.n?`<i style="height:${100*m.n/max}%"></i>`:''}</span><span class="ind-cr">${m.rot}</span></div>`).join('')}</div>`}
function vIndicadores(){
  const u=me(),I=indicadores();
  const pct=I.fechados.length?Math.round(100*I.noPrazo.length/I.fechados.length):null;
  const per=indFiltro.meses?`nos últimos ${indFiltro.meses} meses`:'desde o início';
  const linhaPTS=p=>{const s=status(p);return `<tr data-go="pts-${p.id}"><td><a href="#pts-${p.id}"><b>${esc(p.nome)}</b></a><span class="sub">Prontuário ${esc(p.prontuario)}</span></td><td>${esc(prof(p.respId)?.nome||'—')}</td><td>${pill(p)}</td><td class="num">${s.venc?fmtD(s.venc):p.prazo?fmtD(p.prazo):'—'}</td></tr>`};
  return `<div class="pagehead"><div><h1>Indicadores</h1><p>${ehSup(u)?'Supervisão de '+esc(AREA[u.area].nome):'Todas as áreas'}${indFiltro.prof&&prof(indFiltro.prof)?' · PTS com '+esc(prof(indFiltro.prof).nome):''} · calculados na hora a partir dos PTS do site</p></div>
   <div class="row ind-filtros">
    <label class="f" for="ind-per">Período<select id="ind-per">${[[3,'Últimos 3 meses'],[6,'Últimos 6 meses'],[12,'Últimos 12 meses'],[0,'Desde o início']].map(([v,t])=>`<option value="${v}" ${indFiltro.meses===v?'selected':''}>${t}</option>`).join('')}</select></label>
    ${I.areaFixa?'':`<label class="f" for="ind-area">Área<select id="ind-area"><option value="">Todas</option>${AREAS.map(a=>`<option value="${a.k}" ${indFiltro.area===a.k?'selected':''}>${a.nome}</option>`).join('')}</select></label>`}
    ${(()=>{const vis=S.pts.filter(p=>podeVer(p,u)&&(!I.area||p.equipe[I.area]));const ids=vis.flatMap(p=>I.area?[p.equipe[I.area]]:AREAS.map(a=>p.equipe[a.k]));
      return `<label class="f" for="ind-prof">Profissional<select id="ind-prof">${fltProfs(ids,'Todos').map(o=>Array.isArray(o)?`<option value="">${o[1]}</option>`:`<optgroup label="${esc(o.g)}">${o.ops.map(([v,t])=>`<option value="${v}" ${indFiltro.prof===v?'selected':''}>${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></label>`})()}
    <button class="btn primary" data-act="ind-pdf">Relatório (PDF)</button>
    <button class="btn" data-act="ind-csv">Baixar dados (CSV)</button>
   </div></div>
  <div class="stats s5">
   <div class="stat"><span class="v">${fmtDias(mediana(I.tAss))}</span><span class="l">Dias, em mediana, da abertura à assinatura da família</span><span class="small muted">${I.assinados.length} PTS assinados ${per}</span></div>
   <div class="stat ${pct!=null&&pct<70?'alert':''}"><span class="v">${pct==null?'—':pct+'%'}</span><span class="l">Concluídos pela equipe dentro do prazo</span><span class="small muted">${I.noPrazo.length} de ${I.fechados.length} abertos ${per}</span></div>
   <div class="stat"><span class="v">${I.res.n?Math.round(100*I.res.sim/I.res.n)+'%':'—'}</span><span class="l">Das áreas alcançaram os objetivos</span><span class="small muted">${I.res.n?`${I.res.sim} de ${I.res.n} avaliações ${per} · ${I.res.parcial} em parte`:'nenhum resultado registrado '+per}</span></div>
   <div class="stat ${I.situacao.atrasado?'alert':''}"><span class="v">${I.situacao.atrasado}</span><span class="l">Com preenchimento atrasado agora</span></div>
   <div class="stat ${I.situacao.renovar?'alert':''}"><span class="v">${I.situacao.renovar+I.renovarLogo.length}</span><span class="l">A renovar (vencidos ou nos próximos 30 dias)</span></div>
  </div>
  <div class="ind-grid">
   <section class="panel"><div class="panel-h"><h2>Situação dos PTS agora</h2><span class="small muted">${I.todos.length} no total</span></div><div class="panel-b">${barrasH([
     ['Em preenchimento',I.situacao.preenchimento],['Preenchimento atrasado',I.situacao.atrasado],['Aguardando assinaturas',I.situacao.assinaturas],
     ['Assinados e vigentes',I.situacao.vigentes],['Vencidos (renovar)',I.situacao.renovar],['Encerrados (alta)',I.situacao.encerrados]].map(([rot,v])=>({rot,v,txt:String(v)})))}</div></section>
   <section class="panel"><div class="panel-h"><h2>PTS abertos por mês</h2></div><div class="panel-b">${colunas(I.meses)}</div></section>
   <section class="panel"><div class="panel-h"><h2>Tempo de preenchimento por área</h2><span class="small muted">dias, em média, da abertura à conclusão da área, ${per}</span></div><div class="panel-b">${barrasH(I.porArea.map(x=>({rot:x.a.nome,v:x.media==null?null:Math.max(x.media,0.01),txt:fmtDias(x.media)+(x.media!=null&&Math.round(x.media)===1?' dia':' dias'),sub:x.n?`${x.n} PTS`:''})))}</div></section>
   <section class="panel"><div class="panel-h"><h2>Áreas pendentes agora</h2><span class="small muted">PTS em andamento com a área ainda não concluída</span></div><div class="panel-b">${barrasH(I.porArea.map(x=>({rot:x.a.nome,v:x.pend,txt:String(x.pend)})))}</div></section>
  </div>
<section class="panel"><div class="panel-h"><h2>Resultados dos objetivos por área</h2><span class="small muted">% das áreas que alcançaram os objetivos, ${per}</span></div><div class="panel-b">${I.res.n?barrasH(I.res.porArea.filter(x=>x.n).map(x=>({rot:x.a.nome,v:Math.round(100*x.sim/x.n),txt:Math.round(100*x.sim/x.n)+'%',sub:`${x.sim} de ${x.n}`}))):'<div class="empty" style="padding:18px">Nenhum resultado registrado no período. Cada área registra o resultado no PTS assinado, antes da renovação.</div>'}</div></section>
  <section class="panel"><div class="panel-h"><h2>Pedem atenção</h2><span class="small muted">prazo vencido, renovação vencida ou nos próximos 30 dias</span></div>
   ${I.atencao.length+I.renovarLogo.length?`<div class="tbl-wrap"><table><thead><tr><th>Paciente</th><th>Responsável</th><th>Situação</th><th style="width:120px">Prazo / renovação</th></tr></thead><tbody>${[...I.atencao,...I.renovarLogo].map(linhaPTS).join('')}</tbody></table></div>`:'<div class="empty">Nenhum PTS pedindo atenção.</div>'}
  </section>
  <p class="small muted">Discussão nos últimos 30 dias: ${I.msgs} mensage${I.msgs===1?'m':'ns'} de ${I.autores} profissiona${I.autores===1?'l':'is'}. Os indicadores contam só o que foi feito pelo site, a partir da data de implantação.</p>`}
function csvIndicadores(){
  const I=indicadores(),q=v=>{const s=String(v??'');return /[";\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const cab=['prontuario','situacao','aberto_em','prazo','assinado_em','encerrado_em','dias_ate_assinatura',...AREAS.map(a=>'concluido_'+a.k),...AREAS.map(a=>'resultado_'+a.k)];
  const linhas=I.todos.map(p=>[p.prontuario,status(p).t,(p.criadoEm||'').slice(0,10),p.prazo||'',(p.assinadoEm||'').slice(0,10),(p.encerradoEm||'').slice(0,10),
    p.assinadoEm&&p.criadoEm?Math.round(diasEntre(p.criadoEm,dataPTS(p.assinadoEm))):'',...AREAS.map(a=>!p.equipe[a.k]?'nao_se_aplica':(p.areas[a.k]?.concluidoEm||'').slice(0,10)),...AREAS.map(a=>!p.equipe[a.k]?'nao_se_aplica':({sim:'alcancado',parcial:'em_parte',nao:'nao_alcancado'})[p.areas[a.k]?.resultado?.v]||'')]);
  return '﻿'+[cab,...linhas].map(l=>l.map(q).join(';')).join('\n')}
document.addEventListener('change',e=>{
  if(e.target.id==='ind-per'){indFiltro.meses=+e.target.value;render()}
  else if(e.target.id==='ind-area'){indFiltro.area=e.target.value;indFiltro.prof='';render()}
  else if(e.target.id==='ind-prof'){indFiltro.prof=e.target.value;render()}});
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-act=ind-csv]'))return;
  salvarArquivo('indicadores-pts-'+todayStr()+'.csv',new Blob([csvIndicadores()],{type:'text/csv;charset=utf-8'}))});
