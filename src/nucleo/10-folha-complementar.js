/* ---------- folha complementar (PDF) ---------- */
function svgPng(svg){return new Promise(res=>{const m=svg.match(/width="(\d+(?:\.\d+)?)" height="(\d+(?:\.\d+)?)"/);const w=+m[1],h=+m[2];const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=w*2;c.height=h*2;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);try{res({url:c.toDataURL('image/png'),w,h})}catch(e){res(null)}};img.onerror=()=>res(null);img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}
async function gerarFolha(p){
  if(!window.jspdf){toast('O gerador de PDF não carregou. Verifique a conexão e recarregue.');return}
  const d=dxOf(p),{jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'});
  const M=15,W=210-2*M,BOT=284;let y=14;
  const font=(st,sz)=>{doc.setFont('helvetica',st);doc.setFontSize(sz)};const ink=()=>doc.setTextColor(20,20,20),blue=()=>doc.setTextColor(13,42,87),gray=()=>doc.setTextColor(110,110,110);
  const ensure=h=>{if(y+h>BOT){doc.addPage();y=16}};
  doc.setDrawColor(120);doc.setLineWidth(.2);
  font('bolditalic',11);ink();doc.text(S.inst1,105,y,{align:'center'});y+=5;doc.text(S.inst2,105,y,{align:'center'});y+=7;
  font('bold',12);doc.text('PROJETO TERAPÊUTICO SINGULAR - PTS',105,y,{align:'center'});y+=5;font('bold',10);doc.text('FOLHA COMPLEMENTAR – DIAGNÓSTICO AMPLIADO E PLANO DE CUIDADOS',105,y,{align:'center'});y+=7;
  const kv=(pairs)=>{let x=M;const lh=5;pairs.forEach(([k,v,w])=>{font('normal',8);gray();doc.text(k.toUpperCase(),x,y);font('bold',9.5);blue();doc.text(doc.splitTextToSize(String(v||'—'),w-2)[0],x,y+4.2);x+=w});ink();y+=lh+5};
  doc.setFillColor(245,247,250);doc.rect(M,y-4,W,22,'F');
  kv([['Paciente',p.nome,92],['Prontuário',p.prontuario,30],['Nascimento',fmtD(p.nasc),30],['Idade',idade(p.nasc),28]]);
  kv([['Responsável pelo PTS',(prof(p.respId)?.nome||'')+(prof(p.respId)?' – '+AREA[prof(p.respId).area].nome:''),92],['Hipótese diagnóstica',p.hipotese,88]]);
  y+=2;
  const sec=(t,need)=>{ensure(need||22);font('bold',10.5);ink();doc.text(t,M,y);doc.setDrawColor(26,95,180);doc.setLineWidth(.5);doc.line(M,y+1.6,M+W,y+1.6);doc.setDrawColor(120);doc.setLineWidth(.2);y+=7};
  const par=(label,txt)=>{font('bold',9);ink();ensure(10);doc.text(label,M,y);y+=4.4;font('normal',9.5);blue();const ls=doc.splitTextToSize(txt&&String(txt).trim()?String(txt):'Não preenchido.',W);ls.forEach(l=>{ensure(5);doc.text(l,M,y);y+=4.5});ink();y+=2.5};
  const table=(cols,rows,opts)=>{const lh=4.2,pad=1.6;const draw=(cells,head)=>{font(head?'bold':'normal',head?8.3:8.8);const wrapped=cells.map((c,i)=>doc.splitTextToSize(String(c??''),cols[i].w-2*pad));const h=Math.max(...wrapped.map(w=>w.length))*lh+2*pad;
      if(y+h>BOT){doc.addPage();y=16;if(!head){draw(cols.map(c=>c.t),true);font('normal',8.8)}}
      let x=M;if(head){doc.setFillColor(238,241,245);doc.rect(M,y,W,h,'F')}
      wrapped.forEach((w,i)=>{head?ink():blue();doc.text(w,x+pad,y+pad+3.1);x+=cols[i].w});doc.rect(M,y,W,h);let xx=M;cols.slice(0,-1).forEach(c=>{xx+=c.w;doc.line(xx,y,xx,y+h)});y+=h;ink()};
    draw(cols.map(c=>c.t),true);if(!rows.length){draw([opts&&opts.vazio||'Nenhum registro.',...cols.slice(1).map(()=>'')],false)}else rows.forEach(r=>draw(r,false));y+=4};
  sec('1. Endereço e contato');
  const e=d.end;table([{t:'Endereço',w:96},{t:'Bairro / região',w:44},{t:'CEP',w:20},{t:'Telefone',w:20}],[[[e.logradouro&&(e.logradouro+(e.numero?', '+e.numero:'')),e.complemento].filter(Boolean).join(' – ')+(e.referencia?' (ref.: '+e.referencia+')':''),[e.bairro,e.regiao||regiaoDoBairro(e.bairro)].filter(Boolean).join(' / '),e.cep||'',e.telefone||'']]);
  sec('2. Diagnóstico ampliado');
  DX_TEXTOS.forEach(([k,t])=>par(t,d.textos[k]));
  const g=await svgPng(genoSVG(p));let gw=0,gh=0;if(g){gw=Math.min(W,g.w*0.26);gh=g.h*gw/g.w;if(gh>120){gh=120;gw=g.w*gh/g.h}}
  sec('3. Genograma',gh+18);
  if(g){const w=gw,h=gh;ensure(h+10);doc.addImage(g.url,'PNG',M+(W-w)/2,y,w,h);y+=h+3}
  font('normal',7.5);gray();doc.text('Quadrado: homem · Círculo: mulher · Contorno duplo: paciente · Preenchido em azul: mora com o paciente · X: falecido(a) · Número: idade · // : pais separados',M,y);y+=6;ink();
  if(d.familia.length){table([{t:'Nome',w:52},{t:'Parentesco',w:38},{t:'Idade',w:16},{t:'Mora junto',w:22},{t:'Cuidador(a)',w:24},{t:'Observação',w:28}],d.familia.map(f=>[f.nome||'—',parLabel(f).replace(/^./,c=>c.toUpperCase()),f.idade||'',f.moraJunto?'Sim':'Não',f.cuidador?'Sim':'',f.falecido?'Falecido(a)':'']))}
  const ec=await svgPng(ecoSVG(p));let ew=0,eh=0;if(ec){ew=Math.min(W*0.82,ec.w*0.25);eh=ec.h*ew/ec.w;if(eh>130){eh=130;ew=ec.w*eh/ec.h}}
  sec('4. Ecomapa',eh+18);
  if(ec){const w=ew,h=eh;ensure(h+10);doc.addImage(ec.url,'PNG',M+(W-w)/2,y,w,h);y+=h+3}
  font('normal',7.5);gray();doc.text('Linha grossa: vínculo forte · Linha fina: moderado · Tracejada: frágil · Zigue-zague: conflituoso',M,y);y+=6;ink();
  sec('5. Rede de contrarreferência e apoio');
  table([{t:'Tipo',w:26},{t:'Serviço / pessoa',w:54},{t:'Endereço',w:50},{t:'Telefone',w:28},{t:'Vínculo',w:22}],d.rede.map(r=>[r.tipo,r.nome+(r.obs?' – '+r.obs:''),[r.endereco,r.bairro].filter(Boolean).join(' – '),r.telefone||'',(VINC.find(v=>v[0]===r.vinculo)||['',''])[1]]),{vazio:'Nenhum serviço vinculado.'});
  sec('6. Plano de ações (divisão de responsabilidades)');
  table([{t:'Ação',w:84},{t:'Responsável',w:50},{t:'Prazo',w:24},{t:'Situação',w:22}],p.plano.map(a=>[a.acao,a.resp,a.prazo,(SITU.find(s=>s[0]===a.situacao)||['',''])[1]]),{vazio:'Nenhuma ação cadastrada.'});
  sec('7. Pactuação com o paciente / família');
  const pc=p.pact;ensure(12);kv([['Data',fmtD(pc.data),40],['Conduzida por',prof(pc.profId)?.nome||'',70],['Com quem',pc.comQuem,70]]);
  par('O que foi combinado',pc.combinado);par('Ajustes pedidos pelo paciente / família',pc.ajustes);
  ensure(26);y+=12;doc.line(M+10,y,M+80,y);doc.line(M+100,y,M+170,y);font('normal',9);ink();doc.text('Responsável pelo PTS (assinatura e carimbo)',M+45,y+4.5,{align:'center'});doc.text('Paciente ou responsável',M+135,y+4.5,{align:'center'});
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);font('normal',7);gray();doc.text('Folha complementar do PTS · '+p.nome+' · prontuário '+(p.prontuario||'—')+' · gerado em '+fmtD(todayStr())+' · página '+i+' de '+n,M,292)}
  await salvarArquivo('PTS_'+slug(p.prontuario||'sem-prontuario')+'_'+slug(p.nome)+'_folha_complementar.pdf',doc.output('blob'));
}
