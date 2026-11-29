/* Versão de demonstração: dados só no navegador (localStorage) */
function load(){try{const raw=localStorage.getItem(KEY);if(raw){S=JSON.parse(raw);return}}catch(e){} S=seed()}
function save(now){clearTimeout(saveT);const f=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};if(now)f();else saveT=setTimeout(f,350)}
function migracoesDemo(){
if(!S.flags.residentes1){const ad=(id,nome,area,registro)=>{if(!S.profs.some(x=>x.id===id))S.profs.push({id,nome,area,registro})};ad('p11','Joana Prado','fono','CRFa 0-00002');ad('p12','Tiago Moura','fisio','CREFITO 000003-F');S.flags.residentes1=true;save(true)}
if(!S.flags.hist1){const ja=new Set(S.pts.map(p=>p.id));historicoDemo().forEach(p=>{if(!ja.has(p.id))S.pts.push(p)});S.flags.hist1=true;save(true)}
// resultados dos objetivos nos PTS históricos assinados (para o indicador ter dados)
if(!S.flags.res1){const V=['sim','sim','parcial','sim','nao','sim','parcial','sim'];let n=0;S.pts.filter(p=>/^h\d+$/.test(p.id)&&p.assinadoEm).forEach((p,i)=>{AREAS.forEach((a,j)=>{if(!p.equipe[a.k])return;const ar=p.areas[a.k]||(p.areas[a.k]=novaArea());if(ar.resultado)return;const t=Math.min(Date.now()-86400000*(3+((i+j)%20)),Date.parse(p.assinadoEm.length<=10?p.assinadoEm+'T12:00:00':p.assinadoEm)+86400000*300);ar.resultado={v:V[(i*3+j)%V.length],obs:'',em:new Date(t).toISOString(),por:p.equipe[a.k]};n++})});S.flags.res1=true;if(n)save(true)}
(S.pts||[]).forEach(normalizarPTS);
if(!S.flags.m2){const novos=Object.fromEntries(seed().pts.map(x=>[x.id,x]));const e4=exemploAssinar();novos.ex4=e4;
  S.pts=S.pts.map(p=>{if(novos[p.id]&&S.profs.some(x=>x.id==='p1'))return novos[p.id];
    AREAS.forEach(a=>{const ar=p.areas[a.k];if(ar&&ar.objetivos==null){ar.objetivos=objA(ar);ar.orientacao=ar.orientacao||'';ar.marcos=ar.marcos||'';delete ar.medio;delete ar.longo}});
    if(p.areas.fisio){if(p.areas.fisio.therasuit==null)p.areas.fisio.therasuit=p.therasuit||'';if(p.areas.fisio.aquatica==null)p.areas.fisio.aquatica=p.aquatica||''}return p});
  S.flags.m2=true;save(true)}
if(!S.flags.perfis1){if(S.profs.some(x=>x.id==='p1')){const ad=(id,nome,area,registro,papel)=>{if(!S.profs.some(x=>x.id===id))S.profs.push({id,nome,area,registro,papel})};ad('p8','Marta Lins','fisio','CREFITO 000010-F','sup');ad('p10','Sônia Ribeiro','psico','CRP 00/00001','coord');ad('p9','Rafael Costa','ti','','ti')}S.cobrancas=S.cobrancas||[];S.flags.perfis1=true;save(true)}
}

/* PTS fictícios de meses anteriores, para o painel de indicadores ter o que mostrar na demonstração */
function historicoDemo(){
  let sem=7;const r=()=>{sem|=0;sem=sem+0x6D2B79F5|0;let t=Math.imul(sem^sem>>>15,1|sem);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const ri=(a,b)=>a+Math.floor(r()*(b-a+1)),pick=xs=>xs[Math.floor(r()*xs.length)];
  const dia=n=>{const x=new Date();x.setHours(10,0,0,0);x.setDate(x.getDate()+n);return x};
  const iso=x=>x.toISOString(),ymd=x=>iso(x).slice(0,10);
  const nomes=['Ana Clara Souza','Bernardo Lima','Cecília Rocha','Davi Martins','Elisa Prado','Felipe Duarte','Giovana Reis','Heitor Campos','Isabela Nunes','Joaquim Barros','Laura Menezes','Miguel Freitas','Nina Carvalho','Otávio Ramos'];
  const hip=['Paralisia cerebral – GMFCS III','Síndrome de Down','Atraso do desenvolvimento neuropsicomotor','Transtorno do espectro autista','Mielomeningocele','Paralisia braquial obstétrica'];
  const prof={fisio:['p1','p6'],fono:['p2'],nutri:['p3'],psico:['p4'],to:['p5'],ss:['p7']};
  const obj={fisio:'Ganhar controle de tronco e transferências com menos ajuda.',fono:'Ampliar a comunicação funcional em casa e na escola.',nutri:'Adequar a alimentação para o ganho de peso.',psico:'Apoiar a família na rotina e no manejo do comportamento.',to:'Aumentar a independência na alimentação e no vestir.',ss:'Garantir o acesso ao BPC e ao transporte.'};
  return nomes.map((nome,i)=>{
    const idade=330-i*24+ri(-6,6),aberto=dia(-idade),prazo=dia(-idade+15);
    const areas=['fisio',...['fono','psico','to','nutri','ss'].filter(()=>r()<0.6)];
    const equipe={fisio:null,fono:null,nutri:null,psico:null,to:null,ss:null};areas.forEach(k=>equipe[k]=pick(prof[k]));
    const respId=equipe.fisio;const recente=idade<25;
    const A={};let fim=0;
    for(const k of Object.keys(equipe)){const d=r()<0.75?ri(3,14):ri(15,28);const conc=!recente||(r()<0.5);if(equipe[k]){A[k]={objetivos:obj[k],orientacao:'',marcos:'',concluidoEm:conc?iso(dia(-idade+d)):null,atualizadoEm:iso(dia(-idade+d))};if(conc)fim=Math.max(fim,d)}else A[k]=novaArea()}
    const todas=Object.keys(equipe).every(k=>!equipe[k]||A[k].concluidoEm);
    const assinado=todas&&!recente&&idade>fim+10?ymd(dia(-idade+fim+ri(3,12))):null;
    const p={id:'h'+(i+1),prontuario:String(400+i).padStart(5,'0'),nome:'(Exemplo) '+nome,nasc:ymd(dia(-ri(900,4000))),ensino:pick(['sim','nao','esp']),escolaQual:'',hipotese:pick(hip),
      reab:['fisica'],admissao:ymd(dia(-idade-ri(30,400))),setores:[],respId,objPaciente:'Família quer mais autonomia no dia a dia.',histBreve:'',fatRisco:'',fatPrev:'',previsao:'6',pactuacao:'',
      prazo:ymd(prazo),criadoEm:iso(aberto),assinadoEm:assinado,dataExplicacao:assinado||'',equipe,areas:A,altas:{},plano:[],
      mensagens:[{id:'hm'+i,autorId:respId,texto:'Pessoal, abri o PTS. Prazo de 15 dias para cada área.',em:iso(dia(-idade))}],
      historico:[{id:'hh'+i,em:iso(aberto),texto:'PTS aberto'}]};
    if(assinado&&i%6===2){const em=ymd(dia(-ri(5,40)));areas.forEach(k=>p.altas[k]={em,motivo:'Objetivos alcançados',obs:'',porId:equipe[k],registradoEm:iso(dia(-5))});p.encerradoEm=iso(dia(-5))}
    return normalizarPTS(p)})}
