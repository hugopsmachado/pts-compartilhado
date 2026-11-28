/* ---------- ecomapa ---------- */
function ecoSVG(p){
  const d=dxOf(p),rede=d.rede.filter(r=>r.nome||r.tipo);const n=rede.length;
  const W=680,Rr=n>10?230:205,H=2*Rr+150,cx=W/2,cy=H/2,RC=74,RS=50;
  const casa=[p.nome.replace(/^\(Exemplo\)\s*/,'').split(' ')[0]+' (paciente)',...d.familia.filter(f=>f.moraJunto).map(f=>(f.nome||PAR[f.par]||'').split(' ')[0]+' ('+parLabel(f).split(' ')[0]+')')];
  let s=`<circle cx="${cx}" cy="${cy}" r="${RC}" fill="#dbe8f7" stroke="#1a5fb4" stroke-width="2"/>`;
  const lines=casa.slice(0,6);if(casa.length>6)lines[5]='+'+(casa.length-5)+' pessoas';
  s+=`<text x="${cx}" y="${cy-RC+22}" class="t b">Domicílio</text>`;
  lines.forEach((l,i)=>{s+=`<text x="${cx}" y="${cy-RC+38+i*13}" class="t">${esc(l.length>22?l.slice(0,21)+'…':l)}</text>`});
  rede.forEach((r,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(n,1);const sx=cx+Rr*Math.cos(a),sy=cy+Rr*Math.sin(a);
    const x1=cx+RC*Math.cos(a),y1=cy+RC*Math.sin(a),x2=sx-RS*Math.cos(a),y2=sy-RS*Math.sin(a);
    if(r.vinculo==='conflituoso'){const segs=14;let pts=[];for(let k=0;k<=segs;k++){const t=k/segs;const px=x1+(x2-x1)*t,py=y1+(y2-y1)*t;const off=(k%2?1:-1)*(k===0||k===segs?0:5);pts.push((px-off*Math.sin(a)).toFixed(1)+','+(py+off*Math.cos(a)).toFixed(1))}s+=`<polyline points="${pts.join(' ')}" fill="none" stroke="#b42318" stroke-width="1.8"/>`}
    else s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" stroke-width="${r.vinculo==='forte'?4.5:r.vinculo==='fraco'?1.6:1.8}" ${r.vinculo==='fraco'?'stroke-dasharray="6 5"':''}/>`;
    const [bg,fg]=GCOR[GRUPO(r.tipo)];
    s+=`<circle cx="${sx}" cy="${sy}" r="${RS}" fill="${bg}" stroke="${fg}" stroke-width="1.6"/>`;
    s+=`<text x="${sx}" y="${sy-16}" class="t b" fill="${fg}">${esc((r.tipo||'').toUpperCase().slice(0,18))}</text>`;
    const nm=(r.nome||'').replace(/^(UBS|USF|UBSF|US|CRAS|CAPS)\s+/,'');wrapTxt(nm,17).concat(wrapTxt(nm,17).length<2?[]:[]).slice(0,3).forEach((l,k)=>{s+=`<text x="${sx}" y="${sy-1+k*12}" class="t">${esc(l)}</text>`});
  });
  if(!n)s+=`<text x="${cx}" y="${cy+RC+40}" class="t" fill="#777">Vincule serviços e pessoas para montar o ecomapa</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="Ecomapa"><style>.t{font-size:10.5px;text-anchor:middle;fill:#222}.b{font-weight:700;font-size:10px}</style><rect width="100%" height="100%" fill="#ffffff"/>${s}</svg>`;
}
const LEG_GENO=`<div class="leg"><span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="#fff" stroke="#222"/></svg>Homem</span><span><svg width="14" height="14"><circle cx="7" cy="7" r="6" fill="#fff" stroke="#222"/></svg>Mulher</span><span><svg width="16" height="16"><rect x="3" y="3" width="10" height="10" fill="#fff" stroke="#222"/><rect x="1" y="1" width="14" height="14" fill="none" stroke="#222"/></svg>Paciente</span><span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="#dbe8f7" stroke="#222"/></svg>Mora com o paciente</span><span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="#fff" stroke="#222"/><path d="M0 0L14 14M14 0L0 14" stroke="#222"/></svg>Falecido(a)</span><span><svg width="26" height="10"><path d="M1 5H25M10 9L13 1M13 9L16 1" stroke="#333" fill="none"/></svg>Pais separados</span><span>Número = idade</span></div>`;
const LEG_ECO=`<div class="leg"><span><svg width="28" height="8"><line x1="0" y1="4" x2="28" y2="4" stroke="#333" stroke-width="4.5"/></svg>Vínculo forte</span><span><svg width="28" height="8"><line x1="0" y1="4" x2="28" y2="4" stroke="#333" stroke-width="1.8"/></svg>Moderado</span><span><svg width="28" height="8"><line x1="0" y1="4" x2="28" y2="4" stroke="#333" stroke-width="1.6" stroke-dasharray="6 5"/></svg>Frágil</span><span><svg width="28" height="10"><polyline points="0,5 4,1 8,9 12,1 16,9 20,1 24,9 28,5" fill="none" stroke="#b42318" stroke-width="1.6"/></svg>Conflituoso</span>${Object.entries({saude:'Saúde',assist:'Assistência social',educ:'Educação',com:'Comunidade/trabalho',pess:'Pessoas'}).map(([k,t])=>`<span><svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="${GCOR[k][0]}" stroke="${GCOR[k][1]}"/></svg>${t}</span>`).join('')}</div>`;
