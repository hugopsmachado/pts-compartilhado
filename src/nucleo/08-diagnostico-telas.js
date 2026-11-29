/* ---------- telas ---------- */
const DX_TEXTOS=[['historico','Queixa, situação e histórico resumido','O que trouxe o paciente ao CER, como a situação se desenvolveu, diagnósticos e internações relevantes.'],['contexto','Contexto familiar e social','Com quem mora, quem é o cuidador principal, moradia, rotina da família, acesso ao serviço (transporte, distância).'],['rotina','Escola, trabalho e rotina','Frequenta escola/creche? Trabalha? Benefícios (BPC etc.)? Atividades do dia a dia.'],['acoes','Ações e cuidados já realizados','Tratamentos, terapias e encaminhamentos que já aconteceram, aqui ou em outros serviços.'],['vulnerabilidades','Riscos e vulnerabilidades','Fatores que aumentam o risco: sobrecarga do cuidador, barreiras de acesso, isolamento, conflitos, condições de moradia…'],['potencialidades','Potencialidades','O que ajuda e fortalece: desejos do paciente, vínculos, rede de apoio, habilidades, interesses.']];
function vDiag(p){
  const d=dxOf(p),e=d.end,ed=!p.assinadoEm;const ro=ed?'':'readonly';const dis=ed?'':'disabled';
  const bairros=[...new Set([...bairrosIdx().nomes,...S.rede.map(x=>x.bairro).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt'));
  const famRows=d.familia.map(f=>`<tr><td><input type="text" data-fam="${f.id}" data-k="nome" value="${esc(f.nome)}" aria-label="Nome" ${ro}></td>
    <td><select data-fam="${f.id}" data-k="par" aria-label="Parentesco" ${dis}>${PARENTESCOS.map(([k,t])=>`<option value="${k}" ${f.par===k?'selected':''}>${t}</option>`).join('')}</select></td>
    <td>${SEXO_FIXO[f.par]?`<span class="muted small">${SEXO_FIXO[f.par]==='M'?'Masc.':'Fem.'}</span>`:`<select data-fam="${f.id}" data-k="sexo" aria-label="Sexo" ${dis}><option value="">—</option><option value="M" ${f.sexo==='M'?'selected':''}>Masc.</option><option value="F" ${f.sexo==='F'?'selected':''}>Fem.</option></select>`}</td>
    <td><input type="text" inputmode="numeric" data-fam="${f.id}" data-k="idade" value="${esc(f.idade??'')}" style="width:56px" aria-label="Idade" ${ro}></td>
    <td class="ck"><input type="checkbox" data-fam="${f.id}" data-k="moraJunto" ${f.moraJunto?'checked':''} aria-label="Mora com o paciente" ${dis}></td>
    <td class="ck"><input type="checkbox" data-fam="${f.id}" data-k="cuidador" ${f.cuidador?'checked':''} aria-label="Cuidador principal" ${dis}></td>
    <td class="ck"><input type="checkbox" data-fam="${f.id}" data-k="falecido" ${f.falecido?'checked':''} aria-label="Falecido" ${dis}></td>
    <td class="act">${ed?`<button class="btn sm ghost" data-dx="famrm" data-id="${f.id}" aria-label="Remover">Remover</button>`:''}</td></tr>`).join('');
  const redeRows=d.rede.map(r=>`<tr><td><select data-rd="${r.id}" data-k="tipo" aria-label="Tipo" ${dis}>${TIPOS_REDE.map(t=>`<option ${r.tipo===t?'selected':''}>${t}</option>`).join('')}</select></td>
    <td><input type="text" data-rd="${r.id}" data-k="nome" value="${esc(r.nome)}" aria-label="Nome" ${ro}>${r.nome?`<a class="small carta-lk" href="#carta-${p.id}" data-carta-srv="${r.id}">Carta de contrarreferência</a>`:''}${r.endereco?`<span class="sub">${esc(r.endereco)}${r.bairro?' – '+esc(r.bairro):''}</span>`:''}</td>
    <td><input type="text" data-rd="${r.id}" data-k="telefone" value="${esc(r.telefone||'')}" aria-label="Telefone" ${ro}></td>
    <td><select data-rd="${r.id}" data-k="vinculo" aria-label="Vínculo" ${dis}>${VINC.map(([k,t])=>`<option value="${k}" ${r.vinculo===k?'selected':''}>${t}</option>`).join('')}</select></td>
    <td><input type="text" data-rd="${r.id}" data-k="obs" value="${esc(r.obs||'')}" placeholder="Ex.: acompanha vacinação" aria-label="Observação" ${ro}></td>
    <td class="act">${ed?`<button class="btn sm ghost" data-dx="rederm" data-id="${r.id}">Remover</button>`:''}</td></tr>`).join('');
  return `<div class="stack">
  ${ed?'':'<div class="callout late"><div><b>Somente leitura.</b> Este PTS já foi assinado pelo paciente/responsável. Para mudar, abra um novo PTS (renovação).</div></div>'}
  <div class="callout info"><div>Esta aba gera a <b>folha complementar</b> do PTS, impressa junto com a ficha. Qualquer profissional pode preencher.</div><button class="btn primary" data-dx="pdf">Baixar folha complementar (PDF)</button></div>
  <section class="panel"><div class="panel-h"><h2>Endereço do paciente</h2></div><div class="panel-b"><div class="fgrid">
    <label class="f c3" for="dx-log">Rua / avenida<input type="text" id="dx-log" data-dg="end.logradouro" value="${esc(e.logradouro||'')}" ${ro}></label>
    <label class="f" for="dx-num">Número<input type="text" id="dx-num" data-dg="end.numero" value="${esc(e.numero||'')}" ${ro}></label>
    <label class="f c2" for="dx-comp">Complemento<input type="text" id="dx-comp" data-dg="end.complemento" value="${esc(e.complemento||'')}" ${ro}></label>
    <label class="f c2" for="dx-bairro">Bairro<input type="text" id="dx-bairro" list="dl-bairros" data-dg="end.bairro" value="${esc(e.bairro||'')}" autocomplete="off" ${ro}><datalist id="dl-bairros">${bairros.map(b=>`<option value="${esc(b)}">`).join('')}</datalist><span class="hint" id="dx-binfo">${bairroHint(e.bairro)}</span></label>
    <label class="f c2" for="dx-reg">Região urbana<select id="dx-reg" data-dg="end.regiao" ${dis}><option value="">${regiaoDoBairro(e.bairro)?'Automática: '+esc(regiaoDoBairro(e.bairro)):'Não sei / automática'}</option>${REGIOES.map(r=>`<option ${e.regiao===r?'selected':''}>${r}</option>`).join('')}</select></label>
    <label class="f" for="dx-cep">CEP<input type="text" id="dx-cep" data-dg="end.cep" value="${esc(e.cep||'')}" inputmode="numeric" maxlength="9" placeholder="00000-000" ${ro}><span class="hint" id="dx-cep-st">${ed?'Digite o CEP para preencher rua e bairro':''}</span></label>
    <label class="f" for="dx-tel">Telefone de contato<input type="text" id="dx-tel" data-dg="end.telefone" value="${esc(e.telefone||'')}" inputmode="tel" ${ro}></label>
    <label class="f c4" for="dx-ref">Ponto de referência<input type="text" id="dx-ref" data-dg="end.referencia" value="${esc(e.referencia||'')}" ${ro}></label>
  </div></div></section>
  <section class="panel"><div class="panel-h"><h2>Rede de contrarreferência próxima</h2><span class="small muted">${S.rede.length} serviços cadastrados · <a href="#equipe">gerenciar</a></span></div><div class="panel-b stack" id="dx-sug">${sugHTML(p,ed)}</div></section>
  <section class="panel"><div class="panel-h"><h2>Diagnóstico ampliado</h2><span class="small muted">Avaliação orgânica, psicológica e social</span></div><div class="panel-b"><div class="fgrid">
    ${DX_TEXTOS.map(([k,t,h])=>`<label class="f c3" for="dx-${k}">${t}<span class="hint">${h}</span><textarea id="dx-${k}" data-dg="textos.${k}" rows="4" ${ro}>${esc(d.textos[k]||'')}</textarea></label>`).join('')}
  </div></div></section>
  <section class="panel"><div class="panel-h"><h2>Genograma</h2><div class="row"><label class="small muted" for="dx-sexo">Sexo do paciente</label><select id="dx-sexo" data-dg="sexoPac" style="width:auto;height:28px" ${dis}><option value="">—</option><option value="M" ${d.sexoPac==='M'?'selected':''}>Masculino</option><option value="F" ${d.sexoPac==='F'?'selected':''}>Feminino</option></select><label class="small muted" for="dx-uniao">Pais</label><select id="dx-uniao" data-dg="uniaoPais" style="width:auto;height:28px" ${dis}><option value="">Juntos / não informado</option><option value="separados" ${d.uniaoPais==='separados'?'selected':''}>Separados</option></select></div></div>
   <div class="tbl-wrap"><table class="edt"><thead><tr><th>Nome</th><th>Parentesco</th><th>Sexo</th><th>Idade</th><th class="ck">Mora junto</th><th class="ck">Cuidador</th><th class="ck">Falecido</th><th></th></tr></thead><tbody>${famRows||'<tr><td colspan="8" class="muted">Nenhum familiar cadastrado.</td></tr>'}</tbody></table></div>
   ${ed?`<div class="toolbar" style="border-bottom:0;border-top:1px solid var(--line)"><button class="btn sm" data-dx="famadd">+ Adicionar familiar</button><span class="small muted">O desenho se atualiza sozinho.</span></div>`:''}
   <div class="panel-b"><div class="drawing" id="dx-geno">${genoSVG(p)}</div>${LEG_GENO}</div></section>
  <section class="panel"><div class="panel-h"><h2>Ecomapa</h2><span class="small muted">Serviços vinculados acima entram aqui automaticamente</span></div>
   <div class="tbl-wrap"><table class="edt"><thead><tr><th style="width:170px">Tipo</th><th>Nome</th><th style="width:150px">Telefone</th><th style="width:130px">Vínculo</th><th>Observação</th><th></th></tr></thead><tbody>${redeRows||'<tr><td colspan="6" class="muted">Nenhuma conexão. Vincule UBS, CRAS e CAPS acima ou adicione escola, igreja, vizinhos etc.</td></tr>'}</tbody></table></div>
   ${ed?`<div class="toolbar" style="border-bottom:0;border-top:1px solid var(--line)"><button class="btn sm" data-dx="redeadd">+ Adicionar conexão</button></div>`:''}
   <div class="panel-b"><div class="drawing" id="dx-eco">${ecoSVG(p)}</div>${LEG_ECO}</div></section>
  </div>`;
}
function vPlano(p){
  const ed=!p.assinadoEm;const ro=ed?'':'readonly',dis=ed?'':'disabled';
  const d=dxOf(p);const equipeNomes=[...new Set([p.respId,...AREAS.map(a=>p.equipe[a.k])].filter(Boolean))].map(id=>{const x=prof(id);return x?x.nome+' ('+AREA[x.area].nome+')':''}).filter(Boolean);
  const sugResp=[...equipeNomes,'Família / cuidador','Paciente',...d.rede.map(r=>r.nome).filter(Boolean)];
  const rows=p.plano.map(a=>`<tr><td><input type="text" data-pl="${a.id}" data-k="acao" value="${esc(a.acao)}" aria-label="Ação" ${ro}></td><td><input type="text" list="dl-resp" data-pl="${a.id}" data-k="resp" value="${esc(a.resp)}" aria-label="Responsável" ${ro}></td><td><input type="text" data-pl="${a.id}" data-k="prazo" value="${esc(a.prazo)}" placeholder="Ex.: 30 dias, contínuo" aria-label="Prazo" ${ro}></td><td><select data-pl="${a.id}" data-k="situacao" aria-label="Situação" ${dis}>${SITU.map(([k,t])=>`<option value="${k}" ${a.situacao===k?'selected':''}>${t}</option>`).join('')}</select></td><td class="act">${ed?`<button class="btn sm ghost" data-dx="plrm" data-id="${a.id}">Remover</button>`:''}</td></tr>`).join('');
  const pc=p.pact;
  return `<div class="stack">
  <section class="panel"><div class="panel-h"><h2>Plano de ações</h2><span class="small muted">Quem faz o quê e até quando, incluindo família e outros serviços</span></div>
   <div class="tbl-wrap"><table class="edt"><thead><tr><th>Ação</th><th style="width:260px">Responsável</th><th style="width:160px">Prazo</th><th style="width:150px">Situação</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="5" class="muted">Nenhuma ação cadastrada.</td></tr>'}</tbody></table></div>
   <datalist id="dl-resp">${sugResp.map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
   ${ed?`<div class="toolbar" style="border-bottom:0;border-top:1px solid var(--line)"><button class="btn sm" data-dx="pladd">+ Adicionar ação</button></div>`:''}
  </section>
  <section class="panel"><div class="panel-h"><h2>Pactuação com o paciente / família</h2><span class="small muted">As metas são negociadas por quem tem o melhor vínculo</span></div><div class="panel-b"><div class="fgrid">
    <label class="f c2" for="pc-data">Data da conversa<input type="date" id="pc-data" data-pc="data" value="${esc(pc.data||'')}" ${ro}></label>
    <label class="f c2" for="pc-prof">Profissional que conduziu<select id="pc-prof" data-pc="profId" ${dis}><option value="">—</option>${[...new Set([p.respId,...AREAS.map(a=>p.equipe[a.k])].filter(Boolean))].map(id=>`<option value="${id}" ${pc.profId===id?'selected':''}>${esc(prof(id)?.nome||'')}</option>`).join('')}</select></label>
    <label class="f c2" for="pc-quem">Com quem<input type="text" id="pc-quem" data-pc="comQuem" value="${esc(pc.comQuem||'')}" placeholder="Ex.: paciente e mãe" ${ro}></label>
    <label class="f c3" for="pc-comb">O que foi combinado<textarea id="pc-comb" data-pc="combinado" rows="3" ${ro}>${esc(pc.combinado||'')}</textarea></label>
    <label class="f c3" for="pc-aj">O que o paciente/família pediu para ajustar<textarea id="pc-aj" data-pc="ajustes" rows="3" ${ro}>${esc(pc.ajustes||'')}</textarea></label>
  </div></div></section>
  <div class="row"><button class="btn primary" data-dx="pdf">Baixar folha complementar (PDF)</button><span class="small muted">O plano de ações e a pactuação também saem na folha complementar.</span></div>
  </div>`;
}
