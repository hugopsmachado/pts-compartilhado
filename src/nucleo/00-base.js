let srvToken=null; /* sessão do servidor; fica null na demonstração */
function mostrarErro(msg){try{let el=document.getElementById('errbar');if(!el){el=document.createElement('div');el.id='errbar';el.setAttribute('role','alert');el.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:50;background:#b42318;color:#fff;padding:10px 14px;border-radius:4px;font:13px Segoe UI,Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25)';document.body.appendChild(el)}el.textContent='Erro no site (me envie esta mensagem): '+msg}catch(e){}}
window.addEventListener('error',e=>mostrarErro((e.message||'erro')+(e.lineno?' [linha '+e.lineno+']':'')));
window.addEventListener('unhandledrejection',e=>mostrarErro(String(e.reason&&e.reason.message||e.reason)));
const AREAS=[
 {k:'fisio',nome:'Fisioterapia',form:'Fisioterapia:',sig:'Fisioterapeuta',sigla:'FT'},
 {k:'fono',nome:'Fonoaudiologia',form:'Fonoaudiologia:',sig:'Fonoaudiólogo',sigla:'FO'},
 {k:'nutri',nome:'Nutrição',form:'Nutrição:',sig:'Nutricionista',sigla:'NU'},
 {k:'psico',nome:'Psicologia',form:'Psicologia:',sig:'Psicólogo',sigla:'PS'},
 {k:'to',nome:'Terapia Ocupacional',form:'T. Ocupacional:',sig:'T. Ocupacional',sigla:'TO'},
 {k:'ss',nome:'Serviço Social',form:'Serviço Social:',sig:'Assistente Social',sigla:'SS'}
];
const SIG_ORDER=['fono','fisio','to','psico','nutri','ss'];
const MARCOS_ORDER=['fono','psico','fisio','nutri','to','ss'];
const REAB=[['intelectual','Intelectual'],['fisica','Física'],['multipla','Múltipla'],['visual','Visual'],['auditiva','Auditiva'],['ostomia','Ostomia'],['opm','OPM']];
const SETORES=[['pediatria','Pediatria'],['neuroped','Neuropediatra'],['oftalmo','Oftalmologia'],['bera','BERA/Audiometria'],['otorrino','Otorrinolaringologia'],['psiqped','Psiquiatria Pediátrica'],['enferm','Enfermagem/Ostomia'],['fisiatria','Fisiatria'],['gastro','Gastroenterologia'],['opm','OPM'],['orto','Ortopedia'],['genetica','Genética Pediátrica']];
const DECL='Declaro ciência de que o descumprimento reiterado e injustificado das responsabilidades pactuadas no PTS poderá resultar no encerramento do acompanhamento, mediante decisão fundamentada da equipe, após orientações, avaliação das dificuldades e tentativas de repactuação, com comunicação prévia ao responsável e orientação para continuidade do cuidado na rede.';
function novaArea(){return {objetivos:'',orientacao:'',marcos:'',concluidoEm:null,atualizadoEm:null}}
function objA(ar){return ar?(ar.objetivos!=null?ar.objetivos:[ar.medio,ar.longo].filter(Boolean).join('\n')):''}
function fisioSN(p,c){const f=p.areas&&p.areas.fisio;return (f&&f[c]!=null?f[c]:p[c])||''}
function naFicha(p,ordem){return ordem} // todas as áreas saem na ficha; quem não atende aparece como "Não se aplica"
function escolaTxt(p){return p.ensino==='sim'?'Sim':p.ensino==='nao'?'Não':p.ensino==='esp'?'Escola especializada'+(p.escolaQual?': '+p.escolaQual:''):'—'}
function listaTxt(lista,sel){return lista.filter(([k])=>(sel||[]).includes(k)).map(x=>x[1]).join(', ')}
const AREA=Object.fromEntries(AREAS.map(a=>[a.k,a]));
AREA.ti={k:'ti',nome:'Tecnologia da Informação'};
const PAPEIS={prof:'Profissional',sup:'Supervisão de área',coord:'Coordenação',ti:'TI (suporte técnico)'};
const papelDe=u=>(u&&u.papel)||'prof',ehSup=u=>papelDe(u)==='sup',ehTI=u=>papelDe(u)==='ti',ehCoord=u=>papelDe(u)==='coord';
const KEY='pts-compartilhado-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* identificador aleatório (12 caracteres, gerador criptográfico do navegador) */
const uid=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,b=>'abcdefghijklmnopqrstuvwxyz0123456789'[b%36]).join('')};
const nowISO=()=>new Date().toISOString();
const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function fmtD(s){if(!s)return '';const [y,m,d]=s.slice(0,10).split('-');return d+'/'+m+'/'+y}
function fmtDT(iso){if(!iso)return '';const d=new Date(iso);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+' às '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function addMonths(s,n){const d=new Date(s.slice(0,10)+'T12:00:00');d.setMonth(d.getMonth()+n);return d.toISOString().slice(0,10)}
function idade(nasc){if(!nasc)return '';const b=new Date(nasc+'T12:00:00'),t=new Date();let y=t.getFullYear()-b.getFullYear(),m=t.getMonth()-b.getMonth();if(t.getDate()<b.getDate())m--;if(m<0){y--;m+=12}if(y<0)return '';if(y<3)return y>0?`${y} ano${y>1?'s':''} e ${m} ${m===1?'mês':'meses'}`:`${m} ${m===1?'mês':'meses'}`;return y+' anos'}
