/* ---------- troca de profissional numa área ----------
   Ex.: rodízio de residentes. Funciona também com o PTS assinado: a ficha assinada continua com os nomes
   de quem assinou (equipeAssinada) e quem entra passa a acompanhar o PTS dali em diante. */
let trocaForm=null;
function fichaVista(p){return p.assinadoEm&&p.equipeAssinada?{...p,equipe:p.equipeAssinada}:p}
function podeTrocar(p,k,u){u=u||me();return !!p.equipe[k]&&!p.encerradoEm&&!ehSup(u)&&!ehTI(u)&&(p.respId===u.id||ehCoord(u)||p.equipe[k]===u.id)}
function trocarProfissional(p,k,novo,data,obs,levarResp){
  const u=me(),ant=p.equipe[k];if(!novo||novo===ant)return;
  if(p.assinadoEm&&!p.equipeAssinada)p.equipeAssinada={...p.equipe};
  if(!p.assinadoEm){
    // a área já concluída continua concluída: quem entra assume o que foi escrito e pode reabrir para ajustar
    if(govIniciado(p))govReset(p,'profissional de '+AREA[k].nome+' trocado');
    const ar=p.areas[k];if(ar&&ar.assinatura&&!GOV()){ar.assinatura=null;ar.concluidoEm=null}
  }
  p.equipe[k]=novo;
  p.trocas=Array.isArray(p.trocas)?p.trocas:[];
  p.trocas.push({id:uid(),area:k,de:ant,para:novo,em:data,registradoEm:nowISO(),porId:u.id,obs:obs||''});
  const txt=`${AREA[k].nome}: ${prof(ant)?.nome||'—'} → ${prof(novo)?.nome||'—'}, a partir de ${fmtD(data)}${obs?' ('+obs+')':''}.`;
  hist(p,'Troca de profissional. '+txt);
  p.mensagens.push({id:uid(),autorId:u.id,texto:'Registro automático: troca de profissional. '+txt,em:nowISO()});
  if(levarResp&&ant===p.respId)trocarResp(p,novo);
}
function trocaFormHTML(p,k){
  const ant=p.equipe[k],cand=S.profs.filter(x=>x.area===k&&x.id!==ant&&!ehTI(x));
  const bloqueio=!p.assinadoEm&&govIniciado(p)&&p.respId!==me().id&&!ehCoord(me());
  if(bloqueio)return `<div class="signpanel"><p class="small" style="margin:0">As assinaturas gov.br deste PTS já começaram. Peça ao responsável pelo PTS (${esc(prof(p.respId)?.nome||'')}) para fazer a troca, porque a ficha precisa ser gerada de novo.</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" type="button" data-act="troca-cancelar">Fechar</button></div></div>`;
  return `<form class="signpanel stack" id="form-troca" data-pts="${p.id}" data-area="${k}" novalidate>
   <b>Trocar o profissional de ${AREA[k].nome}</b>
   <div class="fgrid">
    <label class="f c3" for="tr-novo">Quem passa a atender<select id="tr-novo" required>${cand.length?`<option value="">Escolha</option>${cand.map(x=>`<option value="${x.id}">${esc(x.nome)}</option>`).join('')}`:'<option value="">Nenhum outro profissional de '+AREA[k].nome+' cadastrado</option>'}</select></label>
    <label class="f c3" for="tr-data">A partir de<input type="date" id="tr-data" value="${todayStr()}"></label>
    <label class="f c6" for="tr-obs">Observação (opcional)<input type="text" id="tr-obs" placeholder="Ex.: rodízio da residência"></label>
   </div>
   ${ant===p.respId?`<label for="tr-resp" style="display:flex;flex-direction:row;align-items:flex-start;gap:8px;font-size:13px;font-weight:400;color:var(--ink)"><input type="checkbox" id="tr-resp" checked style="margin-top:3px;flex:none">${esc(prof(ant)?.nome||'')} também é responsável pelo PTS. Passar a responsabilidade para quem entra.</label>`:''}
   <p class="small muted" style="margin:0">${p.assinadoEm?'A ficha assinada continua valendo, com os nomes de quem assinou. Quem entra passa a ver e acompanhar o PTS; na renovação, a ficha nova sai com a equipe atual.':'O que já foi escrito nesta área continua. Quem entra assume a área e pode reabrir para ajustar.'} ${esc(prof(ant)?.nome||'')} deixa de ver o PTS, a não ser que esteja na equipe por outra área.</p>
   <div class="row" style="justify-content:flex-end;gap:8px"><button class="btn ghost" type="button" data-act="troca-cancelar">Cancelar</button><button class="btn primary" type="submit" ${cand.length?'':'disabled'}>Confirmar troca</button></div>
  </form>`}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act=troca-abrir],[data-act=troca-cancelar]');if(!b)return;
  const m=route().match(/^pts-(.+)$/);
  if(b.dataset.act==='troca-abrir'&&m){trocaForm={pts:m[1],k:b.dataset.area};altaForm=null}else trocaForm=null;
  render()});
document.addEventListener('submit',e=>{
  if(e.target.id!=='form-troca')return;e.preventDefault();
  const f=e.target,p=ptsById(f.dataset.pts),k=f.dataset.area,novo=$('#tr-novo').value;
  if(!p||!novo){toast('Escolha quem passa a atender.');return}
  const nome=prof(novo)?.nome||'';
  trocarProfissional(p,k,novo,$('#tr-data').value||todayStr(),$('#tr-obs').value.trim(),!!$('#tr-resp')?.checked);
  trocaForm=null;save(true);render();toast(nome+' agora está na equipe, em '+AREA[k].nome+'.')});
