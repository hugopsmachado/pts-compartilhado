/* ---------- exemplo preenchido ---------- */
if(!S.flags.diag1){const p=S.pts.find(x=>x.id==='ex1');if(p&&!p.diag){
  const ubs=S.rede.find(x=>/Aero Rancho Granja/.test(x.nome)),cras=S.rede.find(x=>x.tipo==='CRAS'&&/Aero Rancho/.test(x.nome)),capsi=S.rede.find(x=>/CAPSi/.test(x.nome));
  const L=(u,v,o)=>u?{id:uid(),dirId:u.id,tipo:u.tipo,nome:u.nome,endereco:u.endereco,bairro:u.bairro,telefone:u.telefone,vinculo:v,obs:o||''}:null;
  p.diag={end:{logradouro:'Rua das Garças (exemplo)',numero:'120',complemento:'',bairro:'Jardim Aero Rancho',regiao:'',cep:'',telefone:'(67) 90000-0000',referencia:'Perto da praça (exemplo)'},
   textos:{historico:'Nasceu prematuro (32 semanas), com diagnóstico de PC aos 14 meses. Acompanha no CER desde 2019. Família relata piora das quedas desde que mudou de escola, no início do ano.',
    contexto:'Mora com os pais, a irmã mais velha e a avó materna. A mãe é a cuidadora principal e deixou o emprego para acompanhar as terapias. Vão ao CER de ônibus (cerca de 50 min).',
    rotina:'Cursa o 3º ano em escola municipal, no período da manhã. Recebe BPC. Gosta de futebol e desenho.',
    acoes:'Fisioterapia e fonoaudiologia no CER desde 2019. Aplicação de toxina botulínica em 2025. Órteses suropodálicas renovadas em 2026.',
    vulnerabilidades:'Sobrecarga da mãe. Distância e tempo de deslocamento até o CER. Escola sem adaptações de acessibilidade no pátio.',
    potencialidades:'Muito motivado pelo futebol. Avó participa ativamente do cuidado. Bom vínculo com a professora. Família presente nas terapias.'},
   familia:[{id:uid(),nome:'Marcos Almeida',par:'pai',idade:'38',moraJunto:true},{id:uid(),nome:'Juliana Almeida',par:'mae',idade:'35',moraJunto:true,cuidador:true},{id:uid(),nome:'Beatriz',par:'irmao',sexo:'F',idade:'13',moraJunto:true},{id:uid(),nome:'Dona Lourdes',par:'avo_mf',idade:'67',moraJunto:true},{id:uid(),nome:'Sr. Antônio',par:'avo_mm',idade:'',falecido:true}],
   rede:[L(ubs,'moderado','Vacinação e consultas'),L(cras,'fraco','BPC; nunca foi a grupos'),{id:uid(),tipo:'CER/APAE',nome:'CER – APAE',vinculo:'forte',obs:'Fisio, fono, psico e TO'},{id:uid(),tipo:'Escola',nome:'Escola Municipal (exemplo)',vinculo:'moderado',obs:'Professora parceira; pátio sem acessibilidade'},{id:uid(),tipo:'Religião',nome:'Igreja do bairro',vinculo:'forte',obs:'Família frequenta aos domingos'},{id:uid(),tipo:'Família extensa',nome:'Tios paternos',vinculo:'conflituoso',obs:''}].filter(Boolean),
   sexoPac:'M',uniaoPais:''};
  p.plano=[{id:uid(),acao:'Programa domiciliar de alongamento de tríceps sural, orientado à família',resp:'Hugo Machado (Fisioterapia) / Família',prazo:'Contínuo',situacao:'em andamento'},{id:uid(),acao:'Visita à escola para orientar adaptações no pátio e nas aulas de educação física',resp:'Camila Benites (Terapia Ocupacional)',prazo:'60 dias',situacao:'a iniciar'},{id:uid(),acao:'Encaminhar a mãe para grupo de cuidadores do CRAS',resp:'Diego Ferraz (Psicologia) / CRAS Aero Rancho',prazo:'30 dias',situacao:'a iniciar'},{id:uid(),acao:'Contrarreferência para a USF: acompanhamento de vacinação e crescimento',resp:'Responsável pelo PTS / USF',prazo:'30 dias',situacao:'a iniciar'}];
  p.pact={data:'',profId:'p1',comQuem:'João Pedro e a mãe',combinado:'',ajustes:''};
  S.flags.diag1=true;save(true)}else{S.flags.diag1=true;save(true)}}
