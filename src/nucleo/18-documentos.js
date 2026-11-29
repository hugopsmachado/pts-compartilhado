/* ---------- resultados do PTS, plano de cuidado para a família, carta de contrarreferência e relatório em PDF ---------- */

/* ===== resultados dos objetivos =====
   Depois que o PTS é assinado, cada área registra se os objetivos foram alcançados (fica em areas[k].resultado).
   Na renovação, o novo PTS guarda uma cópia (p.anterior) com os objetivos e resultados do anterior. */
const RES={sim:{t:'Alcançados',c:'done'},parcial:{t:'Alcançados em parte',c:'fill'},nao:{t:'Não alcançados',c:'late'}};
let resEdit=null;
function podeResultado(p,k,u){u=u||me();return !!p.assinadoEm&&!!p.equipe[k]&&!ehSup(u)&&!ehTI(u)&&(p.equipe[k]===u.id||p.respId===u.id||ehCoord(u))}
function resultadoHTML(p,k){
  if(!p.assinadoEm||!p.equipe[k])return '';
  const u=me(),r=(p.areas[k]||{}).resultado,pode=podeResultado(p,k,u);
  if(resEdit&&resEdit.pts===p.id&&resEdit.k===k){const e=resEdit;
    return `<div class="area-res edit"><span class="lb">Resultado dos objetivos de ${esc(AREA[k].nome)}</span>
     <span class="seg" role="radiogroup" aria-label="Resultado">${Object.entries(RES).map(([v,x])=>`<label><input type="radio" name="res-${k}" value="${v}" data-act="res-v" data-area="${k}" ${e.v===v?'checked':''}>${x.t}</label>`).join('')}</span>
     <label class="f" for="res-obs-${k}">Comentário (opcional)<input type="text" id="res-obs-${k}" value="${esc(e.obs||'')}" placeholder="Ex.: marcha comunitária com bengala alcançada; banho ainda com ajuda"></label>
     <div class="row"><button class="btn primary sm" data-act="res-salvar" data-area="${k}" ${e.v?'':'disabled'}>Salvar resultado</button><button class="btn ghost sm" data-act="res-cancelar">Cancelar</button></div></div>`}
  if(r&&RES[r.v])return `<div class="area-res"><span class="lb">Resultado dos objetivos</span><div class="row" style="gap:8px"><span class="pill ${RES[r.v].c}">${RES[r.v].t}</span>${r.obs?`<span class="small">${esc(r.obs)}</span>`:''}<span class="small muted">${esc(prof(r.por)?.nome||'')} · ${fmtD(r.em)}</span>${pode?`<button class="btn ghost sm" data-act="res-editar" data-area="${k}">Alterar</button>`:''}</div></div>`;
  return `<div class="area-res pend"><span class="lb">Resultado dos objetivos</span>${pode?`<span class="small muted">Os objetivos desta área foram alcançados?</span><div class="row" style="gap:6px">${Object.entries(RES).map(([v,x])=>`<button class="btn sm" data-act="res-escolher" data-area="${k}" data-v="${v}">${x.t}</button>`).join('')}</div>`:'<span class="small muted">Ainda não avaliado pela área.</span>'}</div>`;
}
function resumoResultados(p){const at=AREAS.filter(a=>p.equipe[a.k]);return {tot:at.length,feitos:at.filter(a=>p.areas[a.k]?.resultado).length}}
/* cópia do PTS anterior, guardada no novo PTS na renovação (assim quem entrou depois também vê) */
function anteriorDe(p){const o={id:p.id,assinadoEm:p.assinadoEm||null,areas:{}};
  AREAS.forEach(a=>{if(!p.equipe[a.k])return;const ar=p.areas[a.k]||{};o.areas[a.k]={objetivos:objA(ar),orientacao:ar.orientacao||'',resultado:ar.resultado||null,profId:p.equipe[a.k]}});return o}
function anteriorHTML(p,k){const an=p.anterior&&p.anterior.areas&&p.anterior.areas[k];if(!an)return '';const r=an.resultado;
  return `<details class="ant ob"><summary><span>No PTS anterior${p.anterior.assinadoEm?' (assinado em '+fmtD(p.anterior.assinadoEm)+')':''}</span>${r&&RES[r.v]?`<span class="pill ${RES[r.v].c}">${RES[r.v].t}</span>`:'<span class="small muted">resultado não registrado</span>'}</summary>
   <div class="ant-b"><b>Objetivos</b><p>${esc(an.objetivos||'Não preenchido.')}</p>${r&&r.obs?`<b>Comentário do resultado</b><p>${esc(r.obs)}</p>`:''}</div></details>`}

/* ===== utilitários de PDF para os documentos novos ===== */
function pdfDoc(){
  if(!window.jspdf){toast('O gerador de PDF não carregou. Verifique a conexão e recarregue.');return null}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'});
  const K={doc,M:18,W:174,BOT:278,y:16};
  K.font=(st,sz)=>{doc.setFont('helvetica',st);doc.setFontSize(sz)};
  K.cor=(r,g,b)=>doc.setTextColor(r,g,b);K.ink=()=>doc.setTextColor(25,25,25);K.azul=()=>doc.setTextColor(13,42,87);K.cinza=()=>doc.setTextColor(105,105,105);
  K.cabec=(titulo,sub)=>{try{doc.addImage(LOGO_APAE,'JPEG',K.M,8,13.6,18);doc.addImage(LOGO_CER,'JPEG',210-K.M-18.3,8,18.3,18)}catch(e){}
    K.font('bolditalic',10.5);K.ink();doc.text(S.inst1,105,14,{align:'center'});doc.text(S.inst2,105,19,{align:'center'});
    K.y=34;if(titulo){K.font('bold',15);K.azul();doc.text(titulo,105,K.y,{align:'center'});K.y+=6}
    if(sub){K.font('normal',10);K.cinza();doc.text(sub,105,K.y,{align:'center'});K.y+=5}
    doc.setDrawColor(26,95,180);doc.setLineWidth(.6);doc.line(K.M,K.y,K.M+K.W,K.y);doc.setLineWidth(.2);doc.setDrawColor(150);K.y+=8;K.ink()};
  K.ensure=h=>{if(K.y+h>K.BOT){doc.addPage();K.y=18}};
  K.texto=(txt,o={})=>{const sz=o.sz||10.5,lh=o.lh||sz*.46,x=K.M+(o.ind||0),w=o.w||K.W-(o.ind||0);K.font(o.st||'normal',sz);(o.cor||K.ink)();
    String(txt||'').split('\n').forEach(pa=>{const ls=pa.trim()?doc.splitTextToSize(pa,w):[''];ls.forEach(l=>{K.ensure(lh);doc.text(l,x,K.y);K.y+=lh})});K.y+=o.depois??2;K.ink()};
  K.secao=(t,o={})=>{K.ensure(o.need||18);K.font('bold',o.sz||12);K.azul();doc.text(t,K.M,K.y);K.y+=2;doc.setDrawColor(200);doc.line(K.M,K.y,K.M+K.W,K.y);doc.setDrawColor(150);K.y+=o.sz>12?7:6;K.ink()};
  K.rodape=txt=>{const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);K.font('normal',7.5);K.cinza();doc.text(txt,K.M,290);doc.text('Página '+i+' de '+n,K.M+K.W,290,{align:'right'})}};
  K.blob=()=>doc.output('blob');
  return K;
}
const dataExtenso=d=>new Date(d||Date.now()).toLocaleDateString('pt-BR',{day:'numeric',month:'long',year:'numeric'});
const nomeArq=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'');

/* ===== plano de cuidado para a família ===== */
function gerarPlanoFamilia(p){
  const K=pdfDoc();if(!K)return;const {doc}=K;const r=prof(p.respId);
  K.cabec('Plano de cuidado',p.nome.replace(/^\(Exemplo\)\s*/,''));
  if(!p.assinadoEm){K.font('bold',9);K.cor(176,60,20);doc.text('RASCUNHO: este PTS ainda não foi assinado pela equipe e pela família.',105,K.y-3,{align:'center'});K.y+=3}
  // quadro do responsável
  doc.setFillColor(238,244,251);doc.roundedRect(K.M,K.y-5,K.W,17,2,2,'F');
  K.font('normal',10);K.cinza();doc.text('Responsável pelo seu acompanhamento',K.M+4,K.y);K.font('bold',13);K.azul();doc.text(r?r.nome+' ('+AREA[r.area].nome+')':'—',K.M+4,K.y+6.5);
  const st=status(p);K.font('normal',10);K.cinza();doc.text(p.assinadoEm?'Revisão do plano':'Validade',K.M+K.W-4,K.y,{align:'right'});K.font('bold',12);K.azul();doc.text(p.assinadoEm&&st.venc?fmtD(st.venc):'12 meses após a assinatura',K.M+K.W-4,K.y+6.5,{align:'right'});
  K.y+=20;
  K.secao('O que você nos contou que quer',{sz:12.5});
  K.texto(p.objPaciente?'“'+p.objPaciente+'”':'Ainda não registrado.',{sz:12.5,st:p.objPaciente?'italic':'normal',lh:5.9,depois:4});
  K.secao('Quem cuida de você no CER e o que vamos trabalhar',{sz:12.5});
  AREAS.filter(a=>p.equipe[a.k]&&!altaDe(p,a.k)).forEach(a=>{const ar=p.areas[a.k]||{},pr=prof(p.equipe[a.k]);
    K.ensure(18);K.font('bold',12);K.azul();doc.text(a.nome+(pr?' – '+pr.nome:''),K.M,K.y);K.y+=5.6;
    const ob=objA(ar);K.texto(ob||'Objetivos em definição.',{sz:11,lh:5.1,ind:4,depois:1});
    if(ar.orientacao&&ar.orientacao.trim()){K.font('bold',11);K.ink();K.ensure(6);doc.text('Em casa:',K.M+4,K.y);K.y+=5.1;K.texto(ar.orientacao,{sz:11,lh:5.1,ind:4,depois:1})}
    K.y+=2});
  const pc=p.pact||{},fam=(p.plano||[]).filter(x=>/fam[ií]lia|paciente|cuidador|respons[aá]vel|m[ãa]e|pai/i.test(x.resp||'')&&x.acao);
  if((pc.combinado&&pc.combinado.trim())||fam.length){K.secao('O que combinamos',{sz:13});
    if(pc.combinado&&pc.combinado.trim())K.texto(pc.combinado,{sz:12,lh:5.8,depois:3});
    fam.forEach(x=>K.texto('•  '+x.acao+(x.prazo?' ('+x.prazo+')':''),{sz:12,lh:5.8,ind:2,depois:1}))}
  K.ensure(22);K.y+=2;doc.setFillColor(246,246,246);doc.roundedRect(K.M,K.y-5,K.W,20,2,2,'F');
  K.font('bold',12);K.ink();doc.text('Ficou com alguma dúvida?',K.M+4,K.y+1);K.font('normal',11.5);doc.text(doc.splitTextToSize('Fale com '+(r?r.nome:'o responsável pelo PTS')+' ou com qualquer profissional da equipe no '+S.inst2+'.',K.W-8),K.M+4,K.y+7);
  K.rodape('Plano de cuidado entregue à família – '+dataExtenso()+' – Prontuário '+(p.prontuario||'—'));
  salvarArquivo('Plano_de_cuidado_'+nomeArq(p.nome)+'.pdf',K.blob());hist(p,'Plano de cuidado para a família gerado por '+me().nome);save(true);
}

/* ===== carta de contrarreferência ===== */
let cartaSrv=null;
const MOTIVOS_CARTA=['Acompanhamento na atenção básica','Acompanhamento em saúde mental','Inclusão em benefício ou programa social','Continuidade do cuidado após alta do CER','Apoio à escola / inclusão escolar','Outro'];
function resumoCasoTexto(p){const at=AREAS.filter(a=>p.equipe[a.k]&&!altaDe(p,a.k));
  return `Paciente em acompanhamento no ${S.inst2}${p.admissao?' desde '+fmtD(p.admissao):''}, com hipótese diagnóstica de ${p.hipotese||'—'}. Atendido(a) por: ${at.map(a=>a.nome).join(', ')||'—'}.`
    +(at.some(a=>objA(p.areas[a.k]))?'\nObjetivos atuais do PTS:\n'+at.filter(a=>objA(p.areas[a.k])).map(a=>'- '+a.nome+': '+objA(p.areas[a.k]).split('\n')[0]).join('\n'):'')}
function vCarta(p){
  const u=me(),d=dxOf(p),e=d.end||{},pode=(naEquipe(p,u.id)||ehCoord(u))&&!ehTI(u);
  if(!pode)return `<div class="callout info"><div>Só a equipe do PTS e a coordenação geram cartas de contrarreferência.</div></div>`;
  const servs=d.rede.filter(r=>r.nome);const sel=servs.find(r=>r.id===cartaSrv)||servs.find(r=>/UBS|USF|CRAS|CAPS/i.test(r.tipo+' '+r.nome))||null;
  return `<div class="pagehead"><div><h1>Carta de contrarreferência</h1><p>${esc(p.nome)} · o site monta a carta com os dados do PTS. Revise, complete e gere o PDF.</p></div></div>
  <section class="panel"><div class="panel-b"><form id="form-carta" class="fgrid" data-id="${p.id}">
   <label class="f c2" for="ct-srv">Serviço de destino<select id="ct-srv">${servs.map(r=>`<option value="${r.id}" ${sel&&sel.id===r.id?'selected':''}>${esc(r.tipo)} · ${esc(r.nome)}</option>`).join('')}<option value="" ${sel?'':'selected'}>Outro serviço (digitar)</option></select><span class="hint">Lista dos serviços vinculados na aba Diagnóstico ampliado.</span></label>
   <label class="f c2" for="ct-nome">Nome do serviço<input type="text" id="ct-nome" value="${esc(sel?sel.nome:'')}" required></label>
   <label class="f c2" for="ct-end">Endereço e telefone do serviço<input type="text" id="ct-end" value="${esc(sel?[sel.endereco&&(sel.endereco+(sel.bairro?' – '+sel.bairro:'')),sel.telefone].filter(Boolean).join(' · '):'')}"></label>
   <label class="f c2" for="ct-ac">Aos cuidados de (opcional)<input type="text" id="ct-ac" placeholder="Ex.: equipe de saúde da família, assistente social"></label>
   <label class="f c2" for="ct-mot">Motivo<select id="ct-mot">${MOTIVOS_CARTA.map(m=>`<option>${m}</option>`).join('')}</select></label>
   <label class="f c6" for="ct-res">Resumo do caso<textarea id="ct-res" rows="6">${esc(resumoCasoTexto(p))}</textarea></label>
   <label class="f c6" for="ct-sol">O que solicitamos<textarea id="ct-sol" rows="4" placeholder="Ex.: acompanhamento da família pela equipe de saúde da família, visita domiciliar e avaliação para o BPC."></textarea></label>
   <label class="f c6" for="ct-con">Contato para discutir o caso<input type="text" id="ct-con" value="${esc(u.nome+' ('+AREA[u.area].nome+(u.registro?', '+u.registro:'')+')')}"></label>
   <div class="c6 row"><button class="btn primary" type="submit">Gerar carta (PDF)</button><a class="btn ghost" href="#pts-${p.id}">Voltar ao PTS</a><span class="small muted">A carta tem dados de saúde do paciente: entregue só ao serviço de destino ou à família.</span></div>
  </form></div></section>
  <p class="small muted">Endereço do paciente usado na carta: ${esc([e.logradouro&&(e.logradouro+(e.numero?', '+e.numero:'')),e.bairro].filter(Boolean).join(' – ')||'não preenchido (aba Diagnóstico ampliado)')}.</p>`;
}
function gerarCarta(p,f){
  const K=pdfDoc();if(!K)return;const {doc}=K;const u=me(),d=dxOf(p),e=d.end||{};
  K.cabec('Carta de contrarreferência');
  K.texto('Campo Grande – MS, '+dataExtenso()+'.',{sz:10.5,depois:5});
  K.texto('Ao(À) '+f.nome,{sz:11,st:'bold',depois:.5});if(f.end)K.texto(f.end,{sz:10,cor:K.cinza,depois:.5});if(f.ac)K.texto('A/C: '+f.ac,{sz:10,depois:.5});K.y+=4;
  K.texto('Assunto: '+f.motivo,{sz:11,st:'bold',depois:5});
  K.texto('Prezada equipe,',{sz:11,depois:3});
  const end=[e.logradouro&&(e.logradouro+(e.numero?', '+e.numero:'')),e.bairro,e.cep&&'CEP '+e.cep].filter(Boolean).join(' – ');
  K.texto(`Encaminhamos ${p.nome.replace(/^\(Exemplo\)\s*/,'')}, nascido(a) em ${fmtD(p.nasc)} (${idade(p.nasc)}), prontuário ${p.prontuario||'—'} no ${S.inst2}${end?', residente em '+end:''}${e.telefone?', telefone '+e.telefone:''}, para ${f.motivo.charAt(0).toLowerCase()+f.motivo.slice(1)}.`,{sz:11,lh:5.4,depois:5});
  K.secao('Resumo do caso',{sz:11.5});K.texto(f.resumo,{sz:10.5,lh:5,depois:4});
  if(f.sol){K.secao('O que solicitamos',{sz:11.5});K.texto(f.sol,{sz:10.5,lh:5,depois:4})}
  K.texto('Colocamo-nos à disposição para discutir o caso e construir o cuidado em conjunto. Pedimos, se possível, um retorno sobre o acompanhamento.',{sz:10.5,lh:5,depois:3});
  if(f.con)K.texto('Contato: '+f.con,{sz:10.5,depois:3});
  K.texto('Atenciosamente,',{sz:10.5,depois:16});
  K.ensure(22);doc.setDrawColor(60);doc.line(K.M+K.W/2-45,K.y,K.M+K.W/2+45,K.y);K.y+=5;
  K.font('bold',10.5);K.ink();doc.text(u.nome,105,K.y,{align:'center'});K.y+=4.6;K.font('normal',9.5);doc.text(AREA[u.area].nome+(u.registro?' – '+u.registro:''),105,K.y,{align:'center'});K.y+=4.4;doc.text(S.inst2,105,K.y,{align:'center'});
  K.rodape('Documento com dados pessoais de saúde (LGPD). Uso restrito ao cuidado do paciente.');
  salvarArquivo('Carta_contrarreferencia_'+nomeArq(f.nome)+'_'+nomeArq(p.nome)+'.pdf',K.blob());
  hist(p,'Carta de contrarreferência gerada para '+f.nome+' por '+u.nome);save(true);toast('Carta gerada. Ela ficou registrada no histórico do PTS.');
}

/* ===== relatório de indicadores em PDF ===== */
function gerarRelatorio(){
  const K=pdfDoc();if(!K)return;const {doc}=K;const I=indicadores(),u=me();
  const per=indFiltro.meses?'últimos '+indFiltro.meses+' meses':'desde o início';
  const filtro=[I.area?AREA[I.area].nome:'Todas as áreas',indFiltro.prof&&prof(indFiltro.prof)?'PTS com '+prof(indFiltro.prof).nome:''].filter(Boolean).join(' · ');
  K.cabec('Relatório de indicadores do PTS',filtro+' · período: '+per);
  K.font('normal',9);K.cinza();doc.text('Gerado em '+dataExtenso()+' por '+u.nome+'.',K.M,K.y-3);K.y+=3;
  const pct=I.fechados.length?Math.round(100*I.noPrazo.length/I.fechados.length):null,R=I.res;
  const kpis=[[fmtDias(mediana(I.tAss)),'dias até a assinatura da família (mediana)'],[pct==null?'—':pct+'%','concluídos pela equipe no prazo'],[R.n?Math.round(100*R.sim/R.n)+'%':'—','das áreas alcançaram os objetivos'],[String(I.situacao.atrasado),'com preenchimento atrasado'],[String(I.situacao.renovar+I.renovarLogo.length),'a renovar (vencidos ou em 30 dias)']];
  const bw=(K.W-4*3)/5;kpis.forEach(([v,t],i)=>{const x=K.M+i*(bw+3);doc.setFillColor(238,244,251);doc.roundedRect(x,K.y,bw,24,2,2,'F');K.font('bold',17);K.azul();doc.text(v,x+3,K.y+9);K.font('normal',7.8);K.ink();doc.text(doc.splitTextToSize(t,bw-6),x+3,K.y+14.5)});
  K.y+=32;
  const barras=(linhas,o={})=>{K.font('normal',7.5);const subW=Math.max(0,...linhas.map(l=>l.sub?doc.getTextWidth(l.sub)+3:0)),lw=52,bwid=K.W-lw-16-subW,max=Math.max(1,...linhas.map(l=>l.v||0));linhas.forEach(l=>{K.ensure(7);K.font('normal',9.5);K.ink();doc.text(doc.splitTextToSize(l.rot,lw-2)[0],K.M,K.y+3.2);
    doc.setFillColor(236,238,241);doc.rect(K.M+lw,K.y,bwid,4.6,'F');if(l.v){doc.setFillColor(...(o.cor||[19,111,99]));doc.rect(K.M+lw,K.y,Math.max(.8,bwid*l.v/(o.max||max)),4.6,'F')}
    K.font('bold',9.5);doc.text(l.txt,K.M+lw+bwid+3,K.y+3.4);if(l.sub){K.font('normal',7.5);K.cinza();doc.text(l.sub,K.M+K.W,K.y+3.4,{align:'right'});K.ink()}K.y+=7});K.y+=4};
  K.secao('Situação dos PTS agora ('+I.todos.length+' no total)',{need:52});
  barras([['Em preenchimento',I.situacao.preenchimento],['Preenchimento atrasado',I.situacao.atrasado],['Aguardando assinaturas',I.situacao.assinaturas],['Assinados e vigentes',I.situacao.vigentes],['Vencidos (renovar)',I.situacao.renovar],['Encerrados (alta)',I.situacao.encerrados]].map(([rot,v])=>({rot,v,txt:String(v)})));
  K.secao('PTS abertos por mês',{need:48});
  {const h=26,n=I.meses.length,cw=K.W/n,max=Math.max(1,...I.meses.map(m=>m.n));I.meses.forEach((m,i)=>{const x=K.M+i*cw,bh=h*m.n/max;doc.setFillColor(19,111,99);if(m.n)doc.rect(x+cw*.2,K.y+h-bh,cw*.6,bh,'F');K.font('bold',8);K.ink();doc.text(String(m.n),x+cw/2,K.y+h-bh-1.2,{align:'center'});K.font('normal',7.5);K.cinza();doc.text(m.rot,x+cw/2,K.y+h+4,{align:'center'})});K.y+=h+11;K.ink()}
  K.secao('Resultados dos objetivos por área',{need:50});
  if(R.n){barras(R.porArea.filter(x=>x.n).map(x=>({rot:x.a.nome,v:Math.round(100*x.sim/x.n),txt:Math.round(100*x.sim/x.n)+'%',sub:`${x.sim} de ${x.n} alcançaram · ${x.parcial} em parte`})),{max:100});
    K.texto(`No total, ${R.n} avaliações de área no período: ${R.sim} alcançaram os objetivos, ${R.parcial} alcançaram em parte e ${R.nao} não alcançaram.`,{sz:9,cor:K.cinza,depois:4})}
  else K.texto('Nenhum resultado registrado no período. As áreas registram o resultado dos objetivos no PTS assinado, antes da renovação.',{sz:9.5,cor:K.cinza,depois:4});
  K.secao('Tempo de preenchimento por área (dias, em média)',{need:50});
  barras(I.porArea.map(x=>({rot:x.a.nome,v:x.media==null?null:Math.max(x.media,.01),txt:fmtDias(x.media),sub:x.n?x.n+' PTS':''})));
  K.secao('Áreas pendentes agora',{need:50});
  barras(I.porArea.map(x=>({rot:x.a.nome,v:x.pend,txt:String(x.pend)})),{cor:[190,120,30]});
  const at=[...I.atencao,...I.renovarLogo];
  K.secao('Pedem atenção ('+at.length+')',{need:24});
  if(at.length){const cols=[['Prontuário',30],['Responsável',62],['Situação',50],['Prazo / renovação',32]];const linha=(cs,head)=>{K.ensure(7);let x=K.M;K.font(head?'bold':'normal',9);if(head){doc.setFillColor(238,241,245);doc.rect(K.M,K.y-4,K.W,6,'F')}cs.forEach((c,i)=>{doc.text(doc.splitTextToSize(String(c),cols[i][1]-2)[0],x+1,K.y);x+=cols[i][1]});K.y+=6};
    linha(cols.map(c=>c[0]),true);at.forEach(p=>{const s=status(p);linha([p.prontuario||'—',prof(p.respId)?.nome||'—',s.t,s.venc?fmtD(s.venc):p.prazo?fmtD(p.prazo):'—'])});K.y+=2;
    K.texto('Os pacientes aparecem só pelo prontuário, para o relatório poder circular sem expor nomes.',{sz:8.5,cor:K.cinza})}
  else K.texto('Nenhum PTS pedindo atenção.',{sz:9.5,cor:K.cinza});
  K.rodape('PTS Compartilhado – indicadores calculados a partir dos PTS registrados no site.');
  salvarArquivo('Relatorio_indicadores_PTS_'+todayStr()+'.pdf',K.blob());
}

/* ===== eventos ===== */
const ptsDaTela=()=>{const m=location.hash.match(/^#(?:pts|ficha|carta)-(.+)$/);return m?ptsById(m[1]):null};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act^="res-"],[data-act=plano-familia],[data-act=ind-pdf],[data-carta-srv]');if(!b)return;
  if(b.dataset.cartaSrv!==undefined){cartaSrv=b.dataset.cartaSrv;return}
  const act=b.dataset.act;
  if(act==='ind-pdf'){e.preventDefault();gerarRelatorio();return}
  const p=ptsDaTela();if(!p)return;
  if(act==='plano-familia'){e.preventDefault();gerarPlanoFamilia(p);return}
  const k=b.dataset.area;
  if(act==='res-v'){if(resEdit){resEdit.v=b.value;const s=document.querySelector(`[data-act=res-salvar][data-area="${k}"]`);if(s)s.disabled=false}return}
  e.preventDefault();
  if(act==='res-escolher'){resEdit={pts:p.id,k,v:b.dataset.v,obs:''};render();document.getElementById('res-obs-'+k)?.focus();return}
  if(act==='res-editar'){const r=p.areas[k]?.resultado||{};resEdit={pts:p.id,k,v:r.v||'',obs:r.obs||''};render();return}
  if(act==='res-cancelar'){resEdit=null;render();return}
  if(act==='res-salvar'){if(!resEdit||!resEdit.v||!podeResultado(p,k))return;const obs=(document.getElementById('res-obs-'+k)?.value||'').trim();
    const ar=p.areas[k]||(p.areas[k]=novaArea());ar.resultado={v:resEdit.v,obs,em:nowISO(),por:me().id};
    hist(p,'Resultado dos objetivos de '+AREA[k].nome+': '+RES[resEdit.v].t.toLowerCase()+(obs?' ('+obs+')':'')+' – '+me().nome);resEdit=null;save(true);render();toast('Resultado registrado.');return}
});
document.addEventListener('input',e=>{if(resEdit&&e.target.id==='res-obs-'+resEdit.k)resEdit.obs=e.target.value});
document.addEventListener('change',e=>{
  if(e.target.id!=='ct-srv')return;const p=ptsDaTela();if(!p)return;const r=dxOf(p).rede.find(x=>x.id===e.target.value);cartaSrv=r?r.id:null;
  $('#ct-nome').value=r?r.nome:'';$('#ct-end').value=r?[r.endereco&&(r.endereco+(r.bairro?' – '+r.bairro:'')),r.telefone].filter(Boolean).join(' · '):'';if(!r)$('#ct-nome').focus()});
document.addEventListener('submit',e=>{
  if(e.target.id!=='form-carta')return;e.preventDefault();const p=ptsById(e.target.dataset.id);if(!p)return;
  const v=id=>($('#'+id)?.value||'').trim();const f={nome:v('ct-nome'),end:v('ct-end'),ac:v('ct-ac'),motivo:v('ct-mot'),resumo:v('ct-res'),sol:v('ct-sol'),con:v('ct-con')};
  if(!f.nome){toast('Informe o serviço de destino.');$('#ct-nome').focus();return}
  gerarCarta(p,f)});
// fecha o menu Documentos ao escolher um item ou clicar fora
document.addEventListener('click',e=>{document.querySelectorAll('details.menu-doc[open]').forEach(d=>{if(!d.contains(e.target)||e.target.closest('.menu-doc-l'))d.open=false})});
