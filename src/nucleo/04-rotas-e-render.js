/* ---------- roteamento e renderização ---------- */
function route(){return (location.hash||'#painel').slice(1)}
function render(){
  const r=route();
  if(!S.currentUser||!prof(S.currentUser))return;
  const rot=p=>p.papel==='sup'?' (supervisão)':p.papel==='coord'?' (coordenação)':'';
  $('#user-select').innerHTML=AREAS.map(a=>{const ps=S.profs.filter(p=>p.area===a.k);return ps.length?`<optgroup label="${a.nome}">${ps.map(p=>`<option value="${p.id}" ${p.id===S.currentUser?'selected':''}>${esc(p.nome)}${rot(p)}</option>`).join('')}</optgroup>`:''}).join('')+(()=>{const ps=S.profs.filter(p=>p.area==='ti');return ps.length?`<optgroup label="TI">${ps.map(p=>`<option value="${p.id}" ${p.id===S.currentUser?'selected':''}>${esc(p.nome)}</option>`).join('')}</optgroup>`:''})();
  if(!prof(S.currentUser)&&S.profs[0])S.currentUser=S.profs[0].id;
  const npd=pedidosPara(S.currentUser).length;
  const sec=r==='indicadores'?'indicadores':r==='supervisao'?'supervisao':r.startsWith('equipe')?'equipe':r==='verificar'?'verificar':(r==='pedidos'||r==='pedir')?'pedidos':(r==='lista'||/^(pts|ficha|editar|novo|carta)/.test(r))?'lista':'painel';
  const IC={painel:'<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',lista:'<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M9 3h6v3H9zM8.5 11h7M8.5 15h5"/>',pedidos:'<path d="M3 13h5l1.5 2.5h5L16 13h5"/><path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',equipe:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.6c1.6.6 2.6 2 3 4.4"/>',indicadores:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',supervisao:'<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',verificar:'<path d="M12 3 5 6v5c0 4.4 3 8.2 7 9.5 4-1.3 7-5.1 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'};
  const L=(k,t,extra)=>`<a href="#${k}" class="${sec===k?'on':''}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${t}${extra||''}</a>`;
  const uM=me();const nPend=ehCoord(uM)?pendencias(uM).length:0;
  $('#tabs').innerHTML=ehTI(uM)?`<div class="grp">Suporte</div>${L('painel','Início')}${L('equipe','Equipe e contas')}<a href="https://hugopsmachado.github.io/pts-compartilhado/tutoriais.html" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>Tutoriais em vídeo</a>`
   :ehSup(uM)?`<div class="grp">Supervisão</div>${L('painel','Pendências da equipe')}${L('indicadores','Indicadores')}${L('lista','Projetos terapêuticos')}<div class="grp">Cadastros</div>${L('equipe','Equipe e configurações')}<div class="grp">Ferramentas</div>${L('verificar','Verificar assinatura')}<a href="https://hugopsmachado.github.io/pts-compartilhado/tutoriais.html" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>Tutoriais em vídeo</a>`
   :`<div class="grp">Atendimento</div>${L('painel','Início')}${L('lista','Projetos terapêuticos')}${L('pedidos','Pedidos de abertura',npd?`<span class="navcount" aria-label="${npd} para você">${npd}</span>`:'')}${ehCoord(uM)?L('supervisao','Supervisão',nPend?`<span class="navcount" aria-label="${nPend} pendências">${nPend}</span>`:'')+L('indicadores','Indicadores'):''}<div class="grp">Cadastros</div>${L('equipe','Equipe e configurações')}<div class="grp">Ferramentas</div>${L('verificar','Verificar assinatura')}<a href="https://hugopsmachado.github.io/pts-compartilhado/tutoriais.html" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/></svg>Tutoriais em vídeo</a>`;
  const u=me();$('#sb-who').innerHTML=`<button class="sb-perfil" data-act="perfil" title="Meu perfil: trocar a foto">${avatarHTML(u)}<span style="min-width:0"><b>${esc(u.nome)}</b><span>${esc(ehTI(u)?'TI (suporte técnico)':ehSup(u)?'Supervisão · '+AREA[u.area].nome:ehCoord(u)?'Coordenação · '+AREA[u.area].nome:AREA[u.area].nome)}</span></span><span class="edit">Perfil</span></button>`;
  const mm=r.match(/^(pts|ficha|editar|carta)-(.+)$/);const pp=mm?ptsById(mm[2]):null;
  const C=(h,t)=>h?`<a href="#${h}">${esc(t)}</a>`:`<b>${esc(t)}</b>`;const SEP='<span class="sep">/</span>';
  let cr=[];
  if(pp){cr=[C('lista','Projetos terapêuticos'),mm[1]==='pts'?C(null,pp.nome):C('pts-'+pp.id,pp.nome)];if(mm[1]==='ficha')cr.push(C(null,'Ficha e assinaturas'));if(mm[1]==='editar')cr.push(C(null,'Editar'));if(mm[1]==='carta')cr.push(C(null,'Carta de contrarreferência'))}
  else if(r.startsWith('novo'))cr=[C('lista','Projetos terapêuticos'),C(null,'Novo PTS')];
  else if(r==='pedir')cr=[C('pedidos','Pedidos de abertura'),C(null,'Novo pedido')];
  else cr=[C(null,{indicadores:'Indicadores',supervisao:'Supervisão',lista:'Projetos terapêuticos',pedidos:'Pedidos de abertura',equipe:'Equipe e configurações',verificar:'Verificar assinatura'}[sec]||'Início')];
  $('#crumb').innerHTML=cr.join(SEP);
  $('#notif-area').innerHTML=notifBotao();
  $('#top-actions').innerHTML=!ehTI(uM)&&!ehSup(uM)&&(sec==='painel'||sec==='lista'&&!pp&&!r.startsWith('novo')||r==='pedidos')?`<button class="btn" data-go="pedir">Pedir abertura de PTS</button><button class="btn primary" data-go="novo">Novo PTS</button>`:'';
  if(ehTI(uM)&&!['painel','equipe','verificar'].includes(r)){location.hash='#painel';return}
  if((r==='indicadores'||r==='supervisao')&&!supAreas(uM).length){location.hash='#painel';return}
  let html;const m=r.match(/^(pts|ficha|editar|carta)-(.+)$/);
  if(m){const p=ptsById(m[2]);html=!p?`<div class="empty">PTS não encontrado. <a href="#painel">Voltar ao painel</a></div>`:!podeVer(p)?`<div class="callout info"><div><b>Você não faz parte da equipe deste PTS.</b> Por proteção dos dados do paciente, cada profissional só vê os PTS em que atende. <a href="#painel">Voltar ao início</a></div></div>`:m[1]==='pts'?vPTS(p):m[1]==='ficha'?vFicha(p):m[1]==='carta'?vCarta(p):(p.respId===S.currentUser&&!p.assinadoEm?vForm(p):vPTS(p))}
  else if(r==='novo')html=vForm(null);
  else if(r.startsWith('novo-')){const pd=pedById(r.slice(5));html=pd&&pd.status==='aguardando'?vForm(null,pd):vForm(null)}
  else if(r==='pedir')html=vPedir();
  else if(r==='pedidos')html=vPedidos();
  else if(r==='equipe')html=vEquipe();
  else if(r==='verificar')html=vVerificar();
  else if(r==='lista')html=vLista();
  else if(r==='indicadores')html=supAreas(uM).length?vIndicadores():vPainel();
  else if(r==='supervisao')html=supAreas(uM).length?vSupervisao():vPainel();
  else html=ehTI(uM)?vTI():ehSup(uM)?vSupervisao():vPainel();
  html=html.replace(/<div><a href="[^"]*" class="small">← [^<]*<\/a>(<div class="eyebrow" style="margin-top:8px">)?/g,(m0,g)=>g?'<div><div class="eyebrow">':'<div>');
  // se a pessoa estava digitando num filtro, o foco volta para ele depois de redesenhar
  const fa=document.activeElement,fk=fa&&fa.dataset&&fa.dataset.flt?{t:fa.dataset.flt,k:fa.dataset.k,i:fa.selectionStart}:null;
  $('#app').innerHTML=html;
  aplicarTodosFiltros();
  if(fk){const el=document.querySelector(`[data-flt="${fk.t}"][data-k="${fk.k}"]`);if(el){el.focus();if(fk.i!=null&&el.setSelectionRange)try{el.setSelectionRange(fk.i,fk.i)}catch(e){}}}
  if(r==='equipe')filtrarDir();
  if(typeof srvPosRender==='function')srvPosRender(r);
  if(signing){initPad();setTimeout(()=>document.getElementById('signpanel')?.scrollIntoView({block:'nearest'}),0)}
}
window.addEventListener('hashchange',()=>{encaminhando=null;render();window.scrollTo(0,0)});
