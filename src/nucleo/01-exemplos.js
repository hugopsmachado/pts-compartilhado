/* ---------- dados de exemplo ---------- */
function seed(){
  const P=(id,nome,area,registro)=>({id,nome,area,registro});
  const profs=[
    P('p1','Hugo Machado','fisio','CREFITO 000000-F'),
    P('p6','Paulo Arce','fisio','CREFITO 000001-F'),
    P('p2','Larissa Ortiz','fono','CRFa 0-00000'),
    P('p3','Renata Kato','nutri','CRN 00000'),
    P('p4','Diego Ferraz','psico','CRP 00/00000'),
    P('p5','Camila Benites','to','CREFITO 000002-TO'),
    P('p7','Fernanda Arruda','ss','CRESS 00000')
  ];
  const d=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString()};
  const day=(n)=>d(n).slice(0,10);
  const A=(objetivos,orientacao,marcos,conc,extra)=>Object.assign({objetivos,orientacao,marcos,concluidoEm:conc?d(-2):null,atualizadoEm:objetivos?d(-2):null},extra||{});
  const pts=[
  {id:'ex1',prontuario:'00123',nome:'(Exemplo) João Pedro Almeida',nasc:'2017-03-14',ensino:'sim',escolaQual:'',hipotese:'Paralisia cerebral espástica bilateral (diplegia) – GMFCS II',
   reab:['fisica'],admissao:'2024-02-12',setores:['neuroped','orto','fisiatria'],
   respId:'p1',objPaciente:'Família deseja que ele consiga andar na escola sem cair e subir no ônibus sozinho. Quer ser mais bem compreendido pelos colegas quando fala.',
   histBreve:'Nasceu prematuro (32 semanas) e teve o diagnóstico de PC aos 18 meses. Marcha independente, com quedas frequentes no recreio. Mora com a mãe e a avó materna. Necessidades: mobilidade na escola, transporte e comunicação.',
   fatRisco:'Renda familiar baixa, aguardando BPC. Mãe trabalha em período integral e a avó tem limitação de saúde. Mora a 12 km do CER.',
   fatPrev:'Frequenta escola regular com boa aceitação dos colegas. Família assídua e participativa. Independente nas AVDs básicas, com supervisão no banho.',
   previsao:'6',pactuacao:'Mãe: fazer o programa domiciliar de alongamento 5 vezes por semana e trazer o calendário preenchido. Avó: levar ao transporte escolar com a órtese colocada. Família: avisar a equipe com antecedência em caso de falta.',
   prazo:day(5),criadoEm:d(-6),assinadoEm:null,dataExplicacao:'',
   equipe:{fisio:'p1',fono:'p2',nutri:null,psico:'p4',to:'p5',ss:'p7'},
   areas:{
    fisio:A('Melhorar o equilíbrio dinâmico e a resistência na marcha, reduzindo as quedas no ambiente escolar; ganhar amplitude de dorsiflexão.','Programa domiciliar de alongamento de tríceps sural 5 vezes por semana e uso diário da órtese.','Subir e descer o degrau do ônibus com apoio do corrimão\nAndar 50 m em terreno irregular sem quedas\nPermanecer 10 segundos em apoio unipodal',true,{therasuit:'sim',aquatica:'nao'}),
    fono:A('Melhorar a inteligibilidade da fala em conversa com familiares e colegas; ampliar o controle respiratório para a fala.','Ler em voz alta 10 minutos por dia com a mãe e evitar completar as frases por ele.','Ser compreendido pela professora na maior parte das conversas\nFormar frases de 5 palavras com fala inteligível',true),
    nutri:A('','','',false),
    psico:A('Acolher a criança e a família em relação às frustrações nas atividades escolares e fortalecer a autoestima.','','',false),
    to:A('','','',false),
    ss:A('Orientar a família sobre o BPC e o passe livre no transporte coletivo; articular com o CRAS de referência o acompanhamento da família.','Levar ao CRAS os documentos listados para o cadastro no CadÚnico.','',false)},
   mensagens:[
    {id:uid(),autorId:'p1',texto:'Pessoal, abri o PTS do João Pedro. A família trouxe como principal queixa as quedas no recreio e a dificuldade de subir no ônibus escolar. Indiquei Therasuit.',em:d(-6)},
    {id:uid(),autorId:'p2',texto:'Preenchi a parte da fono. A mãe comentou que ele tem evitado falar na sala por vergonha. Diego, vale olhar isso também?',em:d(-3)},
    {id:uid(),autorId:'p4',texto:'Vou incluir. Já escrevi os objetivos; a orientação familiar e os marcos eu fecho depois da próxima sessão com a família.',em:d(-2)}],
   historico:[{em:d(-6),texto:'PTS aberto por Hugo Machado'},{em:d(-2),texto:'Fisioterapia concluiu os objetivos'},{em:d(-2),texto:'Fonoaudiologia concluiu os objetivos'}]},
  {id:'ex2',prontuario:'00456',nome:'(Exemplo) Maria das Graças Souza',nasc:'1968-07-02',ensino:'nao',escolaQual:'',hipotese:'Sequela de AVC isquêmico com hemiparesia à direita e afasia de expressão',
   reab:['fisica'],admissao:'2025-09-03',setores:['fisiatria'],
   respId:'p2',objPaciente:'Quer voltar a cozinhar para a família e conseguir ir sozinha à igreja do bairro. Gostaria de falar ao telefone com a filha.',
   histBreve:'AVC isquêmico há 8 meses, com hemiparesia à direita e afasia de expressão. Mora com o marido e uma filha. Antes do AVC era independente e cuidava da casa.',
   fatRisco:'Hipertensão com uso irregular da medicação. Marido idoso. Casa com escada na entrada.',
   fatPrev:'Filha presente e participativa. Boa adesão às terapias. Marcha com bengala. Frequenta a igreja do bairro.',
   previsao:'12',pactuacao:'Paciente: tomar a medicação conforme a prescrição e fazer os exercícios domiciliares. Filha: acompanhar às terapias e ajudar no treino de comunicação em casa.',
   prazo:day(-1),criadoEm:d(-12),assinadoEm:null,dataExplicacao:'',
   equipe:{fisio:'p6',fono:'p2',nutri:'p3',psico:'p4',to:'p5'},
   areas:{
    fisio:A('Melhorar a velocidade e a simetria da marcha com bengala; treino de transferências e de equilíbrio para reduzir o risco de quedas em casa.','Retirar tapetes soltos e instalar barra de apoio no banheiro; caminhada diária acompanhada.','Sentar e levantar sem apoio das mãos\nAndar 500 m com bengala até a igreja',true,{therasuit:'nao',aquatica:'sim'}),
    fono:A('Ampliar a comunicação funcional com pistas e prancha de apoio; nomeação de itens do dia a dia.','Dar tempo para ela responder e usar a prancha de comunicação nas conversas da família.','Nomear 20 objetos do cotidiano\nManter conversa curta ao telefone com a filha',true),
    nutri:A('Ajustar a consistência e o fracionamento das refeições; reduzir o sódio da dieta.','Usar temperos naturais e evitar embutidos e enlatados.','Manter o peso atual em 3 meses',true),
    psico:A('Acolher o luto pelas perdas funcionais e favorecer a adesão ao tratamento.','Incentivar a participação dela nas decisões da casa.','Retomar a ida semanal à igreja',true),
    to:A('Treino de AVDs com adaptação para o uso do membro superior direito; avaliar adaptações na cozinha.','Deixar os utensílios mais usados em altura acessível.','Preparar uma refeição simples com supervisão\nVestir a blusa sem ajuda',true)},
   mensagens:[{id:uid(),autorId:'p2',texto:'Todos preencheram, obrigada! Vou marcar com a família para explicar o PTS e colher a assinatura.',em:d(-1)}],
   historico:[{em:d(-12),texto:'PTS aberto por Larissa Ortiz'},{em:d(-2),texto:'Todas as áreas concluíram os objetivos'}]},
  {id:'ex3',prontuario:'00789',nome:'(Exemplo) Ana Luiza Ramos',nasc:'2019-11-20',ensino:'sim',escolaQual:'',hipotese:'Transtorno do espectro autista com atraso do desenvolvimento motor',
   reab:['intelectual'],admissao:'2024-08-15',setores:['neuroped','psiqped'],
   respId:'p5',objPaciente:'Família quer que ela se alimente com mais variedade e consiga se vestir sozinha.',
   histBreve:'Diagnóstico de TEA aos 3 anos, com atraso motor. Seletividade alimentar importante. Mora com os pais e um irmão mais velho.',
   fatRisco:'Crises em ambientes ruidosos. Rede de apoio restrita aos pais.',
   fatPrev:'Frequenta escola regular com professora de apoio. Pais muito engajados no tratamento.',
   previsao:'6',pactuacao:'Pais: seguir a rotina visual em casa e oferecer um alimento novo por semana.',
   prazo:'2025-10-15',criadoEm:'2025-10-01T12:00:00.000Z',assinadoEm:'2025-10-20T12:00:00.000Z',dataExplicacao:'2025-10-20',
   equipe:{fisio:'p1',fono:null,nutri:'p3',psico:'p4',to:'p5'},
   areas:{
    fisio:A('Melhorar a coordenação motora grossa e o equilíbrio.','Brincadeiras de pular e circuito no parque 3 vezes por semana.','Pular com os dois pés juntos\nSubir escada alternando os pés',true,{therasuit:'nao',aquatica:'nao'}),
    fono:A('','','',false),
    nutri:A('Ampliar o repertório alimentar com exposição gradual.','Oferecer o alimento novo junto com um preferido, sem forçar.','Aceitar uma fruta nova\nIncluir um legume no almoço',true),
    psico:A('Orientar a família quanto ao manejo de crises.','Antecipar mudanças da rotina com o quadro visual.','Reduzir as crises na escola',true),
    to:A('Treino de vestir peças simples com apoio visual.','Deixar a roupa separada na ordem de vestir.','Vestir camiseta e short sem ajuda',true)},
   mensagens:[],historico:[{em:'2025-10-01T12:00:00.000Z',texto:'PTS aberto por Camila Benites'},{em:'2025-10-20T12:00:00.000Z',texto:'Assinatura do responsável registrada'}]}
  ];
  return {profs,pts,currentUser:'p1',lidos:{},flags:{},inst1:'Associação de Pais e Amigos dos Excepcionais – APAE',inst2:'Centro Especializado de Reabilitação – CER'};
}
let S;
/* load() e save() vêm do arquivo da versão (demo.js ou servidor.js) */
let saveT;

load();
S.metodoAss=S.metodoAss||'govbr';
function exemploAssinar(){
  const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString()};
  const A=(objetivos,orientacao,marcos,extra)=>Object.assign({objetivos,orientacao,marcos,concluidoEm:d(-1),atualizadoEm:d(-1)},extra||{});
  return {id:'ex4',prontuario:'00999',nome:'(Exemplo) Carlos Henrique Duarte',nasc:'1961-05-09',ensino:'nao',escolaQual:'',hipotese:'Sequela de AVC isquêmico com hemiparesia à esquerda',
   reab:['fisica'],admissao:'2025-10-20',setores:['fisiatria'],
   respId:'p5',objPaciente:'Quer voltar a andar até a padaria sozinho e conseguir tomar banho sem ajuda da esposa.',
   histBreve:'AVC isquêmico há 4 meses, com hemiparesia à esquerda. Mora com a esposa, que é a principal cuidadora. Antes trabalhava como motorista.',
   fatRisco:'Sobrecarga da esposa. Diabetes. Aguarda auxílio por incapacidade.',
   fatPrev:'Motivado para o tratamento. Marcha com bengala. Filhos ajudam aos fins de semana.',
   previsao:'6',pactuacao:'Paciente: fazer os exercícios domiciliares todos os dias. Esposa: acompanhar às terapias e estimular que ele faça sozinho o que já consegue.',
   prazo:d(3).slice(0,10),criadoEm:d(-8),assinadoEm:null,dataExplicacao:'',
   equipe:{fisio:'p1',fono:'p2',nutri:null,psico:'p4',to:'p5'},
   areas:{
    fisio:A('Melhorar o equilíbrio e a simetria da marcha com bengala; treino de transferências e de sentar e levantar.','Caminhada diária de 15 minutos acompanhado; exercícios de sentar e levantar.','Andar 300 m com bengala até a padaria\nLevantar da cadeira sem apoio das mãos',{therasuit:'nao',aquatica:'sim'}),
    fono:A('Avaliar e acompanhar a deglutição; orientar a família quanto à consistência dos alimentos.','Oferecer os alimentos na consistência orientada, com ele sentado nas refeições.','Alimentação por via oral sem engasgos'),
    nutri:novaArea(),
    psico:A('Acolher o paciente e a esposa diante das mudanças na rotina e na autonomia.','Dividir as tarefas de cuidado com os filhos.','Reduzir a sobrecarga relatada pela esposa'),
    to:A('Treino de AVDs (banho e vestuário) e avaliação de adaptações no banheiro.','Instalar barra de apoio e usar cadeira de banho.','Tomar banho sozinho com barra e cadeira de banho')},
   mensagens:[{id:uid(),autorId:'p5',texto:'Hugo, só falta a sua assinatura no gov.br para eu imprimir e chamar a família.',em:d(0)}],
   historico:[{em:d(-8),texto:'PTS aberto por Camila Benites'},{em:d(-1),texto:'Todas as áreas concluíram os objetivos'},{em:d(0),texto:'Assinaturas gov.br de Larissa Ortiz, Diego Ferraz e Camila Benites simuladas (demonstração)'}],
   gov:{base:null,ass:{p2:{em:d(0),simulado:true},p4:{em:d(0),simulado:true},p5:{em:d(0),simulado:true}}}};
}
S.flags=S.flags||{};
if(!S.flags.ex4){if(!S.pts.some(x=>x.id==='ex4')&&S.profs.some(x=>x.id==='p1'))S.pts.unshift(exemploAssinar());S.flags.ex4=true;save(true)}
S.pedidos=S.pedidos||[];
if(!S.flags.ss1){if(!S.profs.some(x=>x.area==='ss')&&S.profs.some(x=>x.id==='p1'))S.profs.push({id:'p7',nome:'Fernanda Arruda',area:'ss',registro:'CRESS 00000'});S.flags.ss1=true;save(true)}
if(!S.flags.ped1){const d=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString()};
  if(S.profs.some(x=>x.id==='p1')&&S.profs.some(x=>x.id==='p3'))S.pedidos.push({id:'ped1',nome:'(Exemplo) Antônia Ferreira Lima',prontuario:'00310',solicitanteId:'p3',destinoId:'p1',
    motivo:'Atendo a dona Antônia na Nutrição há 3 semanas e ela ainda não tem PTS. Ela também faz Fisioterapia com você.',criadoEm:d(-9),cobrancas:[d(-2)],status:'aguardando',historico:[{em:d(-9),texto:'Pedido feito por Renata Kato'},{em:d(-2),texto:'Renata Kato cobrou a abertura'}]});
  S.flags.ped1=true;save(true)}
const diasDesde=iso=>Math.max(0,Math.floor((Date.now()-new Date(iso).getTime())/864e5));
const haDias=iso=>{const n=diasDesde(iso);return n===0?'hoje':n===1?'há 1 dia':'há '+n+' dias'};
const pedById=id=>S.pedidos.find(x=>x.id===id);
function pedidosPara(uid){return S.pedidos.filter(x=>x.status==='aguardando'&&x.destinoId===uid)}
function ptsDoProntuario(pr){pr=(pr||'').trim();if(!pr)return null;const v=S.pts.find(x=>x.prontuario===pr&&!x.assinadoEm&&!x.encerradoEm);if(v)return v;const i=(S.indice||[]).find(x=>x.prontuario===pr&&x.ativo);return i?{id:i.id,nome:'paciente de outra equipe',respId:i.respId,oculto:true}:null}
function pedAtrasado(x){return x.status==='aguardando'&&diasDesde(x.criadoEm)>=7}
function textoCobranca(x){const de=prof(x.solicitanteId),para=prof(x.destinoId);return `Olá, ${para?.nome.split(' ')[0]||''}! O paciente ${x.nome}${x.prontuario?' (prontuário '+x.prontuario+')':''} ainda não tem PTS aberto. Pedi a abertura no PTS Compartilhado ${haDias(x.criadoEm)}. Consegue abrir? Assim a equipe já pode preencher os objetivos. – ${de?.nome||''} (${de?AREA[de.area].nome:''})`}
const GOV=()=>S.metodoAss==='govbr';
const ASSINADOR='https://assinador.iti.br/';
const VALIDADOR='https://validar.iti.gov.br/';
