/* ---------- assinaturas gov.br (em paralelo) ---------- */
// Todos assinam cópias do MESMO PDF ("versão para assinatura"), em qualquer ordem. O site guarda cada arquivo assinado.
function govSignatarios(p){const out=[];SIG_ORDER.forEach(k=>{const pid=(altaDe(p,k)&&!p.areas[k]?.concluidoEm)?null:p.equipe[k];if(pid&&pid!==respDoc(p)&&!out.some(x=>x.profId===pid))out.push({profId:pid,papel:AREA[k].nome})});
  const areasResp=AREAS.filter(a=>p.equipe[a.k]===respDoc(p)).map(a=>a.nome);out.push({profId:respDoc(p),papel:'Responsável pelo PTS'+(areasResp.length?' e '+areasResp.join(', '):'')});return out}
function govAss(p){if(!p.gov||!p.gov.ass)p.gov={base:null,ass:{}};return p.gov.ass}
function govFaltam(p){const a=govAss(p);return govSignatarios(p).filter(x=>!a[x.profId])}
function govCompleto(p){return govFaltam(p).length===0}
function govIniciado(p){return !!(p.gov&&(p.gov.base||Object.keys(p.gov.ass||{}).length))}
function govReset(p,motivo){if(govIniciado(p)){p.gov={base:null,ass:{}};hist(p,'Assinaturas gov.br reiniciadas: '+motivo)}}
const memF=new Map();
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open('pts-arquivos',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function fput(id,blob){memF.set(id,blob);if(srvToken){const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(r.error);r.readAsDataURL(blob)});await rpc('pts_arquivo_enviar',{p_token:srvToken,p_id:id,p_nome:blob.name||id+'.pdf',p_base64:b64});return}try{const db=await idbOpen();await new Promise((res,rej)=>{const t=db.transaction('f','readwrite');t.objectStore('f').put(blob,id);t.oncomplete=res;t.onerror=()=>rej(t.error)})}catch(e){}}
async function fget(id){if(!id)return null;if(memF.has(id))return memF.get(id);if(srvToken){try{const b64=await rpc('pts_arquivo_baixar',{p_token:srvToken,p_id:id});if(!b64)return null;const bin=atob(b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);const bl=new Blob([u8],{type:'application/pdf'});memF.set(id,bl);return bl}catch(e){return null}}try{const db=await idbOpen();return await new Promise((res,rej)=>{const r=db.transaction('f').objectStore('f').get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error)})}catch(e){return null}}
async function govBase(p){govAss(p);
  if(p.gov.base){const b=await fget(p.gov.base.arquivoId);if(b)return b;const nb=await gerarPDF(p,{retornar:true,base:true,versao:p.gov.base.versao});await fput(p.gov.base.arquivoId,nb);return nb}
  const versao=(uid()+uid()).replace(/[^a-z0-9]/g,'').slice(0,6).toUpperCase();const blob=await gerarPDF(p,{retornar:true,base:true,versao});if(!blob)return null;
  const id='f'+uid();await fput(id,blob);p.gov.base={versao,em:nowISO(),arquivoId:id};hist(p,'Versão para assinatura '+versao+' gerada');save(true);return blob}
const baseNome=p=>'PTS_'+slug(p.prontuario||'sem-prontuario')+'_'+slug(p.nome);

/* ---------- assinatura eletrônica ---------- */
async function sha(str){
  try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
  catch(e){let h1=0x811c9dc5,h2=0x01000193;for(let i=0;i<str.length;i++){h1=Math.imul(h1^str.charCodeAt(i),16777619);h2=Math.imul(h2+str.charCodeAt(i),2246822519)}return ((h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')).repeat(4)}
}
const codeOf=h=>(h.slice(0,4)+'-'+h.slice(4,8)).toUpperCase();
function payloadArea(p,k,sig){const ar=p.areas[k];return JSON.stringify({tipo:'area',pts:p.id,prontuario:p.prontuario,paciente:p.nome,area:k,objetivos:objA(ar),orientacao:ar.orientacao||'',marcos:ar.marcos||'',therasuit:ar.therasuit||'',aquatica:ar.aquatica||'',prof:sig.profId,registro:sig.registro,em:sig.em})}
function payloadResp(p,sig){return JSON.stringify({tipo:'responsavel',pts:p.id,prontuario:p.prontuario,paciente:p.nome,nasc:p.nasc,hipotese:p.hipotese,objetivos:p.objPaciente,escola:p.ensino,escolaQual:p.escolaQual||'',reab:p.reab||[],admissao:p.admissao||'',historico:p.histBreve||'',risco:p.fatRisco||'',preventivos:p.fatPrev||'',setores:p.setores||[],previsao:p.previsao||'',pactuacao:p.pactuacao||'',areas:AREAS.filter(a=>a.k!=='ss'||p.equipe.ss).map(a=>p.areas[a.k]?.assinatura?.hash||null),prof:sig.profId,registro:sig.registro,em:sig.em})}
async function makeSig(p,k,profObj,img,modo){const sig={profId:profObj.id,nome:profObj.nome,registro:profObj.registro,em:nowISO(),img:modo==='desenho'?img:null,modo};sig.hash=await sha(k==='resp'?payloadResp(p,sig):payloadArea(p,k,sig));sig.codigo=codeOf(sig.hash);return sig}
function sigMini(sig){return sig.img?`<img src="${sig.img}" alt="Assinatura de ${esc(sig.nome)}">`:`<span class="typed-mini">${esc(sig.nome)}</span>`}
function sigStamp(sig){return `Assinado eletronicamente em ${fmtD(sig.em)} ${fmtDT(sig.em).split(' às ')[1]} · Cód. ${sig.codigo}`}
async function typedImg(nome){try{await document.fonts.load('600 64px Caveat')}catch(e){}const c=document.createElement('canvas');c.width=600;c.height=200;const x=c.getContext('2d');x.fillStyle='#0d2a57';let fs=88;x.font=`600 ${fs}px Caveat, cursive`;while(x.measureText(nome).width>560&&fs>30){fs-=4;x.font=`600 ${fs}px Caveat, cursive`}x.textAlign='center';x.textBaseline='middle';x.fillText(nome,300,110);return c.toDataURL('image/png')}
async function sigImg(sig){return sig.img||await typedImg(sig.nome)}
async function migrar(){let mud=false;for(const p of S.pts){for(const a of AREAS){const ar=p.areas[a.k];if(ar&&ar.concluidoEm&&!ar.assinatura&&p.equipe[a.k]){const pr=prof(p.equipe[a.k]);if(!pr)continue;const sig={profId:pr.id,nome:pr.nome,registro:pr.registro,em:ar.concluidoEm,img:null,modo:'texto'};sig.hash=await sha(payloadArea(p,a.k,sig));sig.codigo=codeOf(sig.hash);ar.assinatura=sig;mud=true}}
  if(p.assinadoEm&&!p.assResp){const pr=prof(p.respId);if(pr){const sig={profId:pr.id,nome:pr.nome,registro:pr.registro,em:p.assinadoEm,img:null,modo:'texto'};sig.hash=await sha(payloadResp(p,sig));sig.codigo=codeOf(sig.hash);p.assResp=sig;mud=true}}}
  if(mud){save(true);render()}}
let signing=null; // {pts, k}  k = área ou 'resp'
function signPanel(p,k){
  const u=me();const temPin=!!u.pinHash;const salvo=u.assinaturaImg;
  const oque=k==='resp'?'o Projeto Terapêutico Singular acima, como profissional responsável':'os objetivos de '+AREA[k].nome+' acima';
  return `<div class="signpanel" id="signpanel">
   <h3>Assinar eletronicamente</h3>
   <p class="decl">Eu, <b>${esc(u.nome)}</b> (${esc(u.registro||'sem registro')}), declaro que defini ${oque} para ${esc(p.nome)}. A assinatura fica vinculada a este conteúdo: se ele for alterado, ela é anulada.</p>
   <div class="row"><span class="seg" role="radiogroup" aria-label="Tipo de assinatura"><label><input type="radio" name="sig-modo" value="desenho" ${signing.modo!=='texto'?'checked':''}>Desenhar</label><label><input type="radio" name="sig-modo" value="texto" ${signing.modo==='texto'?'checked':''}>Nome em letra cursiva</label></span></div>
   ${signing.modo==='texto'?`<div class="typed" aria-label="Prévia da assinatura">${esc(u.nome)}</div>`:`<div class="pad-wrap"><canvas class="pad" id="pad" width="900" height="300" aria-label="Área para desenhar a assinatura com o dedo, caneta ou mouse"></canvas><div class="pad-base"></div></div>
   <div class="row"><button class="btn ghost small" type="button" data-act="limpar-pad">Limpar</button><label class="small row" for="sig-salvar" style="gap:6px"><input type="checkbox" id="sig-salvar" ${salvo?'':'checked'}>Guardar como minha assinatura</label>${salvo?'<span class="small muted">Sua assinatura guardada já está carregada.</span>':''}</div>`}
   <div class="row" style="align-items:flex-end">
    <label class="f" for="sig-pin">${temPin?'Seu PIN de assinatura':'Crie um PIN de 4 dígitos'}<input type="password" id="sig-pin" class="pin" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    ${temPin?'':`<label class="f" for="sig-pin2">Repita o PIN<input type="password" id="sig-pin2" class="pin" inputmode="numeric" maxlength="4" autocomplete="off"></label>`}
   </div>
   <p class="small" id="sig-err" style="color:var(--late);font-weight:700;margin:0" hidden></p>
   <div class="row"><button class="btn primary" data-act="confirmar-assinar">Assinar</button><button class="btn ghost" data-act="cancelar-assinar">Cancelar</button></div>
  </div>`;
}
let padDirty=false;
function initPad(){
  const c=document.getElementById('pad');if(!c)return;const x=c.getContext('2d');x.lineWidth=4.2;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#0d2a57';padDirty=false;
  const u=me();if(u.assinaturaImg){const im=new Image();im.onload=()=>{x.drawImage(im,0,0,c.width,c.height);padDirty=true};im.src=u.assinaturaImg}
  let draw=false,last=null;const pos=e=>{const r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
  c.addEventListener('pointerdown',e=>{draw=true;last=pos(e);c.setPointerCapture(e.pointerId);x.beginPath();x.arc(last[0],last[1],2,0,7);x.fillStyle='#0d2a57';x.fill();padDirty=true});
  c.addEventListener('pointermove',e=>{if(!draw)return;const pt=pos(e);x.beginPath();x.moveTo(last[0],last[1]);x.lineTo(pt[0],pt[1]);x.stroke();last=pt;padDirty=true});
  const end=()=>{draw=false};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
}

const prof=id=>S.profs.find(p=>p.id===id);
const me=()=>prof(S.currentUser)||S.profs[0];
const ptsById=id=>S.pts.find(p=>p.id===id);
function altaDe(p,k){return (p.altas&&p.altas[k])||null}
function respDoc(p){return p.respDoc||p.respId}
const MOTIVOS_ALTA=['Objetivos alcançados','Faltas / abandono do tratamento','Encaminhado para outro serviço','A pedido do paciente ou da família','Óbito','Outro'];
function trocarResp(p,nr){if(!nr||nr===p.respId)return;if(p.assinadoEm){if(!p.respDoc)p.respDoc=p.respId}else govReset(p,'responsável pelo PTS alterado');p.respId=nr}
function ativas(p){return AREAS.filter(a=>p.equipe[a.k]&&!(altaDe(p,a.k)&&!p.areas[a.k]?.concluidoEm))}
function feitas(p){return ativas(p).filter(a=>p.areas[a.k]&&p.areas[a.k].concluidoEm)}
function status(p){
  if(p.encerradoEm)return {k:'closed',t:'Encerrado (alta)'};
  if(p.assinadoEm){const venc=addMonths(p.assinadoEm,12);return todayStr()>=venc?{k:'late',t:'Renovar PTS',venc}:{k:'signed',t:'Assinado',venc}}
  const at=ativas(p);if(at.length&&feitas(p).length===at.length){if(GOV()&&!govCompleto(p))return {k:'gov',t:'Assinaturas gov.br'};return {k:'ready',t:GOV()?'Pronto para o paciente':'Pronto para assinatura'}}
  if(p.prazo&&p.prazo<todayStr())return {k:'late',t:'Preenchimento atrasado'};
  return {k:'fill',t:'Em preenchimento'};
}
/* Formato dos dados de um PTS. Ao mudar a estrutura, aumente FORMATO e trate a conversão em normalizarPTS:
   ela roda sempre que os dados são carregados (navegador ou servidor), então dados antigos continuam funcionando. */
const FORMATO=2;
function normalizarPTS(p){
  p.equipe=p.equipe||{};p.areas=p.areas||{};p.altas=p.altas||{};
  p.plano=Array.isArray(p.plano)?p.plano:[];p.pact=p.pact||{};
  p.mensagens=Array.isArray(p.mensagens)?p.mensagens:[];p.historico=Array.isArray(p.historico)?p.historico:[];
  p.reab=Array.isArray(p.reab)?p.reab:[];p.setores=Array.isArray(p.setores)?p.setores:[];
  if((p.formato||1)<2){
    // formato 1: objetivos em "medio"/"longo" e encaminhamentos de fisioterapia no cabeçalho
    for(const k in p.areas){const ar=p.areas[k];if(ar&&ar.objetivos==null)ar.objetivos=objA(ar)}
    if(p.areas.fisio){if(p.areas.fisio.therasuit==null&&p.therasuit!=null)p.areas.fisio.therasuit=p.therasuit;if(p.areas.fisio.aquatica==null&&p.aquatica!=null)p.areas.fisio.aquatica=p.aquatica}
  }
  // datas sempre no mesmo formato (UTC com "Z"), porque o site compara datas como texto
  const utc=x=>{if(x&&x.em&&typeof x.em==='string'&&!x.em.endsWith('Z')){const d=new Date(x.em);if(!isNaN(d))x.em=d.toISOString()}};
  p.mensagens.forEach(utc);p.historico.forEach(utc);
  dxOf(p); // cria a estrutura do diagnóstico ampliado já na carga, para abrir o PTS não gerar gravação
  p.formato=FORMATO;return p}
function naEquipe(p,uid){return p.respId===uid||AREAS.some(a=>p.equipe[a.k]===uid)}
function podeVer(p,u){u=u||me();if(!p||ehTI(u))return false;if(ehCoord(u))return true;if(naEquipe(p,u.id)||p.respDoc===u.id)return true;return ehSup(u)&&!!p.equipe[u.area]}
const visiveis=()=>S.pts.filter(p=>podeVer(p));
function supAreas(u){return ehCoord(u)?AREAS.map(a=>a.k):ehSup(u)?[u.area]:[]}
function pendencias(u){const out=[],ar=supAreas(u),vist=new Set();if(!ar.length)return out;
  const add=it=>{const key=it.p.id+'|'+it.pid+'|'+it.tipo+'|'+(it.tipo==='obj'?it.k:'');if(!vist.has(key)){vist.add(key);out.push(it)}};
  for(const p of S.pts){if(p.assinadoEm||p.encerradoEm||!podeVer(p,u))continue;const st=status(p).k,late=!!(p.prazo&&p.prazo<todayStr());
    for(const k of ar){const pid=p.equipe[k];if(!pid||altaDe(p,k)||!prof(pid))continue;
      if(!p.areas[k]?.concluidoEm)add({p,k,pid,tipo:'obj',txt:'Preencher os objetivos de '+AREA[k].nome,late});
      else if(st==='gov'&&govFaltam(p).some(x=>x.profId===pid))add({p,k,pid,tipo:'ass',txt:'Assinar a ficha pelo gov.br',late:false})}
    const rp=prof(p.respId);if(st==='ready'&&rp&&ar.includes(rp.area))add({p,k:rp.area,pid:rp.id,tipo:'pac',txt:'Colher a assinatura da família',late:false})}
  return out.sort((a,b)=>(b.late-a.late)||((a.p.prazo||'9')<(b.p.prazo||'9')?-1:1))}
function pendAtiva(c){const p=ptsById(c.ptsId);if(!p||p.assinadoEm||p.encerradoEm)return false;const st=status(p).k;
  if(c.tipo==='obj')return p.equipe[c.area]===c.paraId&&!p.areas[c.area]?.concluidoEm&&!altaDe(p,c.area);
  if(c.tipo==='ass')return st==='gov'&&govFaltam(p).some(x=>x.profId===c.paraId);
  if(c.tipo==='pac')return st==='ready'&&p.respId===c.paraId;return false}
const cobrancasPara=id=>(S.cobrancas||[]).filter(c=>c.paraId===id&&pendAtiva(c));
const cobrancasItem=it=>(S.cobrancas||[]).filter(c=>c.ptsId===it.p.id&&c.paraId===it.pid&&c.tipo===it.tipo&&(it.tipo!=='obj'||c.area===it.k));
const txtCob=(tipo,k)=>tipo==='obj'?'Preencher os objetivos de '+AREA[k].nome:tipo==='ass'?'Assinar a ficha pelo gov.br':'Colher a assinatura da família';
function textoCob(p,pid,txt){const pr=prof(pid);return `Olá, ${(pr?.nome||'').split(' ')[0]}! Passando para lembrar de uma pendência no PTS Compartilhado:\n${txt} – ${p.nome} (prontuário ${p.prontuario})${p.prazo?'\nPrazo: '+fmtD(p.prazo):''}\nObrigado(a)!`}
function btnCobrar(p,k,pid,done){const u=me();if(done||p.assinadoEm||altaDe(p,k)||pid===u.id||!supAreas(u).includes(k))return '';const cs=(S.cobrancas||[]).filter(c=>c.ptsId===p.id&&c.paraId===pid&&c.tipo==='obj'&&c.area===k);
  return `<span class="row" style="gap:8px;margin-left:auto">${cs.length?`<span class="small muted">cobrado ${haDias(cs[cs.length-1].em)}</span>`:''}<button class="btn sm" data-act="cobrar" data-pts="${p.id}" data-para="${pid}" data-tipo="obj" data-area="${k}">Cobrar ${esc((prof(pid)?.nome||'').split(' ')[0])}</button></span>`}
function vSupervisao(){const u=me();const its=pendencias(u);const ar=supAreas(u);
  const profsArea=S.profs.filter(x=>ar.includes(x.area)&&!ehTI(x)&&x.id!==u.id);
  const sem7=(S.cobrancas||[]).filter(c=>c.deId===u.id&&diasDesde(c.em)<=7).length;
  const late=its.filter(i=>i.late).length,comPend=new Set(its.map(i=>i.pid)).size;
  const A=(it,act,cls,t)=>`<button class="btn sm ${cls}" data-act="${act}" data-pts="${it.p.id}" data-para="${it.pid}" data-tipo="${it.tipo}" data-area="${it.k}">${t}</button>`;
  const linhas=its.map(it=>{const pr=prof(it.pid);const cs=cobrancasItem(it);const ult=cs[cs.length-1];
    return `<tr data-fr data-pid="${it.pid}" data-area="${it.k}" data-tipo="${it.tipo}" data-late="${it.late?'1':''}" data-cob="${cs.length}" data-q="${esc(fltNorm(it.p.nome+' '+it.p.prontuario+' '+pr.nome))}"><td><div class="row" style="gap:8px;flex-wrap:nowrap">${avatarHTML(pr,'lt sm')}<span><b>${esc(pr.nome)}</b><span class="sub">${AREA[it.k].nome}</span></span></div></td>
    <td><a href="#pts-${it.p.id}"><b>${esc(it.p.nome)}</b></a><span class="sub">Prontuário ${esc(it.p.prontuario)}</span></td>
    <td>${esc(it.txt)}</td>
    <td class="num" style="${it.late?'color:var(--late);font-weight:600':''}">${it.p.prazo?fmtD(it.p.prazo):'—'}${it.late?'<span class="sub" style="color:var(--late)">prazo vencido</span>':''}</td>
    <td class="num">${cs.length?cs.length+(cs.length>1?' vezes':' vez')+'<span class="sub">última '+haDias(ult.em)+'</span>':'—'}</td>
    <td class="act">${A(it,'cobrar','primary','Cobrar')}${A(it,'cobrar-copiar','ghost','Copiar mensagem')}</td></tr>`}).join('');
  const porProf=profsArea.map(x=>{const n=its.filter(i=>i.pid===x.id).length;const nPts=S.pts.filter(p=>!p.assinadoEm&&!p.encerradoEm&&AREAS.some(a=>p.equipe[a.k]===x.id&&!altaDe(p,a.k))).length;
    return `<div class="eq-row" data-fr data-kind="prof" data-area="${x.area}">${avatarHTML(x,'lt')}<span style="min-width:0;flex:1"><b>${esc(x.nome)}</b><span class="small muted">${esc(AREA[x.area].nome)} · ${nPts} PTS em andamento</span></span>${n?`<button type="button" class="pill late flt-pill" data-act="flt-set" data-tela="sup" data-k="prof" data-v="${x.id}" title="Ver só as pendências de ${esc(x.nome)}">${n} pendência${n>1?'s':''}</button>`:'<span class="pill done">Em dia</span>'}</div>`}).join('');
  const T='sup',SC=(k,v,n,l,cls)=>`<button type="button" class="stat ${cls}" data-act="flt-set" data-tela="${T}" data-k="${k}" data-v="${v}" title="${v?'Mostrar só estas pendências':'Mostrar todas as pendências'}"><span class="v">${n}</span><span class="l">${l}</span></button>`;
  const nObj=its.filter(i=>i.tipo==='obj').length,nAss=its.filter(i=>i.tipo!=='obj').length;
  return `<div class="pagehead"><div><h1>${ehSup(u)?'Pendências da equipe':'Supervisão'}</h1><p>${esc(u.nome)} · ${ehCoord(u)?'Coordenação, todas as áreas':'Supervisão de '+esc(AREA[u.area].nome)}. Você acompanha os PTS e cobra as pendências, sem editar o conteúdo.</p></div></div>
  <div class="stats">
   ${SC('','',its.length,'Pendências na equipe',its.length?'alert':'')}
   ${SC('pz','late',late,'Com prazo vencido',late?'alert':'')}
   ${SC('tipo','obj',nObj,'Objetivos a preencher','')}
   <div class="stat"><span class="v">${sem7}</span><span class="l">Cobranças enviadas nos últimos 7 dias</span><span class="small muted">${comPend} profissiona${comPend===1?'l':'is'} com pendência</span></div>
  </div>
  <div data-flt-lista="${T}">
  <section class="panel"><div class="panel-h"><h2>Pendências<span class="cnt">(${its.length})</span></h2><span class="small muted">A cobrança aparece no Início do profissional até a pendência ser resolvida</span></div>
   ${its.length?`<div class="flt-bar">
     ${fltBusca(T,'Paciente, prontuário ou profissional')}
     ${fltSel(T,'prof','Profissional',fltProfs(its.map(i=>i.pid),'Todos'))}
     ${ehCoord(u)?fltSel(T,'area','Área',fltAreas('Todas')):''}
     ${fltSel(T,'tipo','Pendência',[['','Todas'],['obj','Preencher objetivos'],['ass','Assinar pelo gov.br'],['pac','Colher assinatura da família']])}
     ${fltSel(T,'pz','Prazo',[['','Qualquer'],['late','Vencido'],['ok','Dentro do prazo ou sem prazo']])}
     ${fltSel(T,'cob','Cobrança',[['','Qualquer'],['nunca','Ainda não cobrado'],['ja','Já cobrado']])}
     ${fltRodape(T)}
    </div><div class="tbl-wrap"><table><thead><tr><th>Profissional</th><th>Paciente</th><th>Pendência</th><th style="width:110px">Prazo</th><th style="width:100px">Cobranças</th><th></th></tr></thead><tbody>${linhas}</tbody></table><div class="empty" data-flt-vazio hidden>Nenhuma pendência com esses filtros.</div></div>`:'<div class="empty">Nenhuma pendência. A equipe está em dia.</div>'}
  </section>
  <section class="panel"><div class="panel-h"><h2>Profissionais${ehCoord(u)?'':' de '+esc(AREA[u.area].nome)}<span class="cnt">(${profsArea.length})</span></h2><span class="small muted">Clique nas pendências de alguém para ver só as dele</span></div><div class="panel-b eq-mini">${porProf||'<span class="small muted">Nenhum profissional cadastrado.</span>'}</div></section>
  </div>`}
function vTI(){const u=me();const ina=(S.inativos||[]).length,dois=S.profs.filter(x=>x.doisFatores).length;
  return `<div class="pagehead"><div><h1>Início</h1><p>${esc(u.nome)} · TI (suporte técnico)</p></div></div>
  <div class="callout info"><div><b>Perfil técnico, sem acesso a pacientes.</b> Pela LGPD, cada pessoa vê só o necessário para o seu trabalho. A TI cuida das contas e do funcionamento do site, mas não abre nenhum PTS. Você pode cadastrar profissionais, corrigir dados de acesso, redefinir senhas e desligar a verificação em duas etapas de quem perdeu o celular. Contas da coordenação só são alteradas pela própria coordenação.</div></div>
  <div class="stats">
   <div class="stat"><span class="v">${S.profs.length}</span><span class="l">Contas ativas</span></div>
   <div class="stat"><span class="v">${ina}</span><span class="l">Contas desativadas</span></div>
   <div class="stat"><span class="v">${dois}</span><span class="l">Com duas etapas ligadas</span></div>
   <div class="stat"><span class="v">${S.profs.filter(x=>ehSup(x)).length}</span><span class="l">Supervisores de área</span></div>
  </div>
  <section class="panel"><div class="panel-h"><h2>Contas</h2></div><div class="panel-b row" style="justify-content:space-between"><span class="small muted">Cadastro, edição, senha e duas etapas de cada profissional.</span><a class="btn primary" href="#equipe">Gerenciar contas</a></div></section>`}

function naoLidas(p){const l=(S.lidos[S.currentUser]||{})[p.id]||'';return p.mensagens.filter(m=>m.em>l&&m.autorId!==S.currentUser).length}
function marcarLido(p){S.lidos[S.currentUser]=S.lidos[S.currentUser]||{};S.lidos[S.currentUser][p.id]=nowISO();save()}
function hist(p,t){p.historico.push({id:uid()+uid(),em:nowISO(),texto:t})}

function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,2600)}
