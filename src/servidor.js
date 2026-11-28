/* Versão com servidor (Supabase): login, dados compartilhados */
/* SRV (endereço e chave pública do Supabase) é definido em build.js */
function load(){S={profs:[],pts:[],pedidos:[],rede:[],lidos:{},flags:{ex4:true,ped1:true,rede1:true,diag1:true,ss1:true},inst1:'',inst2:'',metodoAss:'govbr',currentUser:null}}
function save(now){if(srvToken)agendarSync()}
/* ================= Modo servidor (Supabase) ================= */
let srvSnap=new Map(),srvVersao=0,srvTimer=null,srvAgendado=false,srvSyncing=false,srvPendente=false,srvRecPend=false,srvPoll=null;
const TOKEN_KEY='pts-srv-token',ATIV_KEY='pts-srv-ativ',INATIVO_MS=15*60*1000;
let srvUltAtiv=Date.now(),srvAvisoIn=false,srvAcessoReg={};
function srvMarcaAtiv(){srvUltAtiv=Date.now();if(srvAvisoIn){srvAvisoIn=false;document.getElementById('aviso-inativo')?.remove()}try{if(!srvMarcaAtiv.t||srvUltAtiv-srvMarcaAtiv.t>20000){srvMarcaAtiv.t=srvUltAtiv;localStorage.setItem(ATIV_KEY,String(srvUltAtiv))}}catch(e){}}
['pointerdown','keydown','wheel','touchstart'].forEach(ev=>document.addEventListener(ev,srvMarcaAtiv,{capture:true,passive:true}));
function srvUltimaAtividade(){let o=0;try{o=+localStorage.getItem(ATIV_KEY)||0}catch(e){}return Math.max(srvUltAtiv,o)}
function srvLimparDados(){srvCache=null;srvCarregadoAte=0;if(S){S.pts=[];S.pedidos=[];S.indice=[];S.cobrancas=[]}try{memF.clear()}catch(e){}$('#app')&&($('#app').innerHTML='')}
setInterval(()=>{if(!srvToken)return;const parado=Date.now()-srvUltimaAtividade();
  if(parado>=INATIVO_MS){const t=srvToken;srvToken=null;rpc('pts_sair',{p_token:t}).catch(()=>{});try{sessionStorage.removeItem(TOKEN_KEY)}catch(e){}clearInterval(srvPoll);srvLimparDados();srvLogin('Sessão encerrada depois de 15 minutos sem uso. Entre novamente.');return}
  if(parado>=INATIVO_MS-60000&&!srvAvisoIn){srvAvisoIn=true;const d=document.createElement('div');d.id='aviso-inativo';d.className='toast';d.setAttribute('role','alert');d.textContent='Por segurança, você vai sair em 1 minuto por falta de uso. Mexa o mouse ou toque na tela para continuar.';document.body.appendChild(d)}
},15000);
async function rpc(fn,args){
  let r;try{r=await fetch(SRV.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'apikey':SRV.key,'Authorization':'Bearer '+SRV.key,'Content-Type':'application/json'},body:JSON.stringify(args||{})})}
  catch(e){throw new Error('sem conexão com o servidor')}
  const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch(e){j=txt}
  if(!r.ok){const msg=(j&&(j.message||j.hint))||('erro '+r.status);if(/sessao_invalida/.test(msg)){srvSessaoExpirada();throw new Error('sessão expirada')}throw new Error(msg)}
  return j;
}
const ERROS={senha_curta:'A senha precisa ter pelo menos 8 caracteres.',senha_atual_incorreta:'A senha atual está incorreta.',sem_permissao:'O seu perfil não tem permissão para isso.',arquivo_grande:'O arquivo é grande demais (máximo de 10 MB).',proprio_coord:'Você não pode tirar o próprio perfil de coordenação nem se desativar.',codigo_invalido:'Código incorreto ou expirado. Confira no aplicativo e tente de novo.',foto_invalida:'Essa imagem não pôde ser salva. Tente outra foto, em JPG ou PNG.',sem_configuracao:'Comece a configuração de novo.',nome_vazio:'Informe o nome.',email_invalido:'Informe um e-mail válido.'};
const msgErro=e=>{const m=String(e&&e.message||e);for(const k in ERROS)if(m.includes(k))return ERROS[k];if(/duplicate key|pts_usuarios_email_key/.test(m))return 'Já existe um profissional com este e-mail.';return m};
/* Carga incremental: o servidor manda só os PTS que mudaram desde srvCarregadoAte; aqui junta com o que já estava carregado */
let srvCache=null,srvCarregadoAte=0;
function srvMesclar(c){
  if(!srvCache||!c.desde)srvCache={pts:new Map(),fotos:new Map(),rede:[]};
  for(const x of c.pts||[])srvCache.pts.set(x.dados.id,x);
  const visiveis=new Set(c.ids||[]);for(const id of [...srvCache.pts.keys()])if(!visiveis.has(id))srvCache.pts.delete(id);
  if(c.rede)srvCache.rede=c.rede;
  const usuarios=(c.usuarios||[]).map(u=>{if('foto' in u){srvCache.fotos.set(u.id,u.foto);return u}return {...u,foto:srvCache.fotos.get(u.id)||null}});
  srvCarregadoAte=c.versao;
  return {...c,usuarios,rede:srvCache.rede,pts:[...srvCache.pts.values()].map(x=>structuredClone(x))};
}
/* Diferença entre duas versões de um objeto, em operações por caminho ({p:[...], v} ou {p:[...], x:true} para apagar).
   Listas de objetos com id viram operações por item ("#id"), para duas pessoas poderem mexer em itens diferentes. */
function difJSON(a,b,p,out){
  if(JSON.stringify(a)===JSON.stringify(b))return out;
  const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const comId=x=>Array.isArray(x)&&x.every(i=>obj(i)&&(typeof i.id==='string'||typeof i.id==='number'))&&new Set(x.map(i=>String(i.id))).size===x.length;
  if(obj(a)&&obj(b)){
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
      if(b[k]===undefined){if(a[k]!==undefined)out.push({p:[...p,k],x:true})}
      else difJSON(a[k],b[k],[...p,k],out)}
    return out}
  if(comId(a)&&comId(b)){
    const ma=new Map(a.map(i=>[String(i.id),i])),ib=new Set(b.map(i=>String(i.id)));
    for(const it of b){const q=[...p,'#'+it.id];if(!ma.has(String(it.id)))out.push({p:q,v:it});else difJSON(ma.get(String(it.id)),it,q,out)}
    for(const it of a)if(!ib.has(String(it.id)))out.push({p:[...p,'#'+it.id],x:true});
    return out}
  out.push({p,v:b===undefined?null:b});return out}
function srvMontar(c){
  const eu=c.eu,cfg=c.config||{};
  S={currentUser:eu.id,flags:{ex4:true,ped1:true,rede1:true,diag1:true,ss1:true,perfis1:true},cobrancas:c.cobrancas||[],lidos:{[eu.id]:c.lidos||{}},
    profs:(c.usuarios||[]).filter(u=>u.ativo).map(u=>u.id===eu.id?{...u,pinHash:eu.pinHash||undefined,assinaturaImg:eu.assinaturaImg||undefined}:u),
    inativos:(c.usuarios||[]).filter(u=>!u.ativo),
    inst1:cfg.inst1??'Associação de Pais e Amigos dos Excepcionais – APAE',inst2:cfg.inst2??'Centro Especializado de Reabilitação – CER',metodoAss:cfg.metodoAss||'govbr',
    rede:c.rede||[],pedidos:c.pedidos||[],indice:c.indice||[],
    pts:(c.pts||[]).map(x=>{const p={...x.dados};const ex=x.extra||{};if(ex.diag)p.diag=ex.diag;p.plano=ex.plano||[];p.pact=ex.pact||{};p.areas=x.areas||{};p.mensagens=x.mensagens||[];p.historico=x.historico||[];p.gov={base:ex.govBase||null,ass:x.gov||{}};return normalizarPTS(p)})};
}
function srvEntidades(){
  const m=new Map(),put=(key,t,k,d)=>m.set(key,{t,k,d,s:JSON.stringify(d===undefined?null:d)});
  for(const p of S.pts){const {areas,mensagens,historico,gov,diag,plano,pact,...cab}=p;
    put('pts:'+p.id,'pts',{id:p.id},cab);
    put('extra:'+p.id,'extra',{id:p.id},{diag:diag||null,plano:plano||[],pact:pact||{},govBase:(gov&&gov.base)||null});
    Object.entries(areas||{}).forEach(([k,a])=>put('area:'+p.id+':'+k,'area',{pts:p.id,area:k},a));
    (mensagens||[]).forEach(x=>put('msg:'+x.id,'msg',{id:x.id,pts:p.id},x));
    (historico||[]).forEach(h=>{if(!h.id)h.id=uid()+uid();put('hist:'+h.id,'hist',{id:h.id,pts:p.id},h)});
    Object.entries((gov&&gov.ass)||{}).forEach(([pr,g])=>put('gov:'+p.id+':'+pr,'gov',{pts:p.id,prof:pr},g));}
  (S.pedidos||[]).forEach(x=>put('ped:'+x.id,'ped',{id:x.id},x));
  (S.cobrancas||[]).forEach(x=>put('cob:'+x.id,'cob',{id:x.id},x));
  (S.rede||[]).forEach(x=>put('rede:'+x.id,'rede',{id:x.id},x));
  ['inst1','inst2','metodoAss'].forEach(k=>put('cfg:'+k,'cfg',{id:k},S[k]));
  Object.entries((S.lidos||{})[S.currentUser]||{}).forEach(([pid,em])=>put('lido:'+pid,'lido',{pts:pid},em));
  const eu=prof(S.currentUser);if(eu)put('eu','eu',{},{pinHash:eu.pinHash||null,assinaturaImg:eu.assinaturaImg||null});
  return m;
}
function srvStatus(t,erro){const el=document.getElementById('srv-status');if(el){el.textContent=t;el.style.color=erro?'#f2958c':''}}
function agendarSync(){srvAgendado=true;clearTimeout(srvTimer);srvTimer=setTimeout(srvSync,600);srvStatus('Salvando…')}
async function srvSync(){
  srvAgendado=false;if(!srvToken)return;
  if(srvSyncing){srvPendente=true;return}
  const cur=srvEntidades(),ops=[];
  cur.forEach((v,key)=>{const o=srvSnap.get(key);if(o&&o.s===v.s)return;
    if(o&&(v.t==='pts'||v.t==='extra')){const ps=difJSON(JSON.parse(o.s),JSON.parse(v.s),[],[]);if(ps.length)ops.push({t:v.t,op:'patch',k:v.k,d:ps})}
    else ops.push({t:v.t,op:'up',k:v.k,d:v.d})});
  srvSnap.forEach((v,key)=>{if(!cur.has(key)&&['pts','gov','ped','rede'].includes(v.t))ops.push({t:v.t,op:'del',k:v.k})});
  if(!ops.length){srvStatus('Tudo salvo');return}
  const ord={pts:0,extra:1,area:2,msg:3,hist:4,gov:5,ped:6,rede:7,cfg:8,lido:9,eu:10,cob:11},w=o=>o.op==='del'&&o.t==='pts'?99:ord[o.t];
  ops.sort((a,b)=>w(a)-w(b));
  srvSyncing=true;
  try{const r=await rpc('pts_salvar',{p_token:srvToken,p_ops:ops});const outros=r.versao>srvVersao+1;srvSnap=cur;srvVersao=r.versao;srvStatus('Tudo salvo');if(outros)setTimeout(()=>srvRecarregar(),50);
    if(r.rejeitadas&&r.rejeitadas.length){toast('Algumas alterações não eram permitidas para o seu usuário e foram desfeitas.');srvSyncing=false;await srvRecarregar(true);return}}
  catch(e){srvStatus('Erro ao salvar – tentando de novo',true);if(srvToken)setTimeout(agendarSync,5000)}
  finally{srvSyncing=false;if(srvPendente){srvPendente=false;agendarSync()}}
}
const editando=()=>{const a=document.activeElement;return !!signing||!!(a&&a.tagName==='SELECT'&&a.closest('#app'))||!!(a&&a.type==='file')};
async function srvRecarregar(forcar){
  if(!srvToken)return;
  if(!forcar&&(srvAgendado||srvSyncing))return;
  const c=await rpc('pts_carregar',{p_token:srvToken,p_automatico:!forcar,p_desde:forcar?0:srvCarregadoAte});if(!forcar&&(srvAgendado||srvSyncing))return;
  const a=document.activeElement,fid=a&&a.id,val=a&&'value' in a?a.value:null,ss=a&&a.selectionStart,se=a&&a.selectionEnd,sy=window.scrollY,msgs=$('#msgs'),ms=msgs?msgs.scrollTop:0;
  srvMontar(srvMesclar(c));srvSnap=srvEntidades();srvVersao=Math.max(srvVersao,c.versao);render();
  if(fid){const n=document.getElementById(fid);if(n){if(fid==='msg-txt'&&val!=null)n.value=val;n.focus({preventScroll:true});try{if(ss!=null)n.setSelectionRange(ss,se)}catch(e){}}}
  window.scrollTo(0,sy);
}
/* Pergunta ao servidor se algo mudou (a cada 8 s, só com a aba visível; e logo que a aba volta a ficar visível) */
async function srvVerificar(){
  if(!srvToken||srvAgendado||srvSyncing||document.hidden)return;
  try{const v=await rpc('pts_versao',{p_token:srvToken});if(v>srvVersao){if(editando())srvRecPend=true;else await srvRecarregar()}}catch(e){}
}
function srvIniciarPolling(){clearInterval(srvPoll);srvPoll=setInterval(srvVerificar,8000)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)srvVerificar()});
document.addEventListener('focusout',()=>{if(srvRecPend)setTimeout(()=>{if(!editando()&&srvRecPend){srvRecPend=false;srvRecarregar()}},400)});
function srvSessaoExpirada(){srvToken=null;srvLimparDados();try{sessionStorage.removeItem(TOKEN_KEY)}catch(e){}clearInterval(srvPoll);srvLogin('Sua sessão expirou. Entre novamente.')}
async function srvEntrar(token){
  srvToken=token;srvCache=null;const c=await rpc('pts_carregar',{p_token:token,p_desde:0});srvMontar(srvMesclar(c));srvSnap=srvEntidades();srvVersao=c.versao;
  document.getElementById('login')?.remove();render();srvIniciarPolling();
}
function srvLogin(msg){
  document.getElementById('login')?.remove();
  const d=document.createElement('div');d.id='login';
  d.innerHTML=`<form class="login-card" id="form-login" novalidate>
   <h1>PTS Compartilhado</h1><p class="muted" style="margin:0 0 6px">Entre com o e-mail e a senha cadastrados pela coordenação.</p>
   <label class="f" for="lg-email">E-mail<input type="text" id="lg-email" autocomplete="username" inputmode="email"></label>
   <label class="f" for="lg-senha">Senha<input type="password" id="lg-senha" autocomplete="current-password"></label>
   <p class="small" id="lg-err" style="color:var(--late);font-weight:600;margin:0" ${msg?'':'hidden'}>${esc(msg||'')}</p>
   <button class="btn primary" type="submit" style="height:36px">Entrar</button>
   <p class="small muted" style="margin:0">Esqueceu a senha? Peça para a coordenação redefinir.</p>
   <p class="small" style="margin:0;color:var(--warn)">Ambiente de teste: use apenas dados fictícios.</p></form>`;
  document.body.appendChild(d);setTimeout(()=>$('#lg-email')?.focus(),0);
}
document.addEventListener('submit',async e=>{
  if(e.target.id==='form-login'){e.preventDefault();const err=$('#lg-err'),btn=e.target.querySelector('button');btn.disabled=true;btn.textContent='Entrando…';
    try{const df=e.target.dataset.desafio;
      const r=df?await rpc('pts_login_codigo',{p_desafio:df,p_codigo:$('#lg-cod').value}):await rpc('pts_login',{p_email:$('#lg-email').value,p_senha:$('#lg-senha').value});
      if(r.precisa_codigo){const fm=e.target;fm.dataset.desafio=r.desafio;fm.querySelectorAll('label.f,h1+p').forEach(l=>l.style.display='none');
        fm.querySelector('h1').insertAdjacentHTML('afterend','<p style="margin:0">Verificação em duas etapas: digite o código de 6 dígitos que aparece no seu aplicativo autenticador.</p><label class="f" for="lg-cod">Código<input type="text" id="lg-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" style="font-size:20px;letter-spacing:.3em;height:40px"></label>');
        err.hidden=true;setTimeout(()=>$('#lg-cod')?.focus(),0);return}
      if(r.erro==='codigo_invalido'){err.textContent='Código incorreto ou expirado. Confira no aplicativo e tente de novo.';err.hidden=false;$('#lg-cod').value='';$('#lg-cod').focus();return}
      if(r.erro==='desafio_expirado'){srvLogin('O tempo para digitar o código acabou. Entre de novo.');return}
      if(r.erro){err.textContent=r.erro==='login_bloqueado'?'Muitas tentativas erradas. Aguarde 15 minutos ou peça à coordenação.':'E-mail ou senha incorretos.';err.hidden=false;return}
      try{sessionStorage.setItem(TOKEN_KEY,r.token)}catch(x){}srvMarcaAtiv();await srvEntrar(r.token)}
    catch(x){err.textContent='Não foi possível conectar: '+msgErro(x);err.hidden=false}
    finally{btn.disabled=false;btn.textContent=e.target.dataset.desafio?'Confirmar código':'Entrar'}return}
  if(e.target.id==='form-senha'){e.preventDefault();const err=$('#ps-err');
    if($('#ps-nova').value!==$('#ps-nova2').value){err.textContent='As duas senhas novas não são iguais.';err.hidden=false;return}
    try{await rpc('pts_trocar_senha',{p_token:srvToken,p_atual:$('#ps-atual').value,p_nova:$('#ps-nova').value});document.getElementById('dlg-senha')?.remove();toast('Senha alterada.')}
    catch(x){err.textContent=msgErro(x);err.hidden=false}return}
  if(e.target.id==='form-editar-prof'){e.preventDefault();e.stopImmediatePropagation();const err=$('#ep-err');const id=e.target.dataset.id;
    const dados={nome:$('#ep-nome').value.trim(),area:$('#ep-area').value,registro:$('#ep-reg').value.trim(),email:$('#ep-email').value.trim()};
    if(!$('#ep-papel').disabled)dados.papel=$('#ep-papel').value;
    if(!dados.nome||!dados.email){err.textContent='Informe nome e e-mail.';err.hidden=false;return}
    try{await rpc('pts_usuario_atualizar',{p_token:srvToken,p_id:id,p_dados:dados});document.getElementById('dlg-prof')?.remove();await srvRecarregar(true);toast('Dados de '+dados.nome+' atualizados.')}
    catch(x){err.textContent=msgErro(x);err.hidden=false}return}
  if(e.target.id==='form-prof'){e.preventDefault();e.stopImmediatePropagation();const err=$('#np-err');
    const nome=$('#np-nome').value.trim(),email=($('#np-email')?.value||'').trim(),senha=$('#np-senha')?.value||'';
    if(!nome||!email){err.textContent='Informe nome e e-mail.';err.hidden=false;return}
    try{await rpc('pts_usuario_criar',{p_token:srvToken,p_email:email,p_senha:senha,p_nome:nome,p_area:$('#np-area').value,p_registro:$('#np-reg').value.trim(),p_papel:$('#np-papel')?.value||'prof'});
      await srvRecarregar(true);toast(nome+' cadastrado(a). Passe o e-mail e a senha inicial para a pessoa.')}
    catch(x){err.textContent=msgErro(x);err.hidden=false}}
},true);
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-srv],[data-act=rm-prof],[data-act=reset],[data-act=exportar]');if(!b)return;
  if(b.dataset.act==='reset'||b.dataset.act==='exportar'){e.preventDefault();e.stopImmediatePropagation();return}
  if(b.dataset.act==='rm-prof'){e.preventDefault();e.stopImmediatePropagation();const id=b.dataset.id;
    if(id===S.currentUser){toast('Você não pode desativar o próprio usuário.');return}
    const uso=S.pts.filter(x=>!x.assinadoEm&&(x.respId===id||AREAS.some(a=>x.equipe[a.k]===id)));
    if(uso.length&&!b.dataset.ok){b.dataset.ok='1';b.textContent='Está em '+uso.length+' PTS ativo(s). Clique de novo para desativar';return}
    try{await rpc('pts_usuario_atualizar',{p_token:srvToken,p_id:id,p_dados:{ativo:false}});await srvRecarregar(true);toast('Profissional desativado. Ele não consegue mais entrar.')}catch(x){toast(msgErro(x))}return}
  const a=b.dataset.srv;
  if(a==='sair'){try{await rpc('pts_sair',{p_token:srvToken})}catch(x){}srvToken=null;try{sessionStorage.removeItem(TOKEN_KEY)}catch(x){}location.hash='';location.reload()}
  if(a==='senha'){document.getElementById('dlg-senha')?.remove();const d=document.createElement('div');d.id='dlg-senha';d.className='dlg';
    d.innerHTML=`<form class="login-card" id="form-senha" novalidate><h2>Alterar senha</h2><label class="f" for="ps-atual">Senha atual<input type="password" id="ps-atual" autocomplete="current-password"></label><label class="f" for="ps-nova">Nova senha (mínimo 8 caracteres)<input type="password" id="ps-nova" autocomplete="new-password"></label><label class="f" for="ps-nova2">Repita a nova senha<input type="password" id="ps-nova2" autocomplete="new-password"></label><p class="small" id="ps-err" style="color:var(--late);font-weight:600;margin:0" hidden></p><div class="row"><button class="btn primary" type="submit">Salvar</button><button class="btn" type="button" data-srv="fechar">Cancelar</button></div></form>`;
    document.body.appendChild(d);setTimeout(()=>$('#ps-atual')?.focus(),0)}
  if(a==='fechar'){b.closest('.dlg')?.remove()}
  if(a==='rm2fa'){if(!b.dataset.ok){b.dataset.ok='1';b.textContent='Confirmar: desligar';return}const pr=prof(b.dataset.id);
    try{await rpc('pts_usuario_atualizar',{p_token:srvToken,p_id:b.dataset.id,p_dados:{doisFatores:false}});await srvRecarregar(true);toast('Duas etapas desligadas para '+(pr?.nome||'o profissional')+'. Na próxima entrada, só a senha será pedida.')}catch(x){toast(msgErro(x))}}
  if(a==='2fa'){srvDlg2fa()}
  if(a==='2fa-iniciar'){const box=$('#d2-corpo');box.innerHTML='<p class="small muted">Gerando…</p>';
    try{const c=await rpc('pts_2fa_iniciar',{p_token:srvToken});await srvQR();const q=window.qrcode(0,'M');q.addData(c.uri);q.make();
      box.innerHTML=`<ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:10px;font-size:13px">
       <li>Instale no celular um aplicativo autenticador: <b>Google Authenticator</b> ou <b>Microsoft Authenticator</b> (gratuitos).</li>
       <li>No aplicativo, toque em <b>+</b> e leia este QR code:<div style="background:#fff;display:inline-block;padding:8px;border-radius:4px;margin-top:6px">${q.createSvgTag({cellSize:4,margin:2})}</div><div class="small muted">Sem câmera? Digite a chave: <span class="code" style="word-break:break-all">${c.segredo.replace(/(.{4})/g,'$1 ').trim()}</span></div></li>
       <li>Digite o código de 6 dígitos que aparecer no aplicativo:</li></ol>
       <label class="f" for="d2-cod">Código<input type="text" id="d2-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" style="font-size:18px;letter-spacing:.3em"></label>
       <div class="row"><button class="btn primary" data-srv="2fa-confirmar">Ativar</button><button class="btn" data-srv="fechar">Cancelar</button></div>`;setTimeout(()=>$('#d2-cod')?.focus(),0)}
    catch(x){box.innerHTML='<p style="color:var(--late)">'+esc(msgErro(x))+'</p>'}}
  if(a==='2fa-confirmar'||a==='2fa-desligar'){const err=$('#d2-err');
    try{await rpc(a==='2fa-confirmar'?'pts_2fa_confirmar':'pts_2fa_desativar',{p_token:srvToken,p_codigo:$('#d2-cod').value});document.getElementById('dlg-2fa')?.remove();await srvRecarregar(true);
      toast(a==='2fa-confirmar'?'Verificação em duas etapas ativada. Na próxima entrada, o site vai pedir o código do aplicativo.':'Verificação em duas etapas desligada.')}
    catch(x){err.textContent=msgErro(x);err.hidden=false}}
  if(a==='editar'){const pr=prof(b.dataset.id);if(!pr)return;document.getElementById('dlg-prof')?.remove();const d=document.createElement('div');d.id='dlg-prof';d.className='dlg';
    const proprio=pr.id===S.currentUser;
    d.innerHTML=`<form class="login-card" id="form-editar-prof" data-id="${pr.id}" novalidate><h2>Editar profissional</h2>
      <label class="f" for="ep-nome">Nome<input type="text" id="ep-nome" value="${esc(pr.nome)}"></label>
      <label class="f" for="ep-area">Área<select id="ep-area">${AREAS.map(x=>`<option value="${x.k}" ${x.k===pr.area?'selected':''}>${x.nome}</option>`).join('')}<option value="ti" ${pr.area==='ti'?'selected':''}>Tecnologia da Informação</option></select></label>
      <label class="f" for="ep-reg">Registro profissional<input type="text" id="ep-reg" value="${esc(pr.registro||'')}"></label>
      <label class="f" for="ep-email">E-mail (login)<input type="text" id="ep-email" inputmode="email" value="${esc(pr.email||'')}"></label>
      <label class="f" for="ep-papel">Perfil<select id="ep-papel" ${proprio?'disabled':''}>${Object.entries(PAPEIS).filter(([k])=>k!=='coord'||ehCoord(me())).map(([k,v])=>`<option value="${k}" ${(pr.papel||'prof')===k?'selected':''}>${v}</option>`).join('')}</select>${proprio?'<span class="hint">Você não pode mudar o próprio perfil.</span>':''}</label>
      <p class="small muted" style="margin:0">Mudar a área não altera os PTS já abertos: confira a equipe deles se for preciso.</p>
      <p class="small" id="ep-err" style="color:var(--late);font-weight:600;margin:0" hidden></p>
      <div class="row"><button class="btn primary" type="submit">Salvar</button><button class="btn" type="button" data-srv="fechar">Cancelar</button></div></form>`;
    document.body.appendChild(d);setTimeout(()=>$('#ep-nome')?.focus(),0)}
  if(a==='redefinir'){const id=b.dataset.id;const inp=document.getElementById('rs-'+id);if(!inp){const s=document.createElement('span');s.className='row';s.innerHTML=`<input type="text" id="rs-${id}" placeholder="Nova senha (8+)" style="width:150px;height:26px"><button class="btn sm primary" data-srv="redefinir" data-id="${id}">Salvar</button>`;b.replaceWith(s);return}
    try{await rpc('pts_usuario_atualizar',{p_token:srvToken,p_id:id,p_dados:{senha:inp.value}});toast('Senha redefinida. Passe a nova senha para a pessoa.');render()}catch(x){toast(msgErro(x))}}
},true);
function srvPosRender(r){
  const u=me();if(!u)return;const coord=u.papel==='coord',gest=coord||u.papel==='ti';
  const mA=r.match(/^(pts|ficha|editar)-(.+)$/);
  if(mA){const p=ptsById(mA[2]);
    if(!p){const ix=(S.indice||[]).find(x=>x.id===mA[2]);$('#app').innerHTML=`<div class="callout info"><div><b>${ix?'Você não faz parte da equipe deste PTS.':'PTS não encontrado.'}</b> ${ix?'Por proteção dos dados do paciente, cada profissional só vê os PTS em que é responsável ou atende o paciente. Peça para '+esc(prof(ix.respId)?.nome||'o responsável')+' incluir você na equipe.':''} <a href="#painel">Voltar ao início</a></div></div>`}
    else{const ag=Date.now();if(!srvAcessoReg[p.id]||ag-srvAcessoReg[p.id]>10*60*1000){srvAcessoReg[p.id]=ag;rpc('pts_registrar_acesso',{p_token:srvToken,p_pts:p.id}).catch(()=>{})}
      if(mA[1]==='pts'&&ptsTab.tab==='historico'&&(coord||p.respId===u.id)&&!document.getElementById('acessos')){
        const s=document.createElement('section');s.className='panel';s.id='acessos';s.innerHTML='<div class="panel-h"><h2>Quem abriu este PTS</h2><span class="small muted">Visível só para o responsável e a coordenação</span></div><div class="panel-b small muted">Carregando…</div>';$('#app').appendChild(s);
        rpc('pts_acessos_listar',{p_token:srvToken,p_pts:p.id}).then(l=>{const b=s.querySelector('.panel-b');if(!l||!l.length){b.textContent='Nenhum acesso registrado ainda.';return}
          b.className='tbl-wrap';b.innerHTML=`<table><thead><tr><th>Profissional</th><th>Área</th><th>Data e hora</th></tr></thead><tbody>${l.map(a=>`<tr><td>${esc(a.nome)}</td><td>${esc(AREA[a.area]?.nome||'')}</td><td class="num">${new Date(a.em).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</td></tr>`).join('')}</tbody></table>`}).catch(x=>{s.querySelector('.panel-b').textContent='Não foi possível carregar: '+msgErro(x)})}}}
  if(r==='painel'&&coord&&!u.doisFatores&&!document.getElementById('aviso-2fa')){$('#app').insertAdjacentHTML('afterbegin','<div class="callout ready" id="aviso-2fa"><div><b>Recomendado para a coordenação:</b> ative a verificação em duas etapas. Assim, mesmo que alguém descubra sua senha, não consegue entrar sem o código do seu celular.</div><button class="btn" data-srv="2fa">Ativar agora</button></div>')}
  const sel=$('#user-select');if(sel){sel.hidden=true;const lb=document.querySelector('label[for=user-select]');if(lb)lb.hidden=true}
  if(!document.getElementById('srv-acoes')){const d=document.createElement('div');d.id='srv-acoes';d.className='srv-acoes';d.innerHTML=`<span id="srv-status" class="small">Tudo salvo</span><div class="row" style="gap:6px"><button class="btn sm" data-srv="senha">Alterar senha</button><button class="btn sm" data-srv="2fa">Duas etapas</button><button class="btn sm" data-srv="sair">Sair</button></div>`;document.querySelector('.sb-user')?.appendChild(d)}
  const eb=document.querySelector('.envbar');if(eb&&!eb.dataset.srv){eb.dataset.srv='1';eb.innerHTML='<b>Servidor de teste</b>Dados compartilhados entre a equipe. Use apenas dados fictícios até a aprovação da APAE.'}
  if(r==='equipe'){
    document.querySelectorAll('#app section').forEach(s=>{const h=s.querySelector('h2');if(h&&/Dados do protótipo/.test(h.textContent))s.remove()});
    const f=$('#form-prof');
    if(f&&!gest){f.closest('section').innerHTML='<h2>Cadastrar profissional</h2><p class="small muted" style="margin:0">Só a coordenação e a TI cadastram e desativam profissionais.</p>'}
    else if(f&&!$('#np-email')){const reg=$('#np-reg').closest('label');reg.insertAdjacentHTML('afterend',`<label class="f c2" for="np-email">E-mail (login)<input type="text" id="np-email" inputmode="email"></label><label class="f c2" for="np-senha">Senha inicial (8+)<input type="text" id="np-senha"></label>`)}
    document.querySelectorAll('[data-act=rm-prof]').forEach(b=>{const alvo=prof(b.dataset.id);if(!gest||(!coord&&alvo&&alvo.papel==='coord'))b.remove();else{b.textContent='Desativar';const pr=prof(b.dataset.id);b.classList.add('sm');const bx=document.createElement('div');bx.className='row';bx.style.cssText='flex-basis:100%;gap:2px;margin-left:-9px';bx.innerHTML=`<button class="btn sm ghost" data-srv="editar" data-id="${b.dataset.id}">Editar</button><button class="btn sm ghost" data-srv="redefinir" data-id="${b.dataset.id}">Redefinir senha</button>`;b.before(bx);bx.appendChild(b);if(pr){const sub=b.closest('.spread')?.querySelector('.small');if(sub&&pr.email)sub.textContent=(pr.registro||'Sem registro')+' · '+pr.email+(pr.papel&&pr.papel!=='prof'?' · '+PAPEIS[pr.papel].toLowerCase():'')+(pr.doisFatores?' · duas etapas ativa':'');if(pr.doisFatores&&pr.id!==u.id)bx.insertAdjacentHTML('beforeend',`<button class="btn sm ghost" data-srv="rm2fa" data-id="${pr.id}">Desligar duas etapas</button>`)}}});
    if(!coord)document.querySelectorAll('[name=cfg-metodo],[data-cfg]').forEach(x=>x.disabled=true);
    if(!coord)document.querySelectorAll('[data-dx=rederm]').forEach(x=>x.remove());
  }
}
async function srvSalvarFoto(f){await rpc('pts_foto',{p_token:srvToken,p_foto:f||null})}
function srvQR(){return window.qrcode?Promise.resolve():Promise.reject(new Error('gerador de QR code indisponível'))}
function srvDlg2fa(){const u=me();document.getElementById('dlg-2fa')?.remove();const d=document.createElement('div');d.id='dlg-2fa';d.className='dlg';
  d.innerHTML=`<div class="login-card" role="dialog" aria-labelledby="d2-t" style="max-width:440px"><h2 id="d2-t">Verificação em duas etapas</h2>
   <p class="small" style="margin:0">Além da senha, o site pede um código de 6 dígitos que muda a cada 30 segundos no seu celular. Mesmo que alguém descubra sua senha, não consegue entrar.</p>
   <div id="d2-corpo" style="display:flex;flex-direction:column;gap:10px">${u.doisFatores?`<div class="callout signed"><div><b>Ativa</b> na sua conta.</div></div>
     <label class="f" for="d2-cod">Para desligar, digite o código atual do aplicativo<input type="text" id="d2-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label>
     <div class="row"><button class="btn danger" data-srv="2fa-desligar">Desligar</button><button class="btn" data-srv="fechar">Fechar</button></div>`
    :`<div class="row"><button class="btn primary" data-srv="2fa-iniciar">Configurar agora</button><button class="btn" data-srv="fechar">Agora não</button></div>`}</div>
   <p class="small" id="d2-err" style="color:var(--late);font-weight:600;margin:0" hidden></p>
   <p class="small muted" style="margin:0">Perdeu o celular? A coordenação pode desligar as duas etapas da sua conta em Equipe e configurações.</p></div>`;
  document.body.appendChild(d)}
async function srvIniciar(){
  let t=null;try{t=sessionStorage.getItem(TOKEN_KEY)}catch(e){}
  let o=0;try{o=+localStorage.getItem(ATIV_KEY)||0}catch(e){}if(t&&o&&Date.now()-o>INATIVO_MS){try{sessionStorage.removeItem(TOKEN_KEY)}catch(e){}rpc('pts_sair',{p_token:t}).catch(()=>{});srvLogin('Sessão encerrada depois de 15 minutos sem uso. Entre novamente.');return}
  srvMarcaAtiv();
  if(t){try{await srvEntrar(t);return}catch(e){try{sessionStorage.removeItem(TOKEN_KEY)}catch(x){}}}
  srvLogin();
}

