/* ---------- eventos ---------- */
function ptsAtual(){const m=route().match(/^pts-(.+)$/);return m?ptsById(m[1]):null}
function redesenhar(p,qual){if(qual.includes('g')){const el=$('#dx-geno');if(el)el.innerHTML=genoSVG(p)}if(qual.includes('e')){const el=$('#dx-eco');if(el)el.innerHTML=ecoSVG(p)}if(qual.includes('s')){const el=$('#dx-sug');if(el)el.innerHTML=sugHTML(p,!p.assinadoEm)}}
function setPath(o,path,v){const k=path.split('.');let t=o;for(let i=0;i<k.length-1;i++){t[k[i]]=t[k[i]]||{};t=t[k[i]]}t[k[k.length-1]]=v}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-dx]');if(!b)return;const act=b.dataset.dx;
  if(act==='diradd'||act==='dirrm'){
    if(act==='dirrm'){if(b.dataset.ok){S.rede=S.rede.filter(x=>x.id!==b.dataset.id);save(true);render()}else{b.dataset.ok='1';b.textContent='Confirmar'}return}
    const nome=$('#dir-nome').value.trim();if(!nome){toast('Informe o nome do serviço.');return}
    S.rede.push({id:'d'+uid(),tipo:$('#dir-tipo').value,nome,endereco:$('#dir-end').value.trim(),bairro:$('#dir-bairro').value.trim(),regiao:$('#dir-reg').value,telefone:$('#dir-tel').value.trim()});save(true);render();toast('Serviço cadastrado.');return}
  const p=ptsAtual();if(!p)return;const d=dxOf(p);
  if(act==='pdf'){await gerarFolha(p);return}
  if(act==='sugmais'){sugAberto[b.dataset.tipo]=true;redesenhar(p,'s');return}
  if(act==='famadd'){d.familia.push({id:uid(),nome:'',par:'mae',sexo:'',idade:'',moraJunto:true,cuidador:false,falecido:false});save(true);render();setTimeout(()=>{const ins=document.querySelectorAll('[data-fam][data-k=nome]');ins[ins.length-1]?.focus()},0);return}
  if(act==='famrm'){d.familia=d.familia.filter(x=>x.id!==b.dataset.id);save(true);render();return}
  if(act==='redeadd'){d.rede.push({id:uid(),tipo:'Escola',nome:'',telefone:'',vinculo:'moderado',obs:''});save(true);render();setTimeout(()=>{const ins=document.querySelectorAll('[data-rd][data-k=nome]');ins[ins.length-1]?.focus()},0);return}
  if(act==='rederm'){d.rede=d.rede.filter(x=>x.id!==b.dataset.id);save(true);render();return}
  if(act==='link'){const u=S.rede.find(x=>x.id===b.dataset.dir);if(!u)return;d.rede.push({id:uid(),dirId:u.id,tipo:u.tipo,nome:u.nome,endereco:u.endereco,bairro:u.bairro,telefone:u.telefone,vinculo:'moderado',obs:''});hist(p,u.tipo+' vinculada: '+u.nome);save(true);render();toast(u.tipo+' vinculada ao paciente. Ajuste o vínculo no ecomapa.');return}
  if(act==='pladd'){p.plano.push({id:uid(),acao:'',resp:'',prazo:'',situacao:'a iniciar'});save(true);render();setTimeout(()=>{const ins=document.querySelectorAll('[data-pl][data-k=acao]');ins[ins.length-1]?.focus()},0);return}
  if(act==='plrm'){p.plano=p.plano.filter(x=>x.id!==b.dataset.id);save(true);render();return}
});
function dxInput(e,fim){
  const t=e.target,p=ptsAtual();
  if(t.id==='dir-filtro'||t.id==='dir-ftipo'){filtrarDir();return}
  if(!p)return;const d=dxOf(p);
  if(t.dataset.dg){setPath(d,t.dataset.dg,t.value);save();if(fim&&/end\.(bairro|regiao|logradouro|numero)/.test(t.dataset.dg))redesenhar(p,'s');if(fim&&/sexoPac|uniaoPais/.test(t.dataset.dg))redesenhar(p,'g');if(t.dataset.dg==='end.bairro'){const bi=$('#dx-binfo');if(bi)bi.textContent=bairroHint(t.value)}if(fim&&t.dataset.dg==='end.bairro'){const sel=$('#dx-reg');if(sel&&sel.options[0])sel.options[0].textContent=regiaoDoBairro(t.value)?'Automática: '+regiaoDoBairro(t.value):'Não sei / automática'}return}
  if(t.dataset.fam){const f=d.familia.find(x=>x.id===t.dataset.fam);if(!f)return;f[t.dataset.k]=t.type==='checkbox'?t.checked:t.value;save();if(fim){if(t.dataset.k==='par'){render();return}redesenhar(p,'ge')}return}
  if(t.dataset.rd){const r=d.rede.find(x=>x.id===t.dataset.rd);if(!r)return;r[t.dataset.k]=t.value;save();if(fim)redesenhar(p,'e');return}
  if(t.dataset.pl){const a=p.plano.find(x=>x.id===t.dataset.pl);if(a){a[t.dataset.k]=t.value;save()}return}
  if(t.dataset.pc){p.pact[t.dataset.pc]=t.value;save();return}
}
document.addEventListener('input',e=>dxInput(e,false));
document.addEventListener('change',e=>dxInput(e,true));
function filtrarDir(){const q=normB($('#dir-filtro')?.value||''),tp=$('#dir-ftipo')?.value||'';let n=0;document.querySelectorAll('#dir-body tr[data-q]').forEach(tr=>{const ok=(!q||tr.dataset.q.includes(q))&&(!tp||tr.dataset.t===tp);tr.hidden=!ok;if(ok)n++});const el=$('#dir-n');if(el)el.textContent=n+' serviço'+(n===1?'':'s')}
function vRede(){
  return `<section class="panel"><div class="panel-h"><h2>Rede de serviços (contrarreferência)</h2><span class="small muted">Usada para sugerir UBS, CRAS e CAPS pelo endereço do paciente</span></div>
   <div class="panel-b small muted" style="padding-bottom:0">Dados iniciais: páginas oficiais das unidades da SESAU/Prefeitura de Campo Grande (UBS/USF e CAPS III Vila Margarida), lista de CAPS da SES-MS (2020) e lista de CRAS (2024), com telefones dos CRAS do manual da rede da SED-MS (2019). Confira os telefones antes de usar e corrija aqui quando mudar.</div>
   <div class="toolbar"><input type="search" id="dir-filtro" placeholder="Buscar por nome ou bairro" aria-label="Buscar serviço"><select id="dir-ftipo" aria-label="Tipo"><option value="">Todos os tipos</option>${['UBS','CRAS','CAPS','CREAS','Outro'].map(t=>`<option>${t}</option>`).join('')}</select><span class="small muted" id="dir-n" style="margin-left:auto"></span></div>
   <div class="tbl-wrap" style="max-height:420px;overflow:auto"><table><thead><tr><th>Tipo</th><th>Serviço</th><th>Endereço</th><th>Região</th><th>Telefone</th><th></th></tr></thead><tbody id="dir-body">
   ${S.rede.slice().sort((a,b)=>a.tipo.localeCompare(b.tipo)||a.nome.localeCompare(b.nome)).map(x=>`<tr data-q="${esc(normB(x.nome+' '+x.bairro))}" data-t="${esc(x.tipo)}"><td><span class="tag">${esc(x.tipo)}</span></td><td><b>${esc(x.nome)}</b></td><td>${esc(x.endereco||'—')}<span class="sub">${esc(x.bairro||'')}</span></td><td>${esc(x.regiao||'—')}</td><td class="num">${esc(x.telefone||'—')}</td><td class="act"><button class="btn sm ghost" data-dx="dirrm" data-id="${x.id}">Remover</button></td></tr>`).join('')}
   </tbody></table></div>
   <div class="panel-b" style="border-top:1px solid var(--line)"><div class="fgrid">
    <label class="f" for="dir-tipo">Tipo<select id="dir-tipo">${['UBS','CRAS','CAPS','CREAS','Outro'].map(t=>`<option>${t}</option>`).join('')}</select></label>
    <label class="f c2" for="dir-nome">Nome<input type="text" id="dir-nome"></label>
    <label class="f c3" for="dir-end">Endereço<input type="text" id="dir-end"></label>
    <label class="f c2" for="dir-bairro">Bairro<input type="text" id="dir-bairro"></label>
    <label class="f c2" for="dir-reg">Região<select id="dir-reg"><option value="">—</option>${REGIOES.map(r=>`<option>${r}</option>`).join('')}</select></label>
    <label class="f c2" for="dir-tel">Telefone<input type="text" id="dir-tel"></label>
    <div class="c6"><button class="btn primary" data-dx="diradd">Cadastrar serviço</button></div>
   </div></div></section>`;
}
