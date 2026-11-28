/* Versão de demonstração: dados só no navegador (localStorage) */
function load(){try{const raw=localStorage.getItem(KEY);if(raw){S=JSON.parse(raw);return}}catch(e){} S=seed()}
function save(now){clearTimeout(saveT);const f=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};if(now)f();else saveT=setTimeout(f,350)}
function migracoesDemo(){
(S.pts||[]).forEach(normalizarPTS);
if(!S.flags.m2){const novos=Object.fromEntries(seed().pts.map(x=>[x.id,x]));const e4=exemploAssinar();novos.ex4=e4;
  S.pts=S.pts.map(p=>{if(novos[p.id]&&S.profs.some(x=>x.id==='p1'))return novos[p.id];
    AREAS.forEach(a=>{const ar=p.areas[a.k];if(ar&&ar.objetivos==null){ar.objetivos=objA(ar);ar.orientacao=ar.orientacao||'';ar.marcos=ar.marcos||'';delete ar.medio;delete ar.longo}});
    if(p.areas.fisio){if(p.areas.fisio.therasuit==null)p.areas.fisio.therasuit=p.therasuit||'';if(p.areas.fisio.aquatica==null)p.areas.fisio.aquatica=p.aquatica||''}return p});
  S.flags.m2=true;save(true)}
if(!S.flags.perfis1){if(S.profs.some(x=>x.id==='p1')){const ad=(id,nome,area,registro,papel)=>{if(!S.profs.some(x=>x.id===id))S.profs.push({id,nome,area,registro,papel})};ad('p8','Marta Lins','fisio','CREFITO 000010-F','sup');ad('p10','Sônia Ribeiro','psico','CRP 00/00001','coord');ad('p9','Rafael Costa','ti','','ti')}S.cobrancas=S.cobrancas||[];S.flags.perfis1=true;save(true)}
}
