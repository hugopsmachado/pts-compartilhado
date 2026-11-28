/* ---------- notificações (sininho) ----------
   Calculadas a partir dos dados que a pessoa já recebe; nada novo é guardado no servidor além de
   "visto até" (em S.lidos, com a chave NOTIF_KEY). Só entram PTS em que a pessoa é da equipe ou responsável. */
const NOTIF_KEY='__notif';
let notifAberto=false,notifVistoAntes='';
function notifVistoEm(){return ((S.lidos||{})[S.currentUser]||{})[NOTIF_KEY]||''}
function marcarNotifVistas(){S.lidos=S.lidos||{};S.lidos[S.currentUser]=S.lidos[S.currentUser]||{};S.lidos[S.currentUser][NOTIF_KEY]=nowISO();save()}
function diasAntes(dia,n){const d=new Date(dia.slice(0,10)+'T08:00:00');d.setDate(d.getDate()-n);return d.toISOString()}
function notificacoes(){
  const u=me();if(!u||ehTI(u))return [];
  const out=[],add=(em,tipo,html,href,aba)=>{if(em&&em<=nowISO())out.push({em,tipo,html,href,aba})};
  const hoje=todayStr();
  for(const p of S.pts){
    if(!podeVer(p,u))continue;
    const resp=p.respId===u.id,meu=AREAS.find(a=>p.equipe[a.k]===u.id);
    if(!resp&&!meu)continue;
    const nm=`<b>${esc(p.nome)}</b>`,quem=id=>`<b>${esc(prof(id)?.nome||'Alguém')}</b>`;
    for(const m of p.mensagens||[])if(m.autorId!==u.id)
      add(m.em,'msg',`${quem(m.autorId)} escreveu na discussão de ${nm}: “${esc(String(m.texto||'').slice(0,90))}${String(m.texto||'').length>90?'…':''}”`,'#pts-'+p.id,'discussao');
    if(resp)AREAS.forEach(a=>{const ar=p.areas[a.k],pid=p.equipe[a.k];
      if(ar&&ar.concluidoEm&&pid&&pid!==u.id)add(ar.concluidoEm,'area',`${quem(pid)} concluiu ${a.nome} em ${nm}`,'#pts-'+p.id,'objetivos')});
    for(const t of p.trocas||[]){if(t.porId===u.id)continue;
      if(t.para===u.id)add(t.registradoEm,'troca',`Você entrou na equipe de ${nm}, em ${AREA[t.area]?.nome||''}${t.de?', no lugar de '+quem(t.de):''}.`,'#pts-'+p.id,'objetivos');
      else if(resp)add(t.registradoEm,'troca',`${AREA[t.area]?.nome||''} de ${nm}: ${quem(t.de)} → ${quem(t.para)}.`,'#pts-'+p.id,'objetivos')}
    const st=status(p);
    if(st.k==='gov'&&govFaltam(p).some(x=>x.profId===u.id)){
      const fim=AREAS.map(a=>p.areas[a.k]?.concluidoEm).filter(Boolean).sort().pop();
      add(fim,'assinar',`Todas as áreas concluíram ${nm}. Falta a sua assinatura.`,'#ficha-'+p.id)}
    if(st.k==='ready'&&resp){const fim=AREAS.map(a=>p.areas[a.k]?.concluidoEm).filter(Boolean).sort().pop();
      add(fim,'familia',`${nm} está pronto para a assinatura da família.`,'#ficha-'+p.id)}
    if(p.assinadoEm&&!resp)add(p.assinadoEm+(p.assinadoEm.length<=10?'T12:00:00':''),'assinado',`${nm} foi assinado pela família.`,'#pts-'+p.id);
    if(meu&&!p.assinadoEm&&!p.encerradoEm&&!p.areas[meu.k]?.concluidoEm&&!altaDe(p,meu.k)&&p.prazo){
      if(p.prazo<hoje)add(p.prazo+'T08:00:00','prazo',`O prazo de ${nm} venceu em ${fmtD(p.prazo)} e a sua área ainda está pendente.`,'#pts-'+p.id,'objetivos');
      else if(diasAntes(p.prazo,3)<=nowISO())add(diasAntes(p.prazo,3),'prazo',`O prazo de ${nm} vence em ${fmtD(p.prazo)}. A sua área ainda está pendente.`,'#pts-'+p.id,'objetivos')}
    if(resp&&st.venc&&!p.encerradoEm){const aviso=diasAntes(st.venc,30);
      add(aviso,'renovar',st.k==='late'?`${nm} passou de 12 meses. Abra um novo PTS para continuar.`:`${nm} completa 12 meses em ${fmtD(st.venc)}. Prepare a renovação.`,'#pts-'+p.id)}
  }
  for(const c of cobrancasPara(u.id)){const pc=ptsById(c.ptsId);if(pc)add(c.em,'cob',`<b>${esc(prof(c.deId)?.nome||'Supervisão')}</b> cobrou: ${esc(c.texto)} em <b>${esc(pc.nome)}</b>`,(c.tipo==='obj'?'#pts-':'#ficha-')+pc.id,'objetivos')}
  for(const x of pedidosPara(u.id))add(x.criadoEm,'pedido',`${`<b>${esc(prof(x.solicitanteId)?.nome||'Alguém')}</b>`} pediu que você abra o PTS de <b>${esc(x.nome)}</b>`,'#pedidos');
  const corte=new Date(Date.now()-90*86400000).toISOString();
  return out.filter(x=>x.em>=corte).sort((a,b)=>a.em<b.em?1:-1).slice(0,50)}
const NOTIF_ICONE={msg:'<path d="M4 5h16v11H8l-4 4z"/>',area:'<path d="m5 12 4 4 10-10"/>',assinar:'<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>',familia:'<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>',
  assinado:'<path d="m5 12 4 4 10-10"/>',prazo:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',renovar:'<path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/>',
  cob:'<path d="M12 4v10M12 18v2"/>',pedido:'<path d="M12 5v14M5 12h14"/>',troca:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>'};
function notifBotao(){const u=me();if(!u||ehTI(u))return '';const visto=notifVistoEm(),lista=notificacoes(),n=lista.filter(x=>x.em>visto).length;
  return `<div class="notif"><button class="btn ghost notif-btn" data-act="notif" aria-expanded="${notifAberto}" aria-label="Notificações${n?': '+n+' novas':''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 1 1 12 0c0 4 2 6 2 6H4s2-2 2-6M10 20a2 2 0 0 0 4 0"/></svg>${n?`<span class="notif-n">${n>9?'9+':n}</span>`:''}</button>${notifAberto?notifPainel(lista):''}</div>`}
function notifPainel(lista){
  return `<div class="notif-painel" role="dialog" aria-label="Notificações"><div class="notif-h"><b>Notificações</b><button class="btn ghost sm" data-act="notif">Fechar</button></div>
  ${lista.length?`<ul>${lista.map(x=>`<li class="${x.em>notifVistoAntes?'nova':''}"><button data-act="notif-abrir" data-href="${x.href}" data-aba="${x.aba||''}"><svg viewBox="0 0 24 24" aria-hidden="true">${NOTIF_ICONE[x.tipo]||''}</svg><span><span class="t">${x.html}</span><span class="q">${haDias(x.em)}</span></span></button></li>`).join('')}</ul>`:'<p class="notif-vazio">Nada por aqui ainda.</p>'}</div>`}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act=notif],[data-act=notif-abrir]');
  if(!b){if(notifAberto&&!e.target.closest('.notif-painel')){notifAberto=false;render()}return}
  if(b.dataset.act==='notif'){notifAberto=!notifAberto;if(notifAberto){notifVistoAntes=notifVistoEm();marcarNotifVistas()}render();return}
  notifAberto=false;if(b.dataset.aba&&b.dataset.href.startsWith('#pts-'))ptsTab={id:b.dataset.href.slice(5),tab:b.dataset.aba};
  if(location.hash===b.dataset.href)render();else location.hash=b.dataset.href});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&notifAberto){notifAberto=false;render()}});
