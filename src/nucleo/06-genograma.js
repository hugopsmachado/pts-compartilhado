/* ---------- genograma ---------- */
function wrapTxt(t,max){t=String(t||'');if(t.length<=max)return [t];const w=t.split(' ');const out=[];let cur='';w.forEach(x=>{if((cur+' '+x).trim().length>max&&cur){out.push(cur);cur=x}else cur=(cur+' '+x).trim()});if(cur)out.push(cur);return out.slice(0,2).map((l,i,a)=>i===1&&out.length>2?l.slice(0,max-1)+'…':l)}
function genoSVG(p){
  const d=dxOf(p),fam=d.familia,COL=104,ROWH=128,R=19;
  const by=k=>fam.filter(f=>f.par===k);const one=k=>by(k)[0]||null;
  const pacIdade=idadeAnos(p.nasc);
  const N=[],L=[];
  const node=(f,x,row,extra)=>{const n={f,x,row,...extra};N.push(n);return n};
  const sibs=by('irmao').slice().sort((a,b)=>(+b.idade||0)-(+a.idade||0));
  const older=sibs.filter(s=>pacIdade==null||(+s.idade||0)>=pacIdade),younger=sibs.filter(s=>!older.includes(s));
  const conj=one('conjuge'),filhos=by('filho').slice().sort((a,b)=>(+b.idade||0)-(+a.idade||0));
  const pai=one('pai'),mae=one('mae'),padr=one('padrasto'),madr=one('madrasta');
  const tp=by('tio_p'),tm=by('tio_m');
  const gpP=[one('avo_pm'),one('avo_pf')],gpM=[one('avo_mm'),one('avo_mf')];
  const hasGPp=!!(gpP[0]||gpP[1]||tp.length),hasGPm=!!(gpM[0]||gpM[1]||tm.length);
  const hasGP=hasGPp||hasGPm;
  const hasPar=!!(pai||mae||padr||madr||sibs.length||hasGP);
  let r=0;const RG=hasGP?r++:-1,RP=hasPar?r++:-1,R0=r++,RC=filhos.length?r++:-1;
  const outros=by('outro');const RO=outros.length?r++:-1;
  // geração do paciente
  let x=0;const sibNodes=[];
  older.forEach(s=>{sibNodes.push(node(s,x,R0));x+=COL});
  const pac=node({nome:p.nome.replace(/^\(Exemplo\)\s*/,''),sexo:d.sexoPac,idade:pacIdade,moraJunto:true},x,R0,{pac:true});sibNodes.push(pac);x+=COL;
  let cj=null;if(conj){cj=node(conj,x,R0);x+=COL}
  younger.forEach(s=>{sibNodes.push(node(s,x,R0));x+=COL});
  const sMin=Math.min(...sibNodes.map(n=>n.x)),sMax=Math.max(...sibNodes.map(n=>n.x));
  const yOf=row=>40+row*ROWH;
  if(hasPar){
    const c=(sMin+sMax)/2,gap=(hasGPp&&hasGPm)?2*COL:COL;
    const pn=node(pai||{ph:true},c-gap/2,RP,{sx:'M'}),mn=node(mae||{ph:true},c+gap/2,RP,{sx:'F'});
    const yP=yOf(RP),y0=yOf(R0);
    L.push(`<line x1="${pn.x+R}" y1="${yP}" x2="${mn.x-R}" y2="${yP}" class="ln"/>`);
    if(d.uniaoPais==='separados'){const mx=(pn.x+mn.x)/2;L.push(`<line x1="${mx-6}" y1="${yP+8}" x2="${mx}" y2="${yP-8}" class="ln"/><line x1="${mx}" y1="${yP+8}" x2="${mx+6}" y2="${yP-8}" class="ln"/>`)}
    const barY=y0-R-26;
    L.push(`<line x1="${c}" y1="${yP}" x2="${c}" y2="${barY}" class="ln"/>`);
    L.push(`<line x1="${sMin}" y1="${barY}" x2="${sMax}" y2="${barY}" class="ln"/>`);
    sibNodes.forEach(n=>L.push(`<line x1="${n.x}" y1="${barY}" x2="${n.x}" y2="${y0-R}" class="ln"/>`));
    let left=pn.x-COL,right=mn.x+COL;
    if(madr){const n=node(madr,left,RP);L.push(`<line x1="${n.x+R}" y1="${yP}" x2="${pn.x-R}" y2="${yP}" class="ln dash"/>`);left-=COL}
    if(padr){const n=node(padr,right,RP);L.push(`<line x1="${mn.x+R}" y1="${yP}" x2="${n.x-R}" y2="${yP}" class="ln dash"/>`);right+=COL}
    const tpN=tp.map(t=>{const n=node(t,left,RP);left-=COL;return n}),tmN=tm.map(t=>{const n=node(t,right,RP);right+=COL;return n});
    const grp=(par,tios,gps,sxA,sxB)=>{const all=[par,...tios];const a=Math.min(...all.map(n=>n.x)),b=Math.max(...all.map(n=>n.x));const cc=(a+b)/2;const yG=yOf(RG);
      const ga=node(gps[0]||{ph:true},cc-COL/2,RG,{sx:'M'}),gb=node(gps[1]||{ph:true},cc+COL/2,RG,{sx:'F'});
      L.push(`<line x1="${ga.x+R}" y1="${yG}" x2="${gb.x-R}" y2="${yG}" class="ln"/>`);const bY=yP-R-26;
      L.push(`<line x1="${cc}" y1="${yG}" x2="${cc}" y2="${bY}" class="ln"/><line x1="${a}" y1="${bY}" x2="${b}" y2="${bY}" class="ln"/>`);all.forEach(n=>L.push(`<line x1="${n.x}" y1="${bY}" x2="${n.x}" y2="${yP-R}" class="ln"/>`))};
    if(hasGPp)grp(pn,tpN,gpP);if(hasGPm)grp(mn,tmN,gpM);
  }
  if(cj){const y0=yOf(R0);L.push(`<line x1="${pac.x+R}" y1="${y0}" x2="${cj.x-R}" y2="${y0}" class="ln"/>`)}
  if(filhos.length){const cc=cj?(pac.x+cj.x)/2:pac.x,y0=yOf(R0),yC=yOf(RC),bY=yC-R-26;
    const fN=filhos.map((f,i)=>node(f,cc+(i-(filhos.length-1)/2)*COL,RC));
    L.push(`<line x1="${cc}" y1="${cj?y0:y0+R}" x2="${cc}" y2="${bY}" class="ln"/>`);
    const a=Math.min(...fN.map(n=>n.x)),b=Math.max(...fN.map(n=>n.x));L.push(`<line x1="${a}" y1="${bY}" x2="${b}" y2="${bY}" class="ln"/>`);fN.forEach(n=>L.push(`<line x1="${n.x}" y1="${bY}" x2="${n.x}" y2="${yC-R}" class="ln"/>`))}
  if(outros.length){outros.forEach((o,i)=>node(o,sMin+i*COL,RO))}
  const minX=Math.min(...N.map(n=>n.x))-COL/2-4,maxX=Math.max(...N.map(n=>n.x))+COL/2+4;
  const W=Math.max(360,maxX-minX),H=40+r*ROWH-10,dx=-minX+(W-(maxX-minX))/2;
  const sym=n=>{const f=n.f,cx=n.x,cy=yOf(n.row);
    if(f.ph){return `<g><${(n.sx==='F')?`circle cx="${cx}" cy="${cy}" r="${R}"`:`rect x="${cx-R}" y="${cy-R}" width="${2*R}" height="${2*R}"`} class="sy ph"/><text x="${cx}" y="${cy+4}" class="in">?</text><text x="${cx}" y="${cy+R+14}" class="nm mu">não informado</text></g>`}
    const sx=SEXO_FIXO[f.par]||f.sexo||(n.pac?d.sexoPac:'')||'';const fill=f.moraJunto?'#dbe8f7':'#ffffff';
    let s='';
    if(sx==='M')s=`<rect x="${cx-R}" y="${cy-R}" width="${2*R}" height="${2*R}" fill="${fill}" class="sy"/>`;
    else if(sx==='F')s=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="${fill}" class="sy"/>`;
    else s=`<polygon points="${cx},${cy-R-3} ${cx+R+3},${cy} ${cx},${cy+R+3} ${cx-R-3},${cy}" fill="${fill}" class="sy"/>`;
    if(n.pac)s+=sx==='F'?`<circle cx="${cx}" cy="${cy}" r="${R+5}" class="sy" fill="none"/>`:sx==='M'?`<rect x="${cx-R-5}" y="${cy-R-5}" width="${2*R+10}" height="${2*R+10}" class="sy" fill="none"/>`:`<polygon points="${cx},${cy-R-9} ${cx+R+9},${cy} ${cx},${cy+R+9} ${cx-R-9},${cy}" class="sy" fill="none"/>`;
    if(f.falecido)s+=`<line x1="${cx-R-4}" y1="${cy-R-4}" x2="${cx+R+4}" y2="${cy+R+4}" class="ln"/><line x1="${cx+R+4}" y1="${cy-R-4}" x2="${cx-R-4}" y2="${cy+R+4}" class="ln"/>`;
    if(f.idade!==''&&f.idade!=null)s+=`<text x="${cx}" y="${cy+4}" class="in">${esc(f.idade)}</text>`;
    const nm=wrapTxt(f.nome||(n.pac?'Paciente':''),15);let ty=cy+R+(n.pac?19:14);
    nm.forEach(l=>{s+=`<text x="${cx}" y="${ty}" class="nm">${esc(l)}</text>`;ty+=12});
    s+=`<text x="${cx}" y="${ty}" class="nm mu">${n.pac?'paciente':esc(parLabel(f))}</text>`;ty+=12;
    if(f.cuidador)s+=`<text x="${cx}" y="${ty}" class="nm cu">cuidador(a)</text>`;
    return `<g>${s}</g>`};
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="Genograma">
   <style>.ln{stroke:#333;stroke-width:1.4;fill:none}.dash{stroke-dasharray:5 4}.sy{stroke:#222;stroke-width:1.6}.ph{fill:#fff;stroke-dasharray:4 3;stroke:#888}.in{font-size:12px;font-weight:700;text-anchor:middle;fill:#222}.nm{font-size:10.5px;text-anchor:middle;fill:#222}.mu{fill:#777;font-size:9.5px}.cu{fill:#a85d00;font-size:9.5px;font-weight:700}</style>
   <rect width="100%" height="100%" fill="#ffffff"/><g transform="translate(${dx},0)">${L.join('')}${N.map(sym).join('')}</g>
   ${RO>=0?`<text x="12" y="${yOf(RO)-R-14}" font-size="10" fill="#777">Outras pessoas (sem parentesco desenhado)</text>`:''}</svg>`;
}
