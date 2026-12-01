/* ---------- componentes ---------- */
function dots(p){return '<span class="dots">'+AREAS.map(a=>{const pid=p.equipe[a.k];const al=pid&&altaDe(p,a.k);const cls=!pid?'na':al?'alta':(p.areas[a.k]?.concluidoEm?'done':'');const tip=a.nome+': '+(!pid?'não atende':al?'alta em '+fmtD(al.em)+' ('+(prof(pid)?.nome||'')+')':(p.areas[a.k]?.concluidoEm?'concluído':'pendente')+' ('+(prof(pid)?.nome||'')+')');return `<span class="dot a-${a.k} ${cls}" title="${esc(tip)}" aria-label="${esc(tip)}">${a.sigla}</span>`}).join('')+'</span>'}
function pill(p){const s=status(p);return `<span class="pill ${s.k}">${esc(s.t)}</span>`}
function profOptions(area,sel){return `<option value="">Não atende este paciente</option>`+S.profs.filter(p=>p.area===area).map(p=>`<option value="${p.id}" ${p.id===sel?'selected':''}>${esc(p.nome)}</option>`).join('')}

/* ---------- telas ---------- */
function encRow(x,cols){return `<tr class="inline-form"><td colspan="${cols}"><form class="row" id="form-encaminhar" data-id="${x.id}" style="align-items:flex-end"><label class="f" for="enc-para" style="min-width:220px">Encaminhar para<select id="enc-para">${S.profs.filter(p=>p.id!==x.destinoId).map(p=>`<option value="${p.id}">${esc(p.nome)} (${esc(AREA[p.area].nome)})</option>`).join('')}</select></label><label class="f" for="enc-mot" style="flex:1;min-width:200px">Motivo<input type="text" id="enc-mot" placeholder="Ex.: Não atendo este paciente"></label><button class="btn primary" type="submit">Encaminhar</button><button class="btn" type="button" data-act="ped-enc-cancelar">Cancelar</button></form></td></tr>`}
function vPainel(){
  const u=me();
  const cobs=cobrancasPara(u.id);
  const ativos=S.pts.filter(p=>!p.assinadoEm&&!p.encerradoEm);
  const pedMim=pedidosPara(u.id);
  const govPend=GOV()?ativos.filter(p=>status(p).k==='gov'&&govFaltam(p).some(x=>x.profId===u.id)):[];
  const pend=[];ativos.forEach(p=>AREAS.forEach(a=>{if(p.equipe[a.k]===u.id&&!p.areas[a.k]?.concluidoEm&&!altaDe(p,a.k))pend.push({p,a})}));
  const resp=S.pts.filter(p=>p.respId===u.id).sort((a,b)=>({late:0,ready:1,gov:2,fill:3,signed:4,closed:5}[status(a).k])-({late:0,ready:1,gov:2,fill:3,signed:4,closed:5}[status(b).k]));
  const meusPed=S.pedidos.filter(x=>x.solicitanteId===u.id&&(x.status==='aguardando'||diasDesde(x.respondidoEm||x.criadoEm)<=7));
  const naoLid=S.pts.filter(p=>naEquipe(p,u.id)).reduce((n,p)=>n+naoLidas(p),0);
  const atras=pend.filter(({p})=>p.prazo&&p.prazo<todayStr()).length+pedMim.filter(pedAtrasado).length;
  const F=tarFiltro,mostra=(tipo,late)=>!F||F===tipo||(F==='late'&&late);
  let rows='';
  pedMim.filter(x=>mostra('abrir',pedAtrasado(x))).forEach(x=>{const de=prof(x.solicitanteId);const nc=(x.cobrancas||[]).length;
    rows+=`<tr><td><span class="tag t-abrir">Abrir PTS</span></td><td><b>${esc(x.nome)}</b><span class="sub">${x.prontuario?'Prontuário '+esc(x.prontuario):'Sem prontuário'}</span></td><td>Pedido por <span class="chip a-${de?.area}">${esc(de?.nome||'')}</span>${nc?` · <b style="color:var(--late)">cobrado ${nc}x</b>`:''}${x.motivo?`<span class="sub">${esc(x.motivo.length>110?x.motivo.slice(0,110)+'…':x.motivo)}</span>`:''}</td><td class="num" style="${pedAtrasado(x)?'color:var(--late);font-weight:600':''}">${fmtD(x.criadoEm)}<span class="sub">${haDias(x.criadoEm)}</span></td><td class="act"><button class="btn sm" data-act="ped-encaminhar" data-id="${x.id}">Encaminhar</button> <button class="btn sm primary" data-go="novo-${x.id}">Abrir PTS</button></td></tr>`;
    if(encaminhando===x.id)rows+=encRow(x,5)});
  govPend.filter(()=>mostra('ass',false)).forEach(p=>{const t=govSignatarios(p).length,f=govFaltam(p).length;
    rows+=`<tr><td><span class="tag t-ass">Assinar gov.br</span></td><td><b>${esc(p.nome)}</b><span class="sub">Prontuário ${esc(p.prontuario)}</span></td><td>${t-f} de ${t} profissionais já assinaram${cobs.some(c=>c.ptsId===p.id&&c.tipo==='ass')?'<span class="sub" style="color:var(--late);font-weight:600">Cobrado pela supervisão</span>':''}</td><td class="num">${p.prazo?fmtD(p.prazo):'—'}</td><td class="act"><button class="btn sm primary" data-go="ficha-${p.id}">Assinar</button></td></tr>`});
  pend.filter(({p})=>mostra('obj',p.prazo&&p.prazo<todayStr())).forEach(({p,a})=>{const late=p.prazo&&p.prazo<todayStr();
    rows+=`<tr><td><span class="tag t-obj">Preencher objetivos</span></td><td><b>${esc(p.nome)}</b><span class="sub">Prontuário ${esc(p.prontuario)}</span></td><td><span class="chip a-${a.k}">${a.nome}</span><span class="sub">Responsável: ${esc(prof(p.respId)?.nome||'—')}</span>${cobs.some(c=>c.ptsId===p.id&&c.tipo==='obj'&&c.area===a.k)?'<span class="sub" style="color:var(--late);font-weight:600">Cobrado pela supervisão</span>':''}</td><td class="num" style="${late?'color:var(--late);font-weight:600':''}">${p.prazo?fmtD(p.prazo):'—'}${late?'<span class="sub" style="color:var(--late)">prazo vencido</span>':''}</td><td class="act"><button class="btn sm primary" data-go="pts-${p.id}">Preencher</button></td></tr>`});
  const nTar=pedMim.length+govPend.length+pend.length;
  const nVis=(rows.match(/<tr>/g)||[]).length;
  const card=(f,n,l,cls='')=>`<button type="button" class="stat ${cls}${F===f?' on':''}" data-act="tar-filtro" data-f="${f}" aria-pressed="${F===f}" title="${F===f?'Mostrar todas as tarefas':'Mostrar só estas tarefas'}"><span class="v">${n}</span><span class="l">${l}</span></button>`;
  const NOMES={obj:'objetivos a preencher',ass:'assinaturas pendentes',abrir:'pedidos de abertura para você',late:'com prazo vencido ou mais de 7 dias'};
  return `
  <div class="pagehead"><div><h1>Início</h1><p>${esc(u.nome)} · ${esc(AREA[u.area].nome)} · ${esc(u.registro||'')}</p></div></div>
  ${cobs.length?`<div class="callout late"><div><b>${cobs.length===1?'Uma cobrança':cobs.length+' cobranças'} da supervisão.</b><ul style="margin:4px 0 0;padding-left:18px">${cobs.map(c=>{const pc=ptsById(c.ptsId);return `<li>${esc(c.texto)} – <a href="#${c.tipo==='obj'?'pts':'ficha'}-${pc.id}">${esc(pc.nome)}</a> <span class="muted">(${esc(prof(c.deId)?.nome||'Supervisão')}, ${haDias(c.em)})</span></li>`}).join('')}</ul></div></div>`:''}
  <div class="stats">
   ${card('obj',pend.length,'Objetivos a preencher')}
   ${card('ass',govPend.length,'Assinaturas pendentes')}
   ${card('abrir',pedMim.length,'Pedidos de abertura para você')}
   ${card('late',atras,'Com prazo vencido ou mais de 7 dias',atras?'alert':'')}
  </div>
  <section class="panel" id="minhas-tarefas"><div class="panel-h"><h2>Minhas tarefas<span class="cnt">(${F?nVis+' de '+nTar:nTar})</span></h2>${F?`<span class="small">Mostrando só ${NOMES[F]} · <a href="#painel" data-act="tar-filtro" data-f="">Mostrar todas</a></span>`:naoLid?`<span class="small muted">${naoLid} mensage${naoLid>1?'ns':'m'} não lida${naoLid>1?'s':''} nos seus PTS</span>`:''}</div>
   ${nVis?`<div class="tbl-wrap"><table><thead><tr><th style="width:150px">Tarefa</th><th>Paciente</th><th>Detalhe</th><th style="width:120px">Data / prazo</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:`<div class="empty">${F?'Nenhuma tarefa deste tipo.':'Nenhuma tarefa pendente.'}</div>`}
  </section>
  <section class="panel"><div class="panel-h"><h2>PTS sob minha responsabilidade<span class="cnt">(${resp.length})</span></h2><a class="small" href="#lista">Ver todos os PTS</a></div>
   ${resp.length?`<div class="tbl-wrap"><table><thead><tr><th>Paciente</th><th>Áreas</th><th>Situação</th><th>Prazo / renovação</th><th>Mensagens</th></tr></thead><tbody>${resp.map(p=>{const st=status(p);const nl=naoLidas(p);return `<tr data-go="pts-${p.id}"><td><b>${esc(p.nome)}</b><span class="sub">Prontuário ${esc(p.prontuario)} · ${esc(idade(p.nasc))}</span></td><td>${dots(p)}</td><td>${pill(p)}</td><td class="num">${st.venc?'Renovar em '+fmtD(st.venc):(p.prazo?fmtD(p.prazo):'—')}</td><td>${nl?`<span class="badge-new">${nl} nova${nl>1?'s':''}</span>`:'<span class="muted">—</span>'}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="empty">Você não é responsável por nenhum PTS.</div>`}
  </section>
  ${meusPed.length?`<section class="panel"><div class="panel-h"><h2>Meus pedidos de abertura<span class="cnt">(${meusPed.length})</span></h2></div><div class="tbl-wrap"><table><thead><tr><th>Paciente</th><th>Quem deve abrir</th><th>Pedido em</th><th>Cobranças</th><th>Situação</th><th></th></tr></thead><tbody>
   ${meusPed.map(x=>{const para=prof(x.destinoId);const nc=(x.cobrancas||[]).length;return `<tr><td><b>${esc(x.nome)}</b><span class="sub">${x.prontuario?'Prontuário '+esc(x.prontuario):''}</span></td><td>${esc(para?.nome||'—')}<span class="sub">${para?AREA[para.area].nome:''}</span></td><td class="num">${fmtD(x.criadoEm)}<span class="sub">${haDias(x.criadoEm)}</span></td><td class="num">${nc?nc+(nc>1?' vezes':' vez')+'<span class="sub">última '+haDias(x.cobrancas[nc-1])+'</span>':'—'}</td><td>${reqStatus(x)}</td><td class="act">${x.status==='aguardando'?`<button class="btn sm ghost" data-act="ped-cancelar" data-id="${x.id}">Cancelar</button> <button class="btn sm" data-act="ped-copiar" data-id="${x.id}">Copiar mensagem</button> <button class="btn sm primary" data-act="ped-cobrar" data-id="${x.id}">Cobrar</button>`:(x.ptsId?`<a class="btn sm" href="#pts-${x.ptsId}">Ver PTS</a>`:'')}</td></tr>`}).join('')}
  </tbody></table></div></section>`:''}`;
}
function vLista(){
  const u=me(),vis=visiveis(),T='lista',hoje=todayStr();
  const ORD={fill:2,atraso:0,renovar:0.5,ready:1,gov:1.5,signed:3,closed:4};
  const linha=p=>{const st=status(p),nl=naoLidas(p);
    const st2=st.k==='late'?(p.assinadoEm?'renovar':'atraso'):st.k;
    const eqa=AREAS.filter(a=>p.equipe[a.k]).map(a=>a.k);
    const ar=eqa.filter(k=>!altaDe(p,k));
    const pend=p.assinadoEm||p.encerradoEm?[]:ar.filter(k=>!p.areas[k]?.concluidoEm);
    const eq=[p.respId,...eqa.map(k=>p.equipe[k])].filter(Boolean);
    const pz=st.venc&&!p.encerradoEm?st.venc:(!p.assinadoEm&&!p.encerradoEm?p.prazo:'')||'';
    return `<tr data-fr data-go="pts-${p.id}" data-q="${esc(fltNorm(p.nome+' '+p.prontuario+' '+(p.hipotese||'')))}" data-st="${st.k}" data-st2="${st2}" data-resp="${p.respId||''}" data-eq="${[...new Set(eq)].join(' ')}" data-eqa="${eqa.join(' ')}" data-ar="${ar.join(' ')}" data-pend="${pend.join(' ')}" data-prazo="${p.prazo||''}" data-venc="${st.venc||''}" data-cri="${(p.criadoEm||'').slice(0,10)}" data-nl="${nl}" data-o-sit="${ORD[st2]}" data-o-nome="${esc(fltNorm(p.nome.replace(/^\(Exemplo\)\s*/,'')))}" data-o-pz="${pz}" data-o-cri="${p.criadoEm||''}"><td><b>${esc(p.nome)}</b> ${nl?`<span class="badge-new">${nl}</span>`:''}<span class="sub">${esc(p.hipotese||'')}</span></td><td class="num">${esc(p.prontuario)}</td><td>${esc(prof(p.respId)?.nome||'—')}</td><td>${dots(p)}</td><td>${pill(p)}</td><td class="num">${st.venc?'Renovar em '+fmtD(st.venc):(p.prazo?fmtD(p.prazo):'—')}</td></tr>`};
  const resps=vis.map(p=>p.respId),eqs=vis.flatMap(p=>AREAS.map(a=>p.equipe[a.k]));
  return `<div class="pagehead"><div><h1>Projetos terapêuticos</h1><p>${vis.length} PTS${ehSup(u)?' com profissionais de '+esc(AREA[u.area].nome):ehCoord(u)?' cadastrados':' em que você atende'}</p></div></div>
  <section class="panel" data-flt-lista="${T}">
   <div class="flt-bar">
    ${fltBusca(T,'Nome, prontuário ou diagnóstico','flt-q')}
    ${fltSel(T,'st','Situação',[['','Todas'],['andamento','Em andamento (não assinados)'],['fill','Em preenchimento'],['atraso','Preenchimento atrasado'],['gov','Assinaturas gov.br'],['ready',GOV()?'Pronto para o paciente':'Pronto para assinatura'],['signed','Assinado e vigente'],['renovar','Renovar PTS'],['closed','Encerrado (alta)']],'flt-st')}
    ${fltSel(T,'resp','Responsável',fltProfs(resps,'Todos'))}
    ${fltSel(T,'prof','Profissional na equipe',fltProfs(eqs,'Todos'))}
    ${fltSel(T,'area','Área',fltAreas('Todas'))}
    ${fltSel(T,'and','Andamento da área',[['','Qualquer'],['pend','Com objetivos pendentes'],['conc','Objetivos concluídos']])}
    ${fltSel(T,'pz','Prazo',[['','Qualquer'],['venc','Prazo de preenchimento vencido'],['p7','Prazo nos próximos 7 dias'],['p30','Prazo nos próximos 30 dias'],['ren60','Renovação nos próximos 60 dias'],['ren','Renovação vencida']])}
    ${fltSel(T,'cri','Aberto em',[['','Qualquer data'],['1','Último mês'],['3','Últimos 3 meses'],['6','Últimos 6 meses'],['12','Últimos 12 meses']])}
    ${fltSel(T,'ord','Ordenar por',[['','Situação (mais urgentes)'],['prazo','Prazo mais próximo'],['nome','Nome do paciente'],['novos','Abertos mais recentemente'],['antigos','Abertos há mais tempo']])}
    ${fltCheck(T,'nl','Só com mensagens novas')}
    ${fltRodape(T)}
   </div>
   <div class="tbl-wrap"><table><thead><tr><th>Paciente</th><th>Prontuário</th><th>Responsável</th><th>Áreas</th><th>Situação</th><th>Prazo / renovação</th></tr></thead><tbody id="flt-body">
   ${vis.map(linha).join('')||'<tr><td colspan="6" class="muted">Nenhum PTS cadastrado.</td></tr>'}
   </tbody></table><div class="empty" data-flt-vazio hidden>Nenhum PTS com esses filtros.</div></div>
  </section>`;
}
let encaminhando=null;
let tarFiltro='';
let ptsTab={id:null,tab:'objetivos'};
let altaForm=null;
function altaFormHTML(p,k){const pid=p.equipe[k];
  const outrasDoProf=AREAS.some(a=>a.k!==k&&p.equipe[a.k]===pid&&!altaDe(p,a.k));
  const restantes=[...new Set(AREAS.filter(a=>a.k!==k&&p.equipe[a.k]&&!altaDe(p,a.k)).map(a=>p.equipe[a.k]))].filter(id=>id!==pid&&prof(id));
  const ultima=!AREAS.some(a=>a.k!==k&&p.equipe[a.k]&&!altaDe(p,a.k));
  const transf=pid===p.respId&&!outrasDoProf&&!ultima&&restantes.length;
  return `<form class="signpanel" id="form-alta" data-area="${k}" data-pts="${p.id}">
   <h3 style="margin:0">Registrar alta – ${AREA[k].nome}</h3>
   <p class="decl">O paciente deixa de ser atendido por ${esc(prof(pid)?.nome||'')} nesta área. Os objetivos já registrados continuam no PTS e o restante da equipe segue normalmente.</p>
   <div class="fgrid">
    <label class="f c2" for="al-data">Data da alta<input type="date" id="al-data" value="${todayStr()}" max="${todayStr()}"></label>
    <label class="f c4" for="al-mot">Motivo<select id="al-mot">${MOTIVOS_ALTA.map(m=>`<option>${m}</option>`).join('')}</select></label>
    <label class="f c6" for="al-obs">Observação (opcional)<input type="text" id="al-obs" placeholder="Ex.: Orientado a manter acompanhamento na UBS de referência"></label>
    ${transf?`<label class="f c6" for="al-resp">Responsável pelo PTS<select id="al-resp"><option value="">Manter ${esc(prof(pid)?.nome||'')} como responsável</option>${restantes.map(id=>`<option value="${id}">Transferir para ${esc(prof(id).nome)} (${esc(AREA[prof(id).area].nome)})</option>`).join('')}</select><span class="hint">Mesmo com a alta, ${esc(prof(pid)?.nome||'')} continua responsável pelo PTS, a não ser que você escolha transferir.</span></label>`:''}
   </div>
   ${ultima?'<div class="callout info"><div>Esta é a última área em atendimento. Com esta alta, o PTS será <b>encerrado</b>.</div></div>':''}
   <p class="small" id="al-err" style="color:var(--late);font-weight:600;margin:0" hidden></p>
   <div class="row"><button class="btn primary" type="submit">Confirmar alta</button><button class="btn" type="button" data-act="alta-cancelar">Cancelar</button></div>
  </form>`}
function reqStatus(x){if(x.status==='atendido')return `<span class="pill done">PTS aberto</span>`;if(x.status==='recusado')return `<span class="pill late">Recusado</span>`;return `<span class="pill ${pedAtrasado(x)?'late':'wait'}">${diasDesde(x.criadoEm)?'Aguardando '+haDias(x.criadoEm).replace('há ',''):'Pedido hoje'}</span>`}
function reqCard(x,visao){
  const de=prof(x.solicitanteId),para=prof(x.destinoId);const nc=(x.cobrancas||[]).length;
  const acoes=visao==='destino'?(encaminhando===x.id?`<form class="stack" id="form-encaminhar" data-id="${x.id}" style="gap:8px"><label class="f" for="enc-para">Encaminhar para<select id="enc-para">${S.profs.filter(p=>p.id!==x.destinoId).map(p=>`<option value="${p.id}">${esc(p.nome)} (${esc(AREA[p.area].nome)})</option>`).join('')}</select></label><label class="f" for="enc-mot">Motivo<input type="text" id="enc-mot" placeholder="Ex.: Não atendo este paciente"></label><div class="row"><button class="btn primary" type="submit">Encaminhar</button><button class="btn ghost" type="button" data-act="ped-enc-cancelar">Cancelar</button></div></form>`
      :`<div class="row"><button class="btn primary" data-go="novo-${x.id}">Abrir o PTS</button><button class="btn ghost small" data-act="ped-encaminhar" data-id="${x.id}">Não sou eu: encaminhar</button></div>`)
    :x.status==='aguardando'?`<div class="row"><button class="btn" data-act="ped-cobrar" data-id="${x.id}">Cobrar de novo</button><button class="btn ghost small" data-act="ped-copiar" data-id="${x.id}">Copiar mensagem</button><button class="btn ghost small" data-act="ped-cancelar" data-id="${x.id}">Cancelar pedido</button></div>`
    :x.status==='atendido'&&x.ptsId?`<a class="btn" href="#pts-${x.ptsId}">Ver PTS</a>`:(x.resposta?`<p class="small muted" style="margin:0">Resposta: ${esc(x.resposta)}</p>`:'');
  return `<article class="req ${pedAtrasado(x)?'late':''}">
   <div class="spread"><b>${esc(x.nome)}</b>${reqStatus(x)}</div>
   <div class="small muted">${x.prontuario?'Prontuário '+esc(x.prontuario)+' · ':''}${visao==='destino'?`Pedido por <span class="chip a-${de?.area}">${esc(de?.nome||'')}</span>`:`Para <b>${esc(para?.nome||'')}</b> (${esc(para?AREA[para.area].nome:'')})`} · ${haDias(x.criadoEm)}${nc?` · <b style="color:var(--late)">cobrado ${nc}x</b>, última ${haDias(x.cobrancas[nc-1])}`:''}</div>
   ${x.motivo&&visao==='destino'?`<div class="msgq">${esc(x.motivo)}</div>`:''}
   ${acoes}
  </article>`;
}
function vPedir(){
  const u=me();
  return `<div><a href="#painel" class="small">← Voltar</a><div class="eyebrow" style="margin-top:8px">Pedir abertura de PTS</div><h1>Paciente sem PTS</h1><p class="muted" style="margin:4px 0 0">Você atende o paciente, mas não é o responsável pelo PTS? Peça para quem deve abrir. O pedido fica no painel da pessoa até ela abrir, e você pode cobrar de novo quando quiser.</p></div>
  <form id="form-pedido" class="card stack" novalidate>
   <div class="fgrid">
    <label class="f c4" for="pd-nome">Nome do paciente<input type="text" id="pd-nome" required></label>
    <label class="f c2" for="pd-pront">Prontuário<input type="text" id="pd-pront" inputmode="numeric"></label>
    <label class="f c6" for="pd-para">Quem deve abrir o PTS<select id="pd-para">${AREAS.map(a=>{const ps=S.profs.filter(p=>p.area===a.k&&p.id!==u.id);return ps.length?`<optgroup label="${a.nome}">${ps.map(p=>`<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</optgroup>`:''}).join('')}</select></label>
    <label class="f c6" for="pd-mot">Mensagem<textarea id="pd-mot" rows="3">Atendo este paciente na ${esc(AREA[u.area].nome)} e ele ainda não tem PTS aberto.</textarea></label>
   </div>
   <p id="pd-aviso" class="small" style="margin:0;font-weight:700;color:var(--warn)" hidden></p>
   <p id="pd-err" class="small" style="margin:0;font-weight:700;color:var(--late)" hidden></p>
   <div class="row"><button class="btn primary" type="submit">Enviar pedido</button><a class="btn ghost" href="#painel">Cancelar</a></div>
  </form>`;
}
function vPedidos(){
  const ord=[...S.pedidos].sort((a,b)=>(a.status==='aguardando'?0:1)-(b.status==='aguardando'?0:1)||(a.criadoEm<b.criadoEm?-1:1));
  const ag=S.pedidos.filter(x=>x.status==='aguardando'),T='pedidos';
  const podeAbrir=!ehSup(me())&&!ehTI(me());
  return `<div class="spread"><div><div class="eyebrow">Pedidos de abertura</div><h1>Pacientes aguardando PTS</h1><p class="muted" style="margin:4px 0 0">${ag.length} aguardando${ag.filter(pedAtrasado).length?', '+ag.filter(pedAtrasado).length+' há 7 dias ou mais':''}. Visível para toda a equipe e a coordenação.</p></div><button class="btn" data-go="pedir">Pedir abertura de PTS</button></div>
  <section class="panel" data-flt-lista="${T}">
  ${S.pedidos.length?`<div class="flt-bar">
   ${fltBusca(T,'Nome ou prontuário')}
   ${fltSel(T,'st','Situação',[['','Todas'],['aguardando','Aguardando'],['atrasado','Aguardando há 7 dias ou mais'],['atendido','PTS aberto'],['recusado','Recusado']])}
   ${fltSel(T,'para','Quem deve abrir',fltProfs(S.pedidos.map(x=>x.destinoId),'Todos'))}
   ${fltSel(T,'de','Pedido por',fltProfs(S.pedidos.map(x=>x.solicitanteId),'Todos'))}
   ${fltSel(T,'cri','Pedido em',[['','Qualquer data'],['1','Último mês'],['3','Últimos 3 meses'],['6','Últimos 6 meses'],['12','Últimos 12 meses']])}
   ${fltRodape(T)}
  </div>`:''}
  <div class="tbl-wrap"><table><thead><tr><th>Paciente</th><th>Pedido por</th><th>Quem deve abrir</th><th>Pedido em</th><th>Cobranças</th><th>Situação</th></tr></thead><tbody>
  ${ord.map(x=>{const de=prof(x.solicitanteId),para=prof(x.destinoId);return `<tr data-fr data-q="${esc(fltNorm(x.nome+' '+(x.prontuario||'')))}" data-st="${x.status}" data-late="${pedAtrasado(x)?'1':''}" data-para="${x.destinoId||''}" data-de="${x.solicitanteId||''}" data-cri="${(x.criadoEm||'').slice(0,10)}" ${x.ptsId?`data-go="pts-${x.ptsId}" title="Ver o PTS"`:podeAbrir&&x.status==='aguardando'?`data-go="novo-${x.id}" title="Abrir o PTS deste paciente"`:''} style="${x.ptsId||(podeAbrir&&x.status==='aguardando')?'':'cursor:default'}"><td><b>${esc(x.nome)}</b><div class="small muted">${x.prontuario?'Prontuário '+esc(x.prontuario):''}</div></td><td><span class="chip a-${de?.area}">${esc(de?.nome||'—')}</span></td><td>${esc(para?.nome||'—')}</td><td class="num">${fmtD(x.criadoEm)}</td><td class="num">${(x.cobrancas||[]).length||'—'}</td><td>${reqStatus(x)}${podeAbrir&&x.status==='aguardando'?' <span class="small" style="color:var(--accent);font-weight:600;white-space:nowrap">Abrir PTS →</span>':''}</td></tr>`}).join('')||'<tr><td colspan="6" class="muted">Nenhum pedido.</td></tr>'}
  </tbody></table><div class="empty" data-flt-vazio hidden>Nenhum pedido com esses filtros.</div></div></section>`;
}
function vForm(p,ped){
  const novo=!p;
  p=p||{prontuario:ped?.prontuario||'',nome:ped?.nome||'',nasc:'',ensino:'',escolaQual:'',hipotese:'',reab:[],admissao:'',setores:[],respId:S.currentUser,objPaciente:'',prazo:(()=>{const x=new Date();x.setDate(x.getDate()+7);return x.toISOString().slice(0,10)})(),equipe:{fisio:null,fono:null,nutri:null,psico:null,to:null}};
  if(novo){const eu=me();if(!Object.values(p.equipe).some(Boolean))p.equipe[eu.area]=eu.id;if(ped){const so=prof(ped.solicitanteId);if(so)p.equipe[so.area]=so.id}}
  const seg=(name,val)=>`<span class="seg" role="radiogroup"><label><input type="radio" name="${name}" value="sim" ${val==='sim'?'checked':''}>Sim</label><label><input type="radio" name="${name}" value="nao" ${val==='nao'?'checked':''}>Não</label></span>`;
  return `
  <div><a href="${novo?'#painel':'#pts-'+p.id}" class="small">← Voltar</a><div class="eyebrow" style="margin-top:8px">${novo?'Abrir PTS':'Editar dados do PTS'}</div><h1>${novo?'Novo Projeto Terapêutico Singular':esc(p.nome)}</h1></div>
  ${ped?`<div class="callout info"><div><b>Pedido de ${esc(prof(ped.solicitanteId)?.nome||'')}.</b> Ele(a) já foi incluído(a) na equipe. Complete os dados e abra o PTS.</div></div>`:''}
  <form id="form-pts" class="stack" data-id="${novo?'':p.id}" data-ped="${ped?ped.id:''}" novalidate>
   <section class="card stack"><h2>Identificação</h2>
    <div class="fgrid">
     <label class="f c4" for="f-nome">Nome do paciente<input type="text" id="f-nome" name="nome" value="${esc(p.nome)}" required></label>
     <label class="f c2" for="f-pront">Prontuário<input type="text" id="f-pront" name="prontuario" value="${esc(p.prontuario)}" inputmode="numeric"></label>
     <label class="f c2" for="f-nasc">Data de nascimento<input type="date" id="f-nasc" name="nasc" value="${esc(p.nasc)}"></label>
     <div class="f c2"><span style="font-weight:700;font-size:.88rem">Idade</span><span id="f-idade" style="padding:8px 0">${esc(idade(p.nasc))||'<span class="muted">calculada pela data</span>'}</span></div>
     <div class="f c4"><span style="font-weight:700;font-size:.88rem">Frequenta ensino regular</span><span class="seg" role="radiogroup">${[['sim','Sim'],['nao','Não'],['esp','Escola especializada']].map(([v,t])=>`<label><input type="radio" name="ensino" value="${v}" ${p.ensino===v?'checked':''}>${t}</label>`).join('')}</span></div>
     <label class="f c2" for="f-escq">Qual escola especializada<input type="text" id="f-escq" name="escolaQual" value="${esc(p.escolaQual||'')}"></label>
     <label class="f c6" for="f-hip">Hipótese diagnóstica<input type="text" id="f-hip" name="hipotese" value="${esc(p.hipotese)}"></label>
     <fieldset class="f c4 chkset"><legend>Reabilitação</legend><div class="chks">${REAB.map(([k,t])=>`<label><input type="checkbox" name="reab" value="${k}" ${(p.reab||[]).includes(k)?'checked':''}>${t}</label>`).join('')}</div></fieldset>
     <label class="f c2" for="f-adm">Data de admissão no sistema<input type="date" id="f-adm" name="admissao" value="${esc(p.admissao||'')}"></label>
     <fieldset class="f c6 chkset"><legend>Setor médico (em que está inserido ou foi avaliado)</legend><div class="chks">${SETORES.map(([k,t])=>`<label><input type="checkbox" name="setor" value="${k}" ${(p.setores||[]).includes(k)?'checked':''}>${t}</label>`).join('')}</div></fieldset>
     <label class="f c3" for="f-resp">Profissional responsável pelo PTS<select id="f-resp" name="respId">${S.profs.filter(x=>!ehTI(x)).map(x=>`<option value="${x.id}" ${x.id===p.respId?'selected':''}>${esc(x.nome)} (${esc(AREA[x.area].nome)})</option>`).join('')}</select></label>
     <label class="f c3" for="f-prazo">Prazo para a equipe preencher<input type="date" id="f-prazo" name="prazo" value="${esc(p.prazo||'')}"></label>
     <label class="f c6" for="f-obj">Objetivos manifestados pelo paciente / família<span class="hint">O que a família e o paciente trouxeram como queixa e desejo.</span><textarea id="f-obj" name="objPaciente" rows="3">${esc(p.objPaciente)}</textarea></label>
    </div>
   </section>
   <section class="card stack"><div><h2>Equipe que atende o paciente</h2><p class="muted small" style="margin:4px 0 0">Cada profissional escolhido verá o PTS em "Objetivos para você preencher". Falta alguém? Cadastre em <a href="#equipe">Equipe</a>.</p></div>
    <div>${AREAS.map(a=>`<div class="team-row"><label for="f-eq-${a.k}" class="chip a-${a.k}" style="font-size:.9rem">${a.nome}</label><select id="f-eq-${a.k}" name="eq-${a.k}">${profOptions(a.k,p.equipe[a.k])}</select></div>`).join('')}</div>
   </section>
   <p id="form-err" class="small" style="color:var(--late);font-weight:700;margin:0" hidden></p>
   <div class="row"><button class="btn primary" type="submit">${novo?'Abrir PTS e avisar equipe':'Salvar alterações'}</button><a class="btn ghost" href="${novo?'#painel':'#pts-'+p.id}">Cancelar</a></div>
  </form>`;
}

function vPTS(p){
  const u=me(), s=status(p), isResp=p.respId===u.id, travado=!!p.assinadoEm;
  const at=ativas(p), ft=feitas(p);
  let call='';
  if(s.k==='closed')call=`<div class="callout info"><div><b>PTS encerrado em ${fmtD(p.encerradoEm)}.</b> Todas as áreas registraram alta. Para reabrir, desfaça a alta de uma das áreas.</div></div>`;
  else if(s.k==='gov'){const fz=govFaltam(p),eu=fz.some(x=>x.profId===u.id),tot=govSignatarios(p).length;call=`<div class="callout info"><div><b>Objetivos completos. Cada profissional assina o PDF pelo gov.br, quando puder e em qualquer ordem.</b> ${tot-fz.length} de ${tot} assinaram. Faltam: ${fz.map(x=>esc(prof(x.profId)?.nome||'')+(x.profId===u.id?' (você)':'')).join(', ')}.</div><a class="btn ${eu?'primary':''}" href="#ficha-${p.id}">${eu?'Assinar agora':'Ver assinaturas'}</a></div>`}
  else if(s.k==='ready') call=`<div class="callout ready"><div><b>${GOV()?'Todos assinaram pelo gov.br.':'Todas as áreas preencheram.'}</b> ${isResp?'Gere a ficha, explique ao paciente/responsável e registre a assinatura.':'Aguardando o responsável colher a assinatura.'}</div><div class="row"><a class="btn primary" href="#ficha-${p.id}">Ver ficha para impressão</a></div></div>`;
  const rr=resumoResultados(p),txtRes=p.assinadoEm?` <span class="small">Resultados dos objetivos: ${rr.feitos} de ${rr.tot} áreas avaliaram${rr.feitos<rr.tot?'. Cada área registra o seu no próprio cartão, abaixo':''}.</span>`:'';
  if(s.k==='closed'||s.k==='gov'||s.k==='ready');
  else if(s.k==='signed') call=`<div class="callout signed"><div><b>Assinado em ${fmtD(p.assinadoEm)}.</b> Novo PTS previsto para ${fmtD(s.venc)} (12 meses).${s.venc&&s.venc<=new Date(Date.now()+60*86400000).toISOString().slice(0,10)?txtRes:''}</div><div class="row"><a class="btn" href="#ficha-${p.id}">Ver ficha</a></div></div>`;
  else if(s.k==='late'&&p.assinadoEm) call=`<div class="callout late"><div><b>12 meses de tratamento completados em ${fmtD(s.venc)}.</b> Faça um novo PTS para continuidade do tratamento.${txtRes}</div><div class="row"><a class="btn" href="#ficha-${p.id}">Ver ficha anterior</a>${isResp?`<button class="btn primary" data-act="renovar" data-id="${p.id}">Abrir novo PTS</button>`:''}</div></div>`;
  else call=`<div class="callout ${s.k==='late'?'late':'info'}"><div>${p.prazo?(s.k==='late'?'O prazo terminou em ':'Prazo: ')+fmtD(p.prazo)+'.':''} ${at.filter(a=>!p.areas[a.k]?.concluidoEm).map(a=>esc(a.nome)).join(', ')?'Faltam: '+at.filter(a=>!p.areas[a.k]?.concluidoEm).map(a=>esc(a.nome)).join(', ')+'.':''}</div>${isResp?`<button class="btn" data-act="copiar-aviso" data-id="${p.id}">Copiar aviso para a equipe</button>`:''}</div>`;

  const areaCard=a=>{
    const pid=p.equipe[a.k];
    if(!pid) return `<article class="area na a-${a.k}"><div class="area-h"><h3>${a.nome}</h3><span class="small muted">Não atende</span></div><div class="area-b">Esta área não atende o paciente. Na ficha sai como "Não se aplica".</div></article>`;
    const ar=p.areas[a.k]||(p.areas[a.k]=novaArea());
    const podeAlta=pid===u.id||isResp||u.papel==='coord', al=altaDe(p,a.k);
    if(al)return `<article class="area alta a-${a.k}" id="area-${a.k}"><div class="area-h"><div><h3>${a.nome}</h3><div class="small muted">${esc(prof(pid)?.nome||'')}${pid===u.id?' (você)':''}</div></div><span class="pill alta">Alta em ${fmtD(al.em)}</span></div>
     <div class="area-b">${objA(ar)?`<label class="f ob">Objetivos<textarea readonly>${esc(objA(ar))}</textarea></label><label class="f">Orientação familiar<textarea readonly>${esc(ar.orientacao||'')}</textarea></label><label class="f">Marcos de desenvolvimento / funcionalidade<textarea readonly>${esc(ar.marcos||'')}</textarea></label>`:'<p class="small muted" style="margin:0">Objetivos não preenchidos antes da alta.</p>'}</div>
     <div class="area-f"><span class="lock"><b>Motivo da alta:</b> ${esc(al.motivo)}${al.obs?' · '+esc(al.obs):''} · registrada por ${esc(prof(al.porId)?.nome||'')}${pid===p.respId?' · segue como responsável pelo PTS':''}</span>${podeAlta?`<button class="btn" data-act="alta-desfazer" data-area="${a.k}">Desfazer alta</button>`:''}</div>${resultadoHTML(p,a.k)}</article>`;
    const pode=pid===u.id&&!travado, done=!!ar.concluidoEm;
    const ro=!pode||done||(signing&&signing.pts===p.id&&signing.k===a.k);
    const emAss=signing&&signing.pts===p.id&&signing.k===a.k;
    return `<article class="area a-${a.k}" id="area-${a.k}">
     <div class="area-h"><div><h3>${a.nome}</h3><div class="small muted">${esc(prof(pid)?.nome||'')}${pid===u.id?' (você)':''}</div></div>${done?`<span class="pill signed">${GOV()?'Concluído':'Assinado'} ${fmtDT(ar.concluidoEm)}</span>`:`<span class="pill fill">Pendente</span>`}</div>
     <div class="area-b">${anteriorHTML(p,a.k)}
      <label class="f ob" for="t-${a.k}-obj">Objetivos<span class="hint">Resultado que se pretende alcançar, desenvolver ou melhorar.</span><textarea id="t-${a.k}-obj" data-area="${a.k}" data-campo="objetivos" ${ro?'readonly':''} placeholder="${ro?'Ainda não preenchido':'Objetivos desta área'}">${esc(objA(ar))}</textarea></label>
      <label class="f" for="t-${a.k}-ori">Orientação familiar<textarea id="t-${a.k}-ori" data-area="${a.k}" data-campo="orientacao" ${ro?'readonly':''} placeholder="${ro?'Ainda não preenchido':'O que a família deve fazer em casa'}">${esc(ar.orientacao||'')}</textarea></label>
      <label class="f" for="t-${a.k}-mar">Marcos de desenvolvimento / funcionalidade<span class="hint">Etapa observável e alcançável. Um marco por linha.</span><textarea id="t-${a.k}-mar" data-area="${a.k}" data-campo="marcos" ${ro?'readonly':''} placeholder="${ro?'Ainda não preenchido':'Ex.: Subir o degrau do ônibus com apoio'}">${esc(ar.marcos||'')}</textarea></label>
      ${a.k==='fisio'?`<div class="f ob fisio-enc"><div class="row" style="gap:10px 24px">${[['therasuit','Encaminhamento para Therasuit'],['aquatica','Encaminhamento para Fisioterapia Aquática']].map(([c,t])=>`<div class="row" style="gap:10px"><span style="font-weight:600;font-size:12px;color:var(--muted)">${t}</span><span class="seg" role="radiogroup" aria-label="${t}">${['sim','nao'].map(v=>`<label><input type="radio" name="${c}-${p.id}" value="${v}" data-area="fisio" data-campo="${c}" ${fisioSN(p,c)===v?'checked':''} ${ro?'disabled':''}>${v==='sim'?'Sim':'Não'}</label>`).join('')}</span></div>`).join('')}</div></div>`:''}
     </div>
     ${!GOV()&&done&&ar.assinatura?`<div class="area-f" style="justify-content:flex-start"><div class="sigline">${sigMini(ar.assinatura)}<span>${esc(sigStamp(ar.assinatura))}</span></div></div>`:''}
     ${emAss?signPanel(p,a.k):`<div class="area-f"><span class="lock" id="st-${a.k}">${pode?(done?(GOV()?'Concluído. Para editar, reabra'+(govIniciado(p)?' (as assinaturas gov.br serão reiniciadas).':'.'):'Assinado. Para editar, reabra (a assinatura será anulada).'):(ar.atualizadoEm?'Rascunho salvo '+fmtDT(ar.atualizadoEm):'Salva automaticamente enquanto você digita.')):(travado?'PTS assinado: objetivos travados.':'Só '+esc(prof(pid)?.nome||'')+' pode editar esta área.')}</span>
      ${pode?(done?`<button class="btn" data-act="reabrir" data-area="${a.k}">Reabrir para editar</button>`:(GOV()?`<button class="btn primary" data-act="concluir" data-area="${a.k}">Concluir minha parte</button>`:`<button class="btn primary" data-act="abrir-assinar" data-area="${a.k}">Concluir e assinar</button>`)):''}${btnCobrar(p,a.k,pid,done)}</div>`}
     ${resultadoHTML(p,a.k)}
     ${trocaForm&&trocaForm.pts===p.id&&trocaForm.k===a.k?trocaFormHTML(p,a.k):altaForm&&altaForm.pts===p.id&&altaForm.k===a.k?altaFormHTML(p,a.k):((podeAlta||podeTrocar(p,a.k,u))&&!emAss?`<div class="area-alt">${podeTrocar(p,a.k,u)?`<button class="btn ghost sm" data-act="troca-abrir" data-area="${a.k}">Trocar profissional</button>`:''}${podeAlta?`<button class="btn ghost sm" data-act="alta-abrir" data-area="${a.k}">Registrar alta desta área</button>`:''}</div>`:'')}
    </article>`;
  };
  const podeFalar=naEquipe(p,u.id)||ehCoord(u)||(ehSup(u)&&!!p.equipe[u.area]);
  if(ptsTab.id!==p.id)ptsTab={id:p.id,tab:'objetivos'};
  const tab=ptsTab.tab, nl=naoLidas(p);
  const msgs=p.mensagens.map(m=>{const au=prof(m.autorId);return `<div class="msg ${m.autorId===u.id?'mine':''}"><div class="meta">${avatarHTML(au,'lt')}<b>${esc(au?.nome||'Profissional removido')}</b>${au?`<span class="chip a-${au.area}">${AREA[au.area].nome}</span>`:''}<span>${fmtD(m.em)} ${fmtDT(m.em).split(' às ')[1]}</span></div><p>${esc(m.texto)}</p></div>`}).join('');
  if(tab==='discussao')setTimeout(()=>{marcarLido(p);const b=$('#msgs');if(b)b.scrollTop=b.scrollHeight},0);
  const sn=v=>v==='sim'?'Sim':v==='nao'?'Não':'—';
  let pane='';
  if(tab==='objetivos')pane=`<div class="obj-grid"><div class="stack">${AREAS.map(areaCard).join('')}</div><aside class="obj-side" aria-label="Caso e equipe">${casoPanel(p)}${equipeMini(p)}</aside></div>`;
  else if(tab==='discussao')pane=`<section class="panel chat"><div class="panel-h"><h2>Discussão do caso</h2><span class="small muted">${p.mensagens.length} mensage${p.mensagens.length===1?'m':'ns'}</span></div>
     <div class="msgs" id="msgs">${msgs||'<div class="empty">Nenhuma mensagem. Use este espaço para alinhar condutas com a equipe.</div>'}</div>
     ${podeFalar?`<form class="composer" id="form-msg" data-id="${p.id}"><label class="f" for="msg-txt">Nova mensagem para a equipe<textarea id="msg-txt" placeholder="Ex.: A família relatou piora do sono…"></textarea></label><div class="row" style="justify-content:space-between"><span class="small muted">Enter envia · Shift+Enter quebra linha</span><button class="btn primary" type="submit">Enviar</button></div></form>`:`<div class="composer small muted">Só a equipe deste PTS pode escrever aqui.</div>`}
    </section>`;
  else if(tab==='diag')pane=vDiag(p);
  else if(tab==='plano')pane=vPlano(p);
  else if(tab==='dados')pane=`<section class="panel"><div class="panel-h"><h2>Dados do PTS</h2>${isResp&&!travado?`<a class="btn sm" href="#editar-${p.id}">Editar</a>`:''}</div><div class="panel-b"><dl class="dl">
      <div class="wide"><dt>Hipótese diagnóstica</dt><dd>${esc(p.hipotese)||'—'}</dd></div>
      <div class="wide"><dt>Objetivos manifestados pelo paciente</dt><dd>${esc(p.objPaciente)||'—'}</dd></div>
      <div><dt>Frequenta ensino regular</dt><dd>${esc(escolaTxt(p))}</dd></div>
      <div><dt>Reabilitação</dt><dd>${esc(listaTxt(REAB,p.reab))||'—'}</dd></div>
      <div><dt>Admissão no sistema</dt><dd class="num">${fmtD(p.admissao)||'—'}</dd></div>
      <div class="wide"><dt>Setor médico</dt><dd>${esc(listaTxt(SETORES,p.setores))||'—'}</dd></div>
      <div><dt>Encaminhamento para Therasuit</dt><dd>${sn(fisioSN(p,'therasuit'))}</dd></div>
      <div><dt>Encaminhamento para Fisioterapia Aquática</dt><dd>${sn(fisioSN(p,'aquatica'))}</dd></div>
      <div><dt>Aberto em</dt><dd class="num">${fmtD(p.criadoEm)}</dd></div>
      <div><dt>Prazo de preenchimento</dt><dd class="num">${fmtD(p.prazo)||'—'}</dd></div>
      <div><dt>Responsável</dt><dd>${esc(prof(p.respId)?.nome||'—')}</dd></div>
    </dl></div></section>
    ${(isResp||u.papel==='coord')&&!p.encerradoEm?`<section class="panel"><div class="panel-h"><h2>Transferir responsabilidade</h2></div><form class="panel-b row" id="form-transf" data-pts="${p.id}" style="align-items:flex-end"><label class="f" for="tr-resp" style="min-width:260px;flex:1">Novo responsável pelo PTS<select id="tr-resp">${(()=>{const eq=[...new Set(AREAS.filter(a=>p.equipe[a.k]&&!altaDe(p,a.k)).map(a=>p.equipe[a.k]))].filter(id=>id!==p.respId&&prof(id));const out=S.profs.filter(x=>x.id!==p.respId&&!eq.includes(x.id));return (eq.length?`<optgroup label="Equipe deste PTS">${eq.map(id=>`<option value="${id}">${esc(prof(id).nome)} (${esc(AREA[prof(id).area].nome)})</option>`).join('')}</optgroup>`:'')+(out.length?`<optgroup label="Outros profissionais">${out.map(x=>`<option value="${x.id}">${esc(x.nome)} (${esc(AREA[x.area].nome)})</option>`).join('')}</optgroup>`:'')})()}</select></label><button class="btn" type="submit">Transferir</button><span class="small muted" style="flex-basis:100%">Use quando o responsável sair do caso. ${p.assinadoEm?'A ficha já assinada continua com o nome de quem assinou.':''}</span></form></section>`:''}
    ${isResp&&!travado?`<section class="panel"><div class="panel-h"><h2>Excluir PTS</h2></div><div class="panel-b row" style="justify-content:space-between"><span class="small muted">Apaga o PTS, os objetivos e a conversa. Não dá para desfazer.</span><button class="btn danger" data-act="excluir" data-id="${p.id}">Excluir este PTS</button></div></section>`:''}`;
  else pane=`<section class="panel"><div class="panel-h"><h2>Histórico</h2></div><div class="tbl-wrap"><table style="min-width:0"><thead><tr><th style="width:150px">Data</th><th>Evento</th></tr></thead><tbody>${[...p.historico].reverse().map(h=>`<tr><td class="num">${fmtD(h.em)} ${fmtDT(h.em).split(' às ')[1]}</td><td>${esc(h.texto)}</td></tr>`).join('')}</tbody></table></div></section>`;
  const T=(k,t,c,cls)=>`<button role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-act="tab" data-tab="${k}">${t}${c!=null?`<span class="cnt ${cls||''}">${c}</span>`:''}</button>`;
  const destaque=s.k==='ready'||s.k==='gov';
  return `
  <section class="banner">
   <div class="banner-top"><div style="min-width:0"><div class="row"><h1>${esc(p.nome)}</h1>${pill(p)}</div><div class="small muted" style="margin-top:2px">${esc(p.hipotese||'Projeto Terapêutico Singular')}</div></div>
    <div class="row">${isResp&&!travado?`<a class="btn" href="#editar-${p.id}">Editar dados e equipe</a>`:''}<details class="menu-doc"><summary class="btn">Documentos</summary><div class="menu-doc-l"><button class="btn ghost" data-dx="pdf">Folha complementar (PDF)</button><button class="btn ghost" data-act="plano-familia">Plano de cuidado para a família (PDF)</button>${(naEquipe(p,u.id)||ehCoord(u))?`<a class="btn ghost" href="#carta-${p.id}">Carta de contrarreferência</a>`:''}</div></details><a class="btn ${destaque?'primary':''}" href="#ficha-${p.id}">Ficha e assinaturas</a></div></div>
   <dl class="banner-kv">
    <div><dt>Prontuário</dt><dd class="num">${esc(p.prontuario)||'—'}</dd></div>
    <div><dt>Nascimento</dt><dd class="num">${fmtD(p.nasc)||'—'}</dd></div>
    <div><dt>Idade</dt><dd>${esc(idade(p.nasc))||'—'}</dd></div>
    <div><dt>Responsável</dt><dd>${esc(prof(p.respId)?.nome||'—')}</dd></div>
    <div><dt>${p.assinadoEm?'Renovação':'Prazo'}</dt><dd class="num">${p.assinadoEm?fmtD(s.venc):(fmtD(p.prazo)||'—')}</dd></div>
   </dl>
   ${progresso(p)}
  </section>
  ${call}
  <div class="tabs" role="tablist">${T('objetivos','Objetivos',ft.length+'/'+at.length)}${T('diag','Diagnóstico ampliado')}${T('plano','Plano de ações',(p.plano||[]).length)}${T('discussao','Discussão',nl?nl+' nova'+(nl>1?'s':''):p.mensagens.length,nl?'new':'')}${T('dados','Dados do PTS')}${T('historico','Histórico',p.historico.length)}</div>
  ${pane}`;
}

function avatarHTML(pr,cls){const n=(pr&&pr.nome)||'?';const ini=esc(n.split(' ').filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase());return pr&&pr.foto&&/^data:image\//.test(pr.foto)?`<img class="avatar ${cls||''}" src="${esc(pr.foto)}" alt="">`:`<span class="avatar ${cls||''}" aria-hidden="true">${ini}</span>`}
function lerFoto(file){return new Promise((res,rej)=>{if(!file||!/^image\//.test(file.type))return rej(new Error('Escolha um arquivo de imagem (JPG ou PNG).'));const url=URL.createObjectURL(file);const im=new Image();
  im.onload=()=>{const s=Math.min(im.width,im.height);const c=document.createElement('canvas');c.width=c.height=192;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,192,192);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,192,192);URL.revokeObjectURL(url);res(c.toDataURL('image/jpeg',.85))};
  im.onerror=()=>{URL.revokeObjectURL(url);rej(new Error('Não foi possível abrir essa imagem.'))};im.src=url})}
function abrirPerfil(){const u=me();if(!u)return;document.getElementById('dlg-perfil')?.remove();const d=document.createElement('div');d.id='dlg-perfil';d.className='perfil-dlg';
  d.innerHTML=`<div class="perfil-card" role="dialog" aria-modal="true" aria-labelledby="pf-t"><h2 id="pf-t">Meu perfil</h2>
   <div class="row" style="gap:16px;align-items:center">${avatarHTML(u,'lg')}<div style="min-width:0"><b style="font-size:15px">${esc(u.nome)}</b><div class="small muted">${esc(AREA[u.area]?.nome||'')}${u.registro?' · '+esc(u.registro):''}</div></div></div>
   <p class="small muted" style="margin:0">A foto aparece para a equipe no menu, nas conversas dos PTS e na lista de profissionais. A imagem é centralizada e recortada automaticamente.</p>
   <div class="row"><label class="btn primary" for="pf-file">${u.foto?'Trocar foto':'Escolher foto'}</label><input type="file" id="pf-file" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0">${u.foto?'<button class="btn" data-act="foto-remover">Remover foto</button>':''}<button class="btn ghost" data-act="perfil-fechar">Fechar</button></div>
   <p class="small" id="pf-err" style="color:var(--late);font-weight:600;margin:0" hidden></p></div>`;
  document.body.appendChild(d);d.addEventListener('click',e=>{if(e.target===d)d.remove()});setTimeout(()=>d.querySelector('label.btn')?.focus(),0)}
async function salvarFoto(f){const u=me();try{if(typeof srvSalvarFoto==='function')await srvSalvarFoto(f);u.foto=f||null;save(true);render();abrirPerfil();toast(f?'Foto atualizada.':'Foto removida.')}
  catch(x){const er=$('#pf-err');if(er){er.textContent=(typeof msgErro==='function'?msgErro(x):x.message)||'Não foi possível salvar a foto.';er.hidden=false}}}
document.addEventListener('change',async e=>{if(e.target.id!=='pf-file')return;const f=e.target.files&&e.target.files[0];if(!f)return;
  try{await salvarFoto(await lerFoto(f))}catch(x){const er=$('#pf-err');if(er){er.textContent=x.message;er.hidden=false}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('dlg-perfil')?.remove()});
function progresso(p){const at=AREAS.filter(a=>p.equipe[a.k]);if(!at.length)return '';const ft=feitas(p).length,tot=ativas(p).length;
  return `<div class="prog"><div class="prog-h"><b>${ft} de ${tot} área${tot===1?'':'s'} concluída${ft===1?'':'s'}</b></div><div class="prog-bar" style="--n:${at.length}">${at.map(a=>{const al=altaDe(p,a.k),d=p.areas[a.k]?.concluidoEm;return `<div class="${al?'alta':d?'done':''}" title="${a.nome}"><i></i><span>${a.nome} · ${al?'alta':d?'concluída':'pendente'}</span></div>`}).join('')}</div></div>`}
function equipeMini(p){const it=AREAS.filter(a=>p.equipe[a.k]);
  return `<section class="panel"><div class="panel-h"><h2>Equipe</h2><span class="small muted">${it.length} área${it.length===1?'':'s'}</span></div><div class="panel-b eq-mini">${it.map(a=>{const pid=p.equipe[a.k],pr=prof(pid),al=altaDe(p,a.k);return `<div class="eq-row">${avatarHTML(pr,'lt')}<span style="min-width:0"><b>${esc(pr?.nome||'Profissional removido')}</b><span class="small muted">${a.nome}${pid===p.respId?' · responsável':''}${al?' · alta':''}</span></span></div>`}).join('')||'<span class="small muted">Sem equipe definida.</span>'}</div></section>`}
function casoPanel(p){
  const u=me();const trav=!!p.assinadoEm||govIniciado(p);const pode=(naEquipe(p,u.id)||u.papel==='coord')&&!trav;
  const ta=(c,t,hint,ph)=>`<label class="f" for="cs-${c}">${t}${hint?`<span class="hint">${hint}</span>`:''}<textarea id="cs-${c}" data-caso="${c}" ${pode?'':'readonly'} placeholder="${pode?ph:'Não preenchido'}">${esc(p[c]||'')}</textarea></label>`;
  return `<section class="panel caso"><div class="panel-h"><h2>Caso e família</h2><span class="small muted" id="cs-st">${trav?'Travado: as assinaturas já começaram. Para mudar, reabra uma área.':pode?'Qualquer profissional da equipe pode preencher. Salva automaticamente.':'Somente a equipe deste PTS pode editar.'}</span></div>
   <div class="panel-b caso-b">
    ${ta('histBreve','Breve histórico (clínico e funcional)','Resumo do caso, genograma e necessidades de saúde em geral.','Resumo do caso')}
    <div class="caso-2">${ta('fatRisco','Fatores de risco','Fragilidades do caso: renda, benefícios, rede de apoio.','Fragilidades')}${ta('fatPrev','Fatores preventivos','Potencialidades: escola, medicação, funcionalidade, AVDs.','Potencialidades')}</div>
    <div class="f"><span style="font-weight:600;font-size:12px;color:var(--muted)">Previsão para atingir os marcos</span><span class="seg" role="radiogroup" aria-label="Previsão para atingir os marcos">${['3','6','12'].map(v=>`<label><input type="radio" name="prev-${p.id}" value="${v}" data-caso="previsao" ${p.previsao===v?'checked':''} ${pode?'':'disabled'}>${v} meses</label>`).join('')}</span></div>
    ${ta('pactuacao','Pactuação com corresponsabilização da família','O que a família assume. A ficha traz a declaração de ciência sobre o descumprimento.','Responsabilidades combinadas com a família')}
   </div></section>`;
}
function fichaHTML(p){
  p=fichaVista(p);
  const resp=prof(respDoc(p));
  const v=t=>`<span class="v">${esc(t)}</span>`;
  const bx=on=>`<span class="bx">${on?'X':''}</span>`;
  const al=k=>altaDe(p,k)?'Alta em '+fmtD(altaDe(p,k).em):'';
  const cmp=(k,c)=>p.equipe[k]?((c==='objetivos'?objA(p.areas[k]):(p.areas[k]?.[c]||''))||(c==='objetivos'?al(k):'')):'Não se aplica';
  const marcos=k=>{if(!p.equipe[k])return '<li>Não se aplica</li>';const m=String(p.areas[k]?.marcos||'').split('\n').map(s=>s.trim()).filter(Boolean);return (m.length?m:['','','']).map(x=>`<li>${esc(x)||'&nbsp;'}</li>`).join('')};
  const sig=SIG_ORDER;
  const mk=naFicha(p,MARCOS_ORDER);
  return `<div class="sheet" aria-label="Pré-visualização da ficha"><div class="logos"><img class="la" src="${LOGO_APAE}" alt="APAE Campo Grande"><img class="lc" src="${LOGO_CER}" alt="CER"></div>
   <div class="inst">${esc(S.inst1)}</div><div class="inst">${esc(S.inst2)}</div>
   <div class="ttl">PROJETO TERAPEUTICO SINGULAR - PTS</div>
   <div class="fl" style="justify-content:flex-end"><span class="lb">Prontuário:</span><span class="v" style="flex:0 0 150px">${esc(p.prontuario)}</span></div>
   <div class="fl"><span class="lb">Nome do Paciente:</span>${v(p.nome)}</div>
   <div class="fl"><span class="lb">Data de Nascimento:</span><span class="v" style="flex:0 0 120px">${fmtD(p.nasc)}</span><span class="lb">Idade:</span>${v(idade(p.nasc))}</div>
   <div class="fl"><span class="lb">Frequenta ensino regular:</span>${bx(p.ensino==='sim')}Sim ${bx(p.ensino==='nao')}Não ${bx(p.ensino==='esp')}Escola especializada: Qual:${v(p.ensino==='esp'?p.escolaQual:'')}</div>
   <div class="fl"><span class="lb">Hipótese Diagnóstica:</span>${v(p.hipotese)}</div>
   <div class="fl wrapl"><span class="lb">Reabilitação</span>${REAB.map(([k,t])=>`<span class="nw">${bx((p.reab||[]).includes(k))}${t}</span>`).join(' ')}</div>
   <div class="fl"><span class="lb">Data de admissão no sistema:</span>${v(fmtD(p.admissao))}</div>
   <div class="fl"><span class="lb"><b>Profissional Responsável pelo PTS:</b></span>${v(resp?resp.nome+' – '+AREA[resp.area].nome:'')}</div>
   <div class="fl"><span class="lb">Objetivos manifestados pelo paciente/responsável:</span>${v(p.objPaciente)}</div>
   <div class="sec"><div>➢ Breve histórico (clínico e funcional): <span class="sm">resumo do caso, genograma, necessidades de saúde (geral)</span></div><div class="fl">${v(p.histBreve)}</div></div>
   <table class="bio"><tr><th colspan="2">Fator Biopsicossocial</th></tr><tr><td><b>Fatores de risco</b> <span class="sm">(fragilidades do caso – renda, benefícios, rede apoio):</span><div class="val">${esc(p.fatRisco||'')}</div></td><td><b>Fatores preventivos</b> <span class="sm">(potencialidades do caso – se vai à escola, faz uso de medicação, funcionalidade, AVDs):</span><div class="val">${esc(p.fatPrev||'')}</div></td></tr></table>
   <div class="sec"><div style="text-align:center;font-weight:700">Setor médico (que está inserido/avaliado)</div><div class="setores">${SETORES.map(([k,t])=>`<span>${bx((p.setores||[]).includes(k))}${t}</span>`).join('')}</div></div>
   <div class="sec"><div>➢ <b>Objetivos</b> (resultado que se pretende alcançar, desenvolver ou melhorar)</div>
    ${naFicha(p,AREAS.map(a=>a.k)).map(k=>`<div class="fl"><span class="lb"><b>${AREA[k].form}</b></span>${v(cmp(k,'objetivos'))}</div><div class="fl"><span class="lb">Orientação familiar:</span>${v(cmp(k,'orientacao'))}</div>${k==='fisio'?`<div class="fl"><span class="lb">*Encaminhamento para Therasuit</span>${bx(fisioSN(p,'therasuit')==='sim')}Sim ${bx(fisioSN(p,'therasuit')==='nao')}Não</div><div class="fl"><span class="lb">*Encaminhamento para Fisioterapia Aquática</span>${bx(fisioSN(p,'aquatica')==='sim')}Sim ${bx(fisioSN(p,'aquatica')==='nao')}Não</div>`:''}`).join('')}
   </div>
   <div class="sec"><div><b>Marcos de desenvolvimento/funcionalidade</b> (etapa observável e alcançável de evolução), habilidade / meta funcional:</div>
    <table class="marcos">${Array.from({length:Math.ceil(mk.length/2)},(_,i)=>`<tr>${[mk[2*i],mk[2*i+1]].map(k=>k?`<td>${AREA[k].nome==='Terapia Ocupacional'?'T. Ocupacional':AREA[k].nome}<ul>${marcos(k)}</ul></td>`:'<td class="vazio"></td>').join('')}</tr>`).join('')}</table>
    <div class="fl">Previsão para atingir marcos: ${bx(p.previsao==='3')}3 meses ${bx(p.previsao==='6')}6 meses ${bx(p.previsao==='12')}12 meses</div></div>
   <div class="sec"><div>➢ <b>Pactuação com corresponsabilização da família:</b></div><div class="fl">${v(p.pactuacao)}</div>
    <p class="decl"><b>Obs: ${DECL}</b></p></div>
   <div class="fl" style="margin-top:14px"><span class="lb">Data da explicação:</span><span class="v" style="flex:0 0 130px">${fmtD(p.dataExplicacao)}</span></div>
   <div style="margin-top:12px;font-weight:700">Assinatura e carimbo</div>
   <table class="sig"><tr>${sig.map((k,ix)=>{const pr=prof(p.equipe[k]);return `${ix&&ix%3===0?'</tr><tr>':''}<td>${AREA[k].sig}${(()=>{const ga=GOV()&&p.equipe[k]&&p.gov?.ass?.[p.equipe[k]];if(ga)return `<span class="simg"></span><span class="stamp" style="color:#22693f;font-weight:700">Assinado digitalmente via gov.br em ${fmtD(ga.em)}</span>`;const sg=!GOV()&&p.equipe[k]&&p.areas[k]?.assinatura;return sg?(sg.img?`<img class="simg" src="${sg.img}" alt="">`:`<span class="styped">${esc(sg.nome)}</span>`)+`<span class="stamp">Ass. eletrônica ${fmtD(sg.em)} · ${sg.codigo}</span>`:`<span class="simg"></span><span class="stamp">&nbsp;</span>`})()}${pr?`<span class="who">${esc(pr.nome)}<br>${esc(pr.registro)}</span>`:''}</td>`}).join('')}</tr></table>
   <div class="signs two"><div class="rs">${GOV()&&p.gov?.ass?.[respDoc(p)]?`<span class="stamp" style="color:#22693f;font-weight:700">Assinado digitalmente via gov.br em ${fmtD(p.gov.ass[respDoc(p)].em)}</span>`:''}${!GOV()&&p.assResp?(p.assResp.img?`<img src="${p.assResp.img}" alt="">`:`<span class="styped">${esc(p.assResp.nome)}</span>`)+`<span class="stamp">${esc(p.assResp.nome)} · ${esc(p.assResp.registro)} · Cód. ${p.assResp.codigo}</span>`:''}<div class="ln" style="width:100%"><b>Assinatura e carimbo do responsável pelo PTS</b></div></div><div class="ln"><b>Paciente/ Responsável</b></div></div>
  </div>`;
}

function vFicha(p){return GOV()?vFichaGov(p):vFichaSite(p)}
function vFichaGov(p){
  const u=me(), isResp=p.respId===u.id, s=status(p);
  const pend=ativas(p).length-feitas(p).length;
  const sigs=govSignatarios(p), ass=govAss(p), completo=govCompleto(p);
  const feitos=sigs.filter(x=>ass[x.profId]).length;
  const meu=sigs.find(x=>x.profId===u.id), jaAssinei=meu&&ass[u.id];
  const podeAssinar=!pend&&meu&&!jaAssinei&&!p.assinadoEm;
  const versao=p.gov?.base?.versao;
  const lista=sigs.map(f=>{const a=ass[f.profId];const pr=prof(f.profId);const cls=a?'done':'';
    return `<li class="${cls}"><span class="n" aria-hidden="true">${a?'✓':''}</span><div style="min-width:0"><b>${esc(pr?.nome||'Profissional removido')}</b>${f.profId===u.id?' <span class="muted">(você)</span>':''}<div class="small muted">${esc(f.papel)}${pr?.registro?' · '+esc(pr.registro):''}</div></div>
     <span class="st">${a?'Assinou '+fmtDT(a.em)+(a.simulado?' (simulação)':''):'Pendente'}${a&&a.arquivoId&&(isResp||f.profId===u.id)?`<br><button class="btn ghost small" data-act="gov-arq" data-prof="${f.profId}" data-id="${p.id}">Baixar arquivo assinado</button>`:''}</span></li>`}).join('');
  const turno=podeAssinar?`<div class="govturn" id="govturn"><h3>Sua assinatura${meu?' · '+esc(meu.papel):''}</h3>
    <ol>
     <li><b>Baixe o PDF para assinatura</b><p>É o mesmo arquivo para toda a equipe${versao?' (versão '+versao+')':''}. Não precisa esperar ninguém.</p><button class="btn" data-act="gov-baixar" data-id="${p.id}">Baixar PDF</button></li>
     <li><b>Assine no gov.br</b><p>No assinador, entre com sua conta gov.br (nível prata ou ouro), envie o PDF, posicione a assinatura no seu quadro da ficha e baixe o arquivo assinado.</p><a class="btn" href="${ASSINADOR}" target="_blank" rel="noopener">Abrir o assinador gov.br ↗</a></li>
     <li><b>Envie o PDF assinado</b><p>O site confere se é a versão certa deste PTS e se tem assinatura digital.</p><label class="btn primary" for="gov-file">Enviar PDF assinado<input type="file" id="gov-file" data-id="${p.id}" accept="application/pdf,.pdf" hidden></label></li>
    </ol>
    <p class="small" id="gov-err" style="color:var(--late);font-weight:700;margin:0" hidden></p>
    <div class="row" style="border-top:1px dashed var(--line);padding-top:10px"><span class="small muted">Apresentando o protótipo sem conta gov.br?</span><button class="btn ghost small" data-act="gov-simular" data-id="${p.id}">Simular minha assinatura</button></div>
   </div>`:'';
  return `
  <div><a href="#pts-${p.id}" class="small">← Voltar ao PTS</a><div class="eyebrow" style="margin-top:8px">Ficha e assinaturas</div><h1>${esc(p.nome)}</h1></div>
  ${pend?`<div class="callout late"><div><b>Ainda faltam ${pend} área${pend>1?'s':''} concluir os objetivos.</b> As assinaturas pelo gov.br começam quando todas terminarem, porque todos assinam a ficha completa.</div></div>`:''}
  <section class="card stack">
   <div class="spread"><div style="min-width:0"><h2>1. Assinaturas da equipe pelo gov.br</h2><p class="small muted" style="margin:4px 0 0">Cada um assina quando puder, em qualquer ordem. O site guarda o arquivo assinado de cada profissional.</p></div><span class="pill ${completo?'signed':'gov'}">${feitos} de ${sigs.length}</span></div>
   ${!pend&&!meu?`<p class="small muted" style="margin:0">Você não está na equipe deste PTS.</p>`:''}
   ${turno}
   ${jaAssinei&&!completo?`<p class="small" style="margin:0;color:var(--ok);font-weight:700">Você já assinou. Faltam ${sigs.length-feitos}.</p>`:''}
   <ul class="govlist">${lista}</ul>
   ${completo?`<div class="callout signed"><div><b>Todos assinaram.</b> Os arquivos assinados ficam guardados no PTS e podem ser conferidos no <a href="${VALIDADOR}" target="_blank" rel="noopener">Validador do ITI ↗</a>.</div>${isResp?`<button class="btn primary" data-act="gov-final" data-id="${p.id}">Baixar ficha para impressão</button>`:''}</div>`:''}
  </section>
  <section class="card stack">
   <div class="spread"><div style="min-width:0"><h2>2. Assinatura do paciente ou responsável</h2><p class="small muted" style="margin:4px 0 0">${p.assinadoEm?'Assinatura registrada em '+fmtD(p.assinadoEm)+'.':completo?(isResp?'Imprima a ficha (ela sai com a indicação de quem assinou pelo gov.br), explique o PTS e colha a assinatura. Depois registre aqui. Os objetivos ficam travados.':'Qualquer pessoa da equipe pode imprimir a ficha para a família assinar. Quem registra a assinatura no site é o responsável pelo PTS.'):'Disponível depois que toda a equipe assinar.'}</p></div>
    <div class="row" style="align-items:flex-end">${completo?`<button class="btn ${isResp?'':'primary'}" data-act="imprimir-familia" data-id="${p.id}">Imprimir para assinatura da família</button><button class="btn" data-act="plano-familia">Plano de cuidado para a família</button>`:''}${isResp&&!p.assinadoEm?`<label class="f" for="f-dtexp">Data da explicação<input type="date" id="f-dtexp" value="${esc(p.dataExplicacao||todayStr())}"></label><button class="btn" data-act="assinar" data-id="${p.id}" ${completo?'':'disabled'}>Registrar assinatura</button>`:''}</div>
    ${isResp&&p.assinadoEm&&s.k!=='late'?`<button class="btn ghost small" data-act="desfazer-assinatura" data-id="${p.id}">Desfazer registro</button>`:''}
   </div>
  </section>
  <h2>Pré-visualização da ficha</h2>
  <div class="sheet-wrap">${fichaHTML(p)}</div>`;
}
function vFichaSite(p){
  const u=me(), isResp=p.respId===u.id, s=status(p);
  const pend=ativas(p).length-feitas(p).length;
  const emAss=signing&&signing.pts===p.id&&signing.k==='resp';
  return `
  <div><a href="#pts-${p.id}" class="small">← Voltar ao PTS</a><div class="eyebrow" style="margin-top:8px">Ficha para impressão</div><h1>${esc(p.nome)}</h1></div>
  ${pend?`<div class="callout late"><div><b>Ainda faltam ${pend} área${pend>1?'s':''}.</b> A ficha pode ser gerada, mas sairá incompleta.</div></div>`:''}
  <section class="card stack">
   <div class="spread"><div style="min-width:0"><h2>1. Assinar como responsável</h2><p class="small muted" style="margin:4px 0 0">${p.assResp?'Assinado por '+esc(p.assResp.nome)+' em '+fmtDT(p.assResp.em)+' · Cód. <span class="code">'+p.assResp.codigo+'</span>':pend?'Disponível quando todas as áreas tiverem assinado.':isResp?'Sua assinatura sai no campo "Assinatura e Carimbo" da ficha.':'Aguardando a assinatura de '+esc(prof(p.respId)?.nome||'responsável')+'.'}</p></div>
    ${isResp&&!p.assResp&&!pend&&!emAss?`<button class="btn primary" data-act="abrir-assinar" data-area="resp" data-id="${p.id}">Assinar</button>`:''}${isResp&&p.assResp&&!p.assinadoEm?`<button class="btn ghost small" data-act="anular-resp" data-id="${p.id}">Anular minha assinatura</button>`:''}</div>
   ${emAss?`<div style="margin:0 -16px">${signPanel(p,'resp')}</div>`:''}
   <div class="spread" style="border-top:1px solid var(--line);padding-top:12px"><div><h2>2. Gerar o PDF</h2><p class="small muted" style="margin:4px 0 0">As assinaturas eletrônicas da equipe saem nos quadros da ficha. Imprima para o paciente assinar.</p></div><div class="row"><button class="btn" data-act="pdf" data-id="${p.id}">Baixar PDF</button><button class="btn ${p.assResp?'primary':''}" data-act="imprimir-familia" data-id="${p.id}">Imprimir para assinatura da família</button><button class="btn" data-act="plano-familia">Plano de cuidado para a família</button></div></div>
   <div class="spread" style="border-top:1px solid var(--line);padding-top:12px"><div style="min-width:0"><h2>3. Registrar a assinatura do paciente</h2><p class="small muted" style="margin:4px 0 0">${p.assinadoEm?'Assinatura registrada em '+fmtD(p.assinadoEm)+'.':isResp?'Depois de explicar o PTS e colher a assinatura no papel, registre aqui. Os objetivos ficam travados.':'Só o responsável pelo PTS registra a assinatura.'}</p></div>
    ${isResp&&!p.assinadoEm?`<div class="row"><label class="f" for="f-dtexp">Data da explicação<input type="date" id="f-dtexp" value="${esc(p.dataExplicacao||todayStr())}"></label><button class="btn" data-act="assinar" data-id="${p.id}" style="align-self:flex-end" ${p.assResp?'':'disabled title="Assine como responsável primeiro"'}>Registrar assinatura</button></div>`:''}
    ${isResp&&p.assinadoEm&&s.k!=='late'?`<button class="btn ghost small" data-act="desfazer-assinatura" data-id="${p.id}">Desfazer registro</button>`:''}
   </div>
  </section>
  <div class="sheet-wrap">${fichaHTML(p)}</div>`;
}

let verifRes='';
function vVerificar(){
  return `<div><div class="eyebrow">Verificar assinatura</div><h1>Conferir uma assinatura eletrônica</h1><p class="muted" style="margin:4px 0 0">Digite o código impresso na ficha (ex.: <span class="code">A1B2-C3D4</span>). O sistema mostra quem assinou, quando, e se o conteúdo continua igual ao que foi assinado.</p></div>
  <form id="form-verif" class="card row" style="align-items:flex-end"><label class="f" for="v-cod">Código<input type="text" id="v-cod" class="code" style="max-width:180px;text-transform:uppercase" placeholder="XXXX-XXXX" autocomplete="off"></label><button class="btn primary" type="submit">Verificar</button></form>
  <div id="verif-res">${verifRes}</div>
  <p class="small muted" style="margin:0">Os códigos valem para assinaturas feitas no próprio site. PDFs assinados pelo gov.br são conferidos no <a href="${VALIDADOR}" target="_blank" rel="noopener">Validador do ITI ↗</a>.</p>`;
}
async function verificar(cod){
  cod=cod.trim().toUpperCase().replace(/[^A-F0-9]/g,'');if(cod.length===8)cod=cod.slice(0,4)+'-'+cod.slice(4);
  for(const p of S.pts){
    const cands=AREAS.filter(a=>p.areas[a.k]?.assinatura).map(a=>({k:a.k,sig:p.areas[a.k].assinatura})).concat(p.assResp?[{k:'resp',sig:p.assResp}]:[]);
    for(const c of cands){if(c.sig.codigo!==cod)continue;
      const h=await sha(c.k==='resp'?payloadResp(p,c.sig):payloadArea(p,c.k,c.sig));const ok=h===c.sig.hash;
      return `<div class="verify-res callout ${ok?'signed':'late'}" style="display:block"><b>${ok?'Assinatura válida. O conteúdo não foi alterado.':'Atenção: o conteúdo foi alterado depois da assinatura.'}</b>
       <dl class="dl" style="margin-top:10px;color:var(--ink)"><div><dt>Assinado por</dt><dd>${esc(c.sig.nome)}</dd></div><div><dt>Registro</dt><dd>${esc(c.sig.registro||'—')}</dd></div><div><dt>Data e hora</dt><dd>${fmtD(c.sig.em)} ${fmtDT(c.sig.em).split(' às ')[1]}</dd></div>
       <div><dt>Paciente</dt><dd>${esc(p.nome)}</dd></div><div><dt>Prontuário</dt><dd>${esc(p.prontuario)}</dd></div><div><dt>O que assinou</dt><dd>${c.k==='resp'?'PTS como responsável':'Objetivos de '+AREA[c.k].nome}</dd></div></dl>
       <p class="small" style="margin:10px 0 0"><a href="#pts-${p.id}">Abrir o PTS</a></p></div>`}
  }
  return `<div class="callout late" style="display:block"><b>Nenhuma assinatura encontrada com o código ${esc(cod)}.</b> Confira se digitou igual ao impresso na ficha. Uma assinatura anulada (área reaberta para edição) deixa de existir.</div>`;
}
function vEquipe(){
  return `
  <div><div class="eyebrow">Equipe</div><h1>Profissionais do CER</h1><p class="muted" style="margin:4px 0 0">Quem está aqui pode ser incluído na equipe de um PTS. O registro profissional aparece na ficha impressa, no campo de assinatura.</p></div>
  <section class="card stack"><h2>Cadastrar profissional</h2>
   <form id="form-prof" class="fgrid" novalidate>
    <label class="f c2" for="np-nome">Nome<input type="text" id="np-nome" required></label>
    <label class="f c2" for="np-area">Área<select id="np-area">${AREAS.map(a=>`<option value="${a.k}">${a.nome}</option>`).join('')}<option value="ti">Tecnologia da Informação</option></select></label>
    <label class="f c2" for="np-reg">Registro (conselho)<input type="text" id="np-reg" placeholder="Ex.: CREFITO 000000-F"></label>
    <label class="f c2" for="np-papel">Perfil<select id="np-papel">${Object.entries(PAPEIS).filter(([k])=>k!=='coord'||!ehTI(me())).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
    <div class="c6 row"><button class="btn primary" type="submit">Cadastrar</button><span id="np-err" class="small" style="color:var(--late);font-weight:700" hidden></span></div>
   </form>
  </section>
  <section class="panel flt-solo"><div class="flt-bar">
   ${fltBusca('equipe','Nome ou registro')}
   ${fltSel('equipe','area','Área',[...fltAreas('Todas'),['ti','Tecnologia da Informação']])}
   ${fltSel('equipe','papel','Perfil',[['','Todos'],...Object.entries(PAPEIS)])}
   ${fltRodape('equipe')}
  </div></section>
  <div class="grid-cards" data-flt-lista="equipe">${AREAS.map(a=>{const ps=S.profs.filter(p=>p.area===a.k);return `<section class="card stack a-${a.k}" data-flt-grupo style="border-top:4px solid var(--c)"><h3 style="color:var(--c)">${a.nome}</h3>${ps.length?ps.map(p=>`<div class="spread" ${fltPessoa(p)} style="border-top:1px solid var(--line);padding-top:8px"><div class="row" style="min-width:0;gap:10px;flex-wrap:nowrap">${avatarHTML(p,'lt')}<div style="min-width:0"><b>${esc(p.nome)}</b><div class="small muted">${esc(p.registro)||'Sem registro'}${p.papel&&p.papel!=='prof'?' · '+PAPEIS[p.papel].toLowerCase():''}</div></div></div><button class="btn ghost small" data-act="rm-prof" data-id="${p.id}" aria-label="Remover ${esc(p.nome)}">Remover</button></div>`).join(''):'<p class="small muted" style="margin:0">Nenhum profissional cadastrado.</p>'}</section>`}).join('')}${(()=>{const ps=S.profs.filter(p=>p.area==='ti');return `<section class="card stack" data-flt-grupo style="border-top:4px solid var(--muted)"><h3 style="color:var(--muted)">Tecnologia da Informação</h3>${ps.length?ps.map(p=>`<div class="spread" ${fltPessoa(p)} style="border-top:1px solid var(--line);padding-top:8px"><div class="row" style="min-width:0;gap:10px;flex-wrap:nowrap">${avatarHTML(p,'lt')}<div style="min-width:0"><b>${esc(p.nome)}</b><div class="small muted">Suporte técnico, sem acesso a pacientes</div></div></div><button class="btn ghost small" data-act="rm-prof" data-id="${p.id}" aria-label="Remover ${esc(p.nome)}">Remover</button></div>`).join(''):'<p class="small muted" style="margin:0">Nenhuma conta de TI.</p>'}</section>`})()}<div class="empty" data-flt-vazio hidden>Ninguém com esses filtros.</div></div>
  ${ehTI(me())||ehSup(me())?'':vRede()}
  <section class="card stack"><div><h2>Assinatura dos profissionais</h2><p class="small muted" style="margin:4px 0 0">Vale para todos os PTS.</p></div>
   <div class="stack" style="gap:8px">
    <label class="row" for="cfg-gov" style="align-items:flex-start;gap:8px;flex-wrap:nowrap"><input type="radio" name="cfg-metodo" id="cfg-gov" value="govbr" ${GOV()?'checked':''}><span><b>gov.br (assinatura avançada)</b><br><span class="small muted">Cada profissional assina o PDF no assinador do gov.br e envia o arquivo de volta ao site. Tem validade legal para documentos de profissionais de saúde (Lei 14.063/2020, art. 14).</span></span></label>
    <label class="row" for="cfg-site" style="align-items:flex-start;gap:8px;flex-wrap:nowrap"><input type="radio" name="cfg-metodo" id="cfg-site" value="site" ${!GOV()?'checked':''}><span><b>No próprio site (assinatura simples)</b><br><span class="small muted">Desenho da assinatura + PIN, com código de verificação. Mais rápido, mas é uma assinatura eletrônica simples.</span></span></label>
   </div>
  </section>
  <section class="card stack"><h2>Cabeçalho da ficha</h2>
   <div class="fgrid"><label class="f c3" for="cfg-1">Linha 1<input type="text" id="cfg-1" data-cfg="inst1" value="${esc(S.inst1)}"></label><label class="f c3" for="cfg-2">Linha 2<input type="text" id="cfg-2" data-cfg="inst2" value="${esc(S.inst2)}"></label></div>
  </section>
  <section class="card stack"><h2>Dados do protótipo</h2><p class="small muted" style="margin:0">Os dados ficam só neste navegador. Os PDFs assinados enviados não entram no backup. Exporte um backup para levar a outro computador ou para não perder o que foi feito.</p>
   <div class="row"><button class="btn" data-act="exportar">Exportar backup (.json)</button><label class="btn" for="imp-file">Importar backup<input type="file" id="imp-file" accept=".json,application/json" hidden></label><button class="btn danger" data-act="reset" id="btn-reset">Restaurar dados de exemplo</button></div>
  </section>`;
}
