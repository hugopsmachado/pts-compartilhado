/* ---------- arquivos ---------- */
let dlP=null;
function downloadsCap(){if(!dlP)dlP=(window.claude&&window.claude.use)?window.claude.use('downloads').catch(()=>null):Promise.resolve(null);return dlP}
async function salvarArquivo(filename,blob){
  const dl=await downloadsCap();
  if(dl){try{await dl.save({filename,data:blob});toast('Arquivo salvo.')}catch(err){if(err&&err.code==='declined')return;toast('Não foi possível salvar o arquivo nesta visualização.')}return}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}catch(err){toast('Não foi possível baixar o arquivo.')}
}
/* abre a janela de impressão do navegador com o PDF; se o navegador não deixar (alguns celulares), abre o PDF numa aba ou baixa */
function imprimirPDF(blob,nome){
  const url=URL.createObjectURL(blob);document.getElementById('frm-imprimir')?.remove();
  const f=document.createElement('iframe');f.id='frm-imprimir';f.title='Impressão';f.style.cssText='position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
  let ok=false;
  f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();ok=true}catch(e){}if(!ok){const w=window.open(url,'_blank');if(!w)salvarArquivo(nome,blob)}},300)};
  f.src=url;document.body.appendChild(f);toast('Abrindo a impressão…');
}
function slug(s){return String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,40)}

async function gerarPDF(p,opt){p=fichaVista(p);
  if(!window.jspdf){toast('O gerador de PDF não carregou. Verifique a conexão e recarregue.');return}
  const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:'mm',format:'a4'});
  const M=16,W=210-2*M,LH=5.5,BOT=286;let y=15;
  opt=opt||{};if(opt.versao)doc.setProperties({title:'PTS '+p.nome,subject:'PTS-VERSAO-'+opt.versao,keywords:'PTS-VERSAO-'+opt.versao,creator:'PTS Compartilhado'});
  const gAss=GOV()&&!opt.base?govAss(p):{};
  const ink=()=>doc.setTextColor(20,20,20), blue=()=>doc.setTextColor(13,42,87);
  const ensure=h=>{if(y+h>BOT){doc.addPage();y=18}};
  const font=(st,sz)=>{doc.setFont('helvetica',st);doc.setFontSize(sz)};
  doc.setDrawColor(110);doc.setLineWidth(.2);
  function wrap(text,firstW,restW){const out=[];const paras=String(text||'').split('\n');paras.forEach(pa=>{const words=pa.split(/\s+/).filter(Boolean);let lim=out.length?restW:firstW;let cur='';if(!words.length){out.push('');return}words.forEach(w=>{const t=cur?cur+' '+w:w;if(!cur||doc.getTextWidth(t)<=lim)cur=t;else{out.push(cur);cur=w;lim=restW}});out.push(cur)});return out.length?out:['']}
  function field(label,value,x,w,minLines,bold){font(bold?'bold':'normal',10);ink();doc.text(label,x,y);const lw=doc.getTextWidth(label)+2;font('normal',10);const lines=wrap(value,w-lw-1,w-1);while(lines.length<(minLines||1))lines.push('');lines.forEach((ln,i)=>{if(i>0){y+=LH;ensure(LH)}const x0=i===0?x+lw:x;blue();doc.text(ln,x0+.5,y);doc.line(x0,y+1.2,x+w,y+1.2)});ink();return lines.length}
  function box(x,label,on){doc.rect(x,y-3.2,3.6,3.6);if(on){font('bold',9);doc.text('X',x+.7,y-.3)}font('normal',10);doc.text(label,x+5,y);return x+5+doc.getTextWidth(label)+5}
  // cabeçalho (modelo do CER, 2 páginas)
  const seta=(x,yy)=>{doc.setFillColor(20,20,20);doc.triangle(x,yy-3.1,x,yy-.1,x+2.8,yy-1.6,'F')};
  function cabec(){try{doc.addImage(LOGO_APAE,'JPEG',M,6,16.6,22);doc.addImage(LOGO_CER,'JPEG',210-M-22.4,6,22.4,22)}catch(e){}
    y=15;font('bolditalic',12.5);ink();doc.text(S.inst1,105,y,{align:'center'});y+=6;doc.text(S.inst2,105,y,{align:'center'});y+=8;
    font('normal',12);doc.text('PROJETO TERAPEUTICO SINGULAR - PTS',105,y,{align:'center'});y+=8}
  const ensure2=h=>{if(y+h>BOT){doc.addPage();cabec()}};
  cabec();
  field('Prontuário:',p.prontuario,M+W-62,62);y+=LH+1.2;
  field('Nome do Paciente:',p.nome,M,W);y+=LH+.6;
  const ySave=y;field('Data de Nascimento:',fmtD(p.nasc),M,72);y=ySave;field('Idade:',idade(p.nasc),M+78,W-78);y+=LH+.6;
  font('normal',10);doc.text('Frequenta ensino regular:',M,y);let bx=M+doc.getTextWidth('Frequenta ensino regular:')+3;bx=box(bx,'Sim',p.ensino==='sim');bx=box(bx,'Não',p.ensino==='nao');bx=box(bx,'Escola especializada: Qual:',p.ensino==='esp');
  {const x0=bx-3;doc.line(x0,y+1.2,M+W,y+1.2);if(p.ensino==='esp'&&p.escolaQual){blue();doc.text(doc.splitTextToSize(p.escolaQual,M+W-x0-1)[0],x0+.5,y);ink()}}y+=LH+.6;
  field('Hipótese Diagnóstica:',p.hipotese,M,W);y+=LH+.6;
  font('normal',10);doc.text('Reabilitação',M,y);bx=M+doc.getTextWidth('Reabilitação')+3;REAB.forEach(([k,t])=>{bx=box(bx,t,(p.reab||[]).includes(k))});y+=LH+.6;
  field('Data de admissão no sistema:',fmtD(p.admissao),M,W);y+=LH+.6;
  const r=prof(respDoc(p));field('Profissional Responsável pelo PTS:',r?r.nome+' – '+AREA[r.area].nome:'',M,W,1,true);y+=LH+.6;
  field('Objetivos manifestados pelo paciente/responsável:',p.objPaciente,M,W,2);y+=LH+2;
  ensure2(30);font('normal',10);ink();seta(M+4,y);doc.text('Breve histórico (clínico e funcional):',M+9,y);let hx=M+9+doc.getTextWidth('Breve histórico (clínico e funcional):')+1.5;font('normal',8.5);doc.text('resumo do caso, genograma, necessidades de saúde (geral)',hx,y);y+=LH+.6;
  field('',p.histBreve,M,W,3);y+=LH+3;
  // fator biopsicossocial
  {font('normal',9);const cw2=W/2;const tl=doc.splitTextToSize(String(p.fatRisco||''),cw2-4),tr=doc.splitTextToSize(String(p.fatPrev||''),cw2-4);
   const hb=Math.max(26,12+Math.max(tl.length,tr.length)*4.2);ensure2(hb+8);
   doc.rect(M,y,W,7);font('bold',10.5);doc.text('Fator Biopsicossocial',105,y+5,{align:'center'});y+=7;
   doc.rect(M,y,cw2,hb);doc.rect(M+cw2,y,cw2,hb);
   font('normal',9.5);ink();doc.text(doc.splitTextToSize('Fatores de risco (fragilidades do caso – renda, benefícios, rede apoio):',cw2-4),M+2,y+4.5);
   doc.text(doc.splitTextToSize('Fatores preventivos (potencialidades do caso – se vai à escola, faz uso de medicação, funcionalidade, AVDs):',cw2-4),M+cw2+2,y+4.5);
   font('normal',9);blue();doc.text(tl,M+2,y+14);doc.text(tr,M+cw2+2,y+14);ink();y+=hb+5}
  // setor médico
  ensure2(22);font('bold',10.5);doc.text('Setor médico (que está inserido/avaliado)',105,y,{align:'center'});y+=5.5;
  {const cols=4,cw4=W/cols;font('normal',9.5);for(let i=0;i<SETORES.length;i++){const c=Math.floor(i/3),rr=i%3;const x=M+4+c*cw4;const yy=y+rr*5;const yb=y;y=yy;box(x,SETORES[i][1],(p.setores||[]).includes(SETORES[i][0]));y=yb}y+=15+2}
  // objetivos por área
  ensure2(14);font('normal',10);ink();seta(M+4,y);font('bold',10);doc.text('Objetivos',M+9,y);const wO=doc.getTextWidth('Objetivos');font('normal',10);doc.text('(resultado que se pretende alcançar, desenvolver ou melhorar)',M+9+wO+1.8,y);y+=LH+.8;
  const cmp=(k,c)=>p.equipe[k]?((c==='objetivos'?objA(p.areas[k]):(p.areas[k]?.[c]||''))||(c==='objetivos'&&altaDe(p,k)?'Alta em '+fmtD(altaDe(p,k).em):'')):'Não se aplica';
  naFicha(p,AREAS.map(a=>a.k)).forEach(k=>{ensure2(LH*4);const vo=cmp(k,'objetivos');field(AREA[k].form,vo,M,W,vo.trim()?1:2,true);y+=LH+.2;field('Orientação familiar:',cmp(k,'orientacao'),M,W);y+=LH+.2;
    if(k==='fisio'){ensure2(LH*2);font('normal',10);ink();let t='*Encaminhamento para Therasuit';doc.text(t,M,y);let bx2=M+doc.getTextWidth(t)+3;bx2=box(bx2,'Sim',fisioSN(p,'therasuit')==='sim');box(bx2,'Não',fisioSN(p,'therasuit')==='nao');y+=LH;
      t='*Encaminhamento para Fisioterapia Aquática';doc.text(t,M,y);bx2=M+doc.getTextWidth(t)+3;bx2=box(bx2,'Sim',fisioSN(p,'aquatica')==='sim');box(bx2,'Não',fisioSN(p,'aquatica')==='nao');y+=LH+.2}
    y+=1});
  // marcos
  {const mk=naFicha(p,MARCOS_ORDER);const cw2=W/2;const rows=Math.ceil(mk.length/2);
   const lst=k=>{if(!p.equipe[k])return ['Não se aplica'];const m=String(p.areas[k]?.marcos||'').split('\n').map(s=>s.trim()).filter(Boolean);return m.length?m:['','','']};
   ensure2(24);font('bold',10);ink();doc.text('Marcos de desenvolvimento/funcionalidade',M,y);const wM=doc.getTextWidth('Marcos de desenvolvimento/funcionalidade');font('normal',10);doc.text('(etapa observável e alcançável de evolução),',M+wM+1.8,y);y+=4.6;doc.text('habilidade / meta funcional:',M,y);y+=2;
   for(let i=0;i<rows;i++){const ks=[mk[2*i],mk[2*i+1]];const ls=ks.map(k=>k?lst(k).flatMap(x=>doc.splitTextToSize(x||' ',cw2-12)):[]);const hh=Math.max(24,8+Math.max(...ls.map(l=>l.length))*4.6);ensure2(hh+2);
    ks.forEach((k,j)=>{if(!k)return;const x=M+j*cw2;doc.rect(x,y,cw2,hh);font('normal',10);ink();doc.text(AREA[k].nome==='Terapia Ocupacional'?'T. Ocupacional':AREA[k].nome,x+2.5,y+5);
      let yy=y+10.5;lst(k).forEach(item=>{const parts=doc.splitTextToSize(item||' ',cw2-12);doc.setFillColor(20,20,20);doc.circle(x+7,yy-1.2,.7,'F');font('normal',9.5);blue();parts.forEach((pt,pi)=>{doc.text(pt,x+10,yy);yy+=4.6});ink()})});
    y+=hh}
   y+=6;font('normal',10);ink();doc.text('Previsão para atingir marcos:',M,y);let bx3=M+doc.getTextWidth('Previsão para atingir marcos:')+3;bx3=box(bx3,'3 meses',p.previsao==='3');bx3=box(bx3+6,'6 meses',p.previsao==='6');box(bx3+6,'12 meses',p.previsao==='12');y+=LH+3}
  // pactuação
  {ensure2(48);font('normal',10);ink();seta(M+4,y);font('bold',10);doc.text('Pactuação com corresponsabilização da família:',M+9,y);y+=LH+.6;field('',p.pactuacao,M+9,W-9,3);y+=LH+2.5;
   font('bold',9.6);const dl=doc.splitTextToSize('Obs: '+DECL,W-9);dl.forEach(ln=>{ensure2(5);doc.text(ln,M+9,y,{maxWidth:W-9,align:'justify'});y+=4.6});y+=4}
  // data, assinaturas
  // 3 quadros por linha (~59 mm cada) para caber o carimbo do gov.br (~59 x 16 mm) sem invadir o vizinho.
  // A altura dos quadros se ajusta ao espaço que sobra na página (28 a 34 mm, deixando ao menos 18 mm livres no meio);
  // se não couber, o bloco vai para a página seguinte.
  {const sig=SIG_ORDER;const COL=3,cw=W/COL,nl=Math.ceil(sig.length/COL),RESTO=6+27;
   let th=Math.min(34,Math.floor((BOT-y-RESTO)/nl));if(th<28){doc.addPage();cabec();th=34}
   font('bold',10.5);ink();doc.text('Assinatura e carimbo',M,y);
   font('normal',10);const tD='Data da explicação:',lw=34,dx=M+W-lw;doc.text(tD,dx-2-doc.getTextWidth(tD),y);doc.line(dx,y+1.2,dx+lw,y+1.2);if(p.dataExplicacao){blue();doc.text(fmtD(p.dataExplicacao),dx+1,y);ink()}
   y+=3;
   for(let i=0;i<sig.length;i++){const k=sig[i];const x=M+(i%COL)*cw;if(i&&i%COL===0)y+=th;doc.rect(x,y,cw,th);font('normal',9);ink();doc.text(AREA[k].sig,x+1.5,y+3.8);const pr=prof(p.equipe[k]);const sg=!GOV()&&p.equipe[k]&&p.areas[k]?.assinatura;
    if(sg){try{doc.addImage(await sigImg(sg),'PNG',x+1.5,y+5,30,10)}catch(e){}font('normal',6);blue();doc.text('Ass. eletrônica '+fmtD(sg.em)+' · Cód. '+sg.codigo,x+1.5,y+th-5.6)}
    const ga=p.equipe[k]&&gAss[p.equipe[k]];if(ga){font('bold',6.4);doc.setTextColor(34,105,63);doc.text('Assinado digitalmente via gov.br em '+fmtD(ga.em),x+1.5,y+8)}
    if(pr){font('normal',6.8);blue();const t=pr.nome+(pr.registro?' · '+pr.registro:'');const ls=doc.splitTextToSize(t,cw-3);
      if(ls.length>1){doc.text(doc.splitTextToSize(pr.nome,cw-3)[0],x+1.5,y+th-4.6);doc.text(doc.splitTextToSize(pr.registro||'',cw-3)[0],x+1.5,y+th-1.8)}else doc.text(t,x+1.5,y+th-1.8)}ink()}
   y+=th+22}
  {const sw=74,sx1=M,sx2=M+W-sw;doc.line(sx1,y-4,sx1+sw,y-4);doc.line(sx2,y-4,sx2+sw,y-4);font('bold',9.5);ink();doc.text('Assinatura e carimbo do responsável pelo PTS',sx1+sw/2,y+.5,{align:'center'});doc.text('Paciente/ Responsável',sx2+sw/2,y+.5,{align:'center'});
   if(gAss[respDoc(p)]){font('normal',6.2);doc.setTextColor(34,105,63);doc.text('Assinado digitalmente via gov.br em '+fmtD(gAss[respDoc(p)].em),sx1+sw/2,y+4,{align:'center'});ink()}
   if(!GOV()&&p.assResp){try{doc.addImage(await sigImg(p.assResp),'PNG',sx1+sw/2-15,y-14.5,30,10)}catch(e){}font('normal',5.8);blue();doc.text('Ass. eletrônica '+fmtD(p.assResp.em)+' · Cód. '+p.assResp.codigo,sx1+sw/2,y+4,{align:'center'});ink()}}
  // rodapé discreto
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);font('normal',7);doc.setTextColor(140);doc.text('Gerado pelo PTS Compartilhado em '+fmtD(todayStr())+(GOV()?(opt.versao?' · Versão para assinatura '+opt.versao:'')+'. Assinaturas digitais gov.br conferíveis em validar.iti.gov.br.':'. Assinaturas eletrônicas da equipe conferíveis pelo código na aba "Verificar assinatura".')+(n>1?' · página '+i+' de '+n:''),M,292)}
  const blob=doc.output('blob');if(opt&&opt.retornar)return blob;
  salvarArquivo('PTS_'+slug(p.prontuario||'sem-prontuario')+'_'+slug(p.nome)+'.pdf',blob);
}
