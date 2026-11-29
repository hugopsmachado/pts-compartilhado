// Testes de interface (navegador de verdade, via Playwright).
// - Demonstração: demonstracao.html, dados no navegador.
// - Servidor: index.html com as chamadas ao Supabase respondidas por um PostgreSQL de teste com os mesmos scripts de sql/.
// Rodar: npm run test:ui   (precisa de DATABASE_URL apontando para um PostgreSQL vazio de teste)
'use strict';
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { chromium } = require('playwright');
const { conectar, preparar, carregarExemplos, rpc, SENHA } = require('./banco');

const URL_DEMO = 'file://' + path.join(__dirname, '..', 'demonstracao.html');
const URL_SRV = 'file://' + path.join(__dirname, '..', 'index.html');
let browser, db, U;

before(async () => {
  browser = await chromium.launch();
  db = await conectar();
  await preparar(db);
  ({ usuarios: U } = await carregarExemplos(db));
});
after(async () => {
  if (browser) await browser.close();
  if (db) await db.end();
});

// Abre uma página e registra erros de JavaScript e violações da política de segurança
async function abrir(url, { servidor = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const pg = await ctx.newPage();
  pg.erros = [];
  pg.on('pageerror', (e) => pg.erros.push(e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) pg.erros.push('CSP: ' + m.text()); });
  await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  if (servidor) {
    await pg.route(/\/rest\/v1\/rpc\//, async (route) => {
      const fn = route.request().url().split('/rpc/')[1];
      const corpo = JSON.parse(route.request().postData() || '{}');
      try {
        const r = await rpc(db, fn, corpo);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r === undefined ? null : r) });
      } catch (e) {
        await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: e.message, code: e.code }) });
      }
    });
  }
  await pg.goto(url);
  await pg.waitForTimeout(500);
  return pg;
}
const ir = async (pg, h) => { await pg.evaluate((x) => { location.hash = x; }, h); await pg.waitForTimeout(350); };
const comoDemo = async (pg, id) => { await ir(pg, '#painel'); await pg.selectOption('#user-select', id); await pg.waitForTimeout(350); };
const entrar = async (pg, quem) => {
  await pg.fill('#lg-email', U[quem].email);
  await pg.fill('#lg-senha', SENHA);
  await pg.click('#form-login button');
  await pg.waitForSelector('#tabs a', { timeout: 5000 });
  await pg.waitForTimeout(300);
};
const paginasPDF = (buf) => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const fechar = (pg) => pg.context().close();

describe('demonstração', () => {
  test('abre sem erros e mostra os PTS de exemplo', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#lista');
    assert.ok((await pg.locator('#flt-body tr[data-q]').count()) >= 1);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('filtros: lista de PTS, supervisão e equipe', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#lista');
    const visiveis = () => pg.locator('#flt-body tr[data-fr]:not([hidden])');
    const total = await visiveis().count();
    await pg.selectOption('[data-flt="lista"][data-k="st"]', 'signed');
    const n = await visiveis().count();
    assert.ok(n >= 1 && n < total);
    for (const t of await visiveis().allInnerTexts()) assert.match(t, /Assinado/);
    // o filtro continua depois de redesenhar a tela (como na atualização automática)
    await ir(pg, '#painel'); await ir(pg, '#lista');
    assert.equal(await visiveis().count(), n);
    await pg.click('[data-act="flt-limpar"][data-tela="lista"]');
    await pg.waitForTimeout(200);
    assert.equal(await visiveis().count(), total);
    // supervisão: clicar nas pendências de um profissional mostra só as dele
    await comoDemo(pg, 'p8');
    const bt = pg.locator('[data-act="flt-set"][data-k="prof"]').first();
    const pid = await bt.getAttribute('data-v');
    await bt.click(); await pg.waitForTimeout(300);
    const pids = await pg.locator('[data-flt-lista="sup"] tr[data-fr]:not([hidden])').evaluateAll((rs) => rs.map((r) => r.dataset.pid));
    assert.ok(pids.length >= 1 && pids.every((x) => x === pid));
    // equipe: filtro por perfil
    await ir(pg, '#equipe');
    await pg.selectOption('[data-flt="equipe"][data-k="papel"]', 'coord');
    await pg.waitForTimeout(200);
    assert.equal(await pg.locator('[data-flt-lista="equipe"] [data-fr]:not([hidden])').count(), 1);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('CEP preenche rua e bairro; loteamento é reconhecido com bairro oficial e região', async () => {
    const pg = await abrir(URL_DEMO);
    await pg.route('https://viacep.com.br/**', (r) => r.fulfill({ json: r.request().url().includes('79115000')
      ? { logradouro: 'Rua Barra da Corda', bairro: 'Jardim Botafogo', localidade: 'Campo Grande', uf: 'MS' } : { erro: true } }));
    await ir(pg, '#pts-ex1');
    await pg.click('[data-tab=diag]'); await pg.waitForTimeout(300);
    await pg.fill('#dx-cep', '00000000'); await pg.waitForTimeout(300);
    assert.match(await pg.textContent('#dx-cep-st'), /não encontrado/);
    await pg.fill('#dx-cep', '79115000'); await pg.waitForTimeout(600);
    assert.equal(await pg.inputValue('#dx-log'), 'Rua Barra da Corda');
    assert.equal(await pg.inputValue('#dx-bairro'), 'Jardim Botafogo');
    assert.match(await pg.textContent('#dx-binfo'), /Pioneiros.*Anhanduizinho/);
    assert.match(await pg.$eval('#dx-reg', (s) => s.options[0].textContent), /Anhanduizinho/);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('resultado dos objetivos, renovação com o PTS anterior e os novos PDFs', async () => {
    const pg = await abrir(URL_DEMO);
    const baixar = async (fn) => { const [d] = await Promise.all([pg.waitForEvent('download'), fn()]); return d.suggestedFilename(); };
    await comoDemo(pg, 'p1');
    await ir(pg, '#pts-ex3');
    await pg.click('#area-fisio [data-act=res-escolher][data-v=sim]');
    await pg.fill('#res-obs-fisio', 'equilíbrio melhorou');
    await pg.click('#area-fisio [data-act=res-salvar]'); await pg.waitForTimeout(300);
    assert.match(await pg.textContent('#area-fisio .area-res'), /Alcançados.*equilíbrio melhorou/s);
    // outra área não pode registrar pela fisioterapia
    assert.equal(await pg.locator('#area-nutri [data-act=res-escolher]').count(), 0);
    await comoDemo(pg, 'p5');
    await ir(pg, '#pts-ex3');
    await pg.click('[data-act=renovar]'); await pg.waitForTimeout(500);
    const novo = (await pg.evaluate(() => location.hash)).replace('#editar-', '');
    await ir(pg, '#pts-' + novo);
    assert.match(await pg.textContent('#area-fisio details.ant'), /Alcançados/);
    await pg.click('details.menu-doc summary');
    assert.match(await baixar(() => pg.click('[data-act=plano-familia]')), /^Plano_de_cuidado_.*\.pdf$/);
    await ir(pg, '#carta-' + novo);
    await pg.fill('#ct-nome', 'UBS Teste');
    assert.match(await baixar(() => pg.click('#form-carta [type=submit]')), /^Carta_contrarreferencia_UBS_Teste_.*\.pdf$/);
    await comoDemo(pg, 'p10');
    await ir(pg, '#indicadores');
    assert.match(await pg.textContent('.stats'), /alcançaram os objetivos/);
    assert.match(await baixar(() => pg.click('[data-act=ind-pdf]')), /^Relatorio_indicadores_PTS_.*\.pdf$/);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('abrir um PTS novo', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#novo');
    await pg.fill('#f-nome', '(Teste) Paciente Novo');
    await pg.fill('#f-pront', '55555');
    await pg.fill('#f-nasc', '2019-01-10');
    await pg.selectOption('#f-eq-psico', 'p4');
    await pg.click('#form-pts button[type=submit]');
    await pg.waitForTimeout(400);
    assert.match(await pg.locator('.banner h1').innerText(), /Paciente Novo/);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('profissional preenche e conclui a própria área', async () => {
    const pg = await abrir(URL_DEMO);
    await comoDemo(pg, 'p4');
    await ir(pg, '#pts-ex1');
    await pg.fill('#t-psico-obj', 'Objetivo do teste');
    await pg.click('#area-psico [data-act=concluir]');
    await pg.waitForTimeout(300);
    assert.ok(await pg.locator('#area-psico [data-act=reabrir]').count());
    assert.equal(await pg.locator('#area-fisio textarea:not([readonly])').count(), 0, 'área de outra pessoa é só leitura');
    await fechar(pg);
  });

  test('a ficha em PDF sai com 2 páginas', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#ficha-ex4');
    const [d] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-act=gov-baixar]')]);
    const buf = require('fs').readFileSync(await d.path());
    assert.equal(paginasPDF(buf), 2);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('alta de uma área e desfazer', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#pts-ex1');
    await pg.click('[data-act=alta-abrir][data-area=fono]');
    await pg.click('#form-alta button[type=submit]');
    await pg.waitForTimeout(300);
    assert.ok(await pg.locator('#area-fono .pill.alta').count());
    await pg.click('#area-fono [data-act=alta-desfazer]');
    await pg.click('#area-fono [data-act=alta-desfazer]'); // pede confirmação
    await pg.waitForTimeout(300);
    assert.equal(await pg.locator('#area-fono .pill.alta').count(), 0);
    await fechar(pg);
  });

  test('supervisão cobra e o profissional vê a cobrança', async () => {
    const pg = await abrir(URL_DEMO);
    await comoDemo(pg, 'p8');
    const b = pg.locator('[data-act=cobrar]').first();
    const para = await b.getAttribute('data-para');
    await b.click();
    await pg.waitForTimeout(300);
    await comoDemo(pg, para);
    assert.ok(await pg.locator('.callout.late').count());
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('indicadores: coordenação vê o painel e baixa o CSV; profissional não acessa', async () => {
    const pg = await abrir(URL_DEMO);
    await comoDemo(pg, 'p10');
    await ir(pg, '#indicadores');
    assert.match(await pg.locator('#app h1').innerText(), /Indicadores/);
    assert.ok((await pg.locator('.ind-linha').count()) >= 6);
    const [d] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-act=ind-csv]')]);
    const csv = require('fs').readFileSync(await d.path(), 'utf8');
    assert.match(csv, /prontuario;situacao;aberto_em/);
    assert.ok(!/\(Exemplo\)/.test(csv), 'o CSV não leva o nome do paciente');
    await comoDemo(pg, 'p1');
    await ir(pg, '#indicadores');
    assert.equal(await pg.evaluate(() => location.hash), '#painel');
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('notificações: contador, abrir zera, clicar leva ao lugar certo', async () => {
    const pg = await abrir(URL_DEMO);
    await comoDemo(pg, 'p1');
    assert.ok(await pg.locator('.notif-n').count(), 'tem notificações novas');
    await pg.click('[data-act=notif]');
    assert.ok((await pg.locator('.notif-painel li').count()) >= 1);
    assert.equal(await pg.locator('.notif-n').count(), 0, 'abrir o painel zera o contador');
    const href = await pg.locator('.notif-painel li button').first().getAttribute('data-href');
    await pg.locator('.notif-painel li button').first().click();
    await pg.waitForTimeout(300);
    assert.equal(await pg.evaluate(() => location.hash), href);
    assert.equal(await pg.locator('.notif-painel').count(), 0);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('troca de profissional: antes e depois da assinatura da família', async () => {
    const pg = await abrir(URL_DEMO);
    await ir(pg, '#pts-ex1');
    await pg.click('#area-fono [data-act=troca-abrir]');
    await pg.selectOption('#tr-novo', 'p11');
    await pg.click('#form-troca button[type=submit]');
    await pg.waitForTimeout(300);
    assert.match(await pg.locator('#area-fono .area-h').innerText(), /Joana Prado/);
    // PTS assinado: a ficha continua com quem assinou
    await ir(pg, '#lista');
    const assinado = await pg.evaluate(() => { const r = [...document.querySelectorAll('#flt-body tr[data-q]')].find((tr) => /Assinado/.test(tr.innerText)); return r && r.dataset.go; });
    await ir(pg, '#' + assinado);
    const area = await pg.evaluate(() => { const b = document.querySelector('[data-act=troca-abrir]'); return b && b.dataset.area; });
    const antes = await pg.locator('#area-' + area + ' .area-h .small').innerText();
    await pg.click('#area-' + area + ' [data-act=troca-abrir]');
    const opcoes = await pg.locator('#tr-novo option[value]:not([value=""])').count();
    if (opcoes) {
      await pg.selectOption('#tr-novo', { index: 1 });
      await pg.click('#form-troca button[type=submit]');
      await pg.waitForTimeout(300);
      const nomeAntes = antes.replace(' (você)', '').trim();
      await ir(pg, '#' + assinado.replace('pts-', 'ficha-'));
      assert.match(await pg.locator('#app').innerText(), new RegExp(nomeAntes), 'a ficha assinada mantém quem assinou');
    }
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('TI não abre PTS', async () => {
    const pg = await abrir(URL_DEMO);
    await comoDemo(pg, 'p9');
    await ir(pg, '#pts-ex1');
    assert.equal(await pg.evaluate(() => location.hash), '#painel');
    await fechar(pg);
  });
});

describe('versão com servidor', () => {
  test('login: senha errada mostra aviso; certa entra, sem erros nem bloqueios da política de segurança', async () => {
    const pg = await abrir(URL_SRV, { servidor: true });
    await pg.fill('#lg-email', U.hugo.email);
    await pg.fill('#lg-senha', 'errada');
    await pg.click('#form-login button');
    await pg.waitForTimeout(400);
    assert.match(await pg.locator('#lg-err').innerText(), /incorretos/);
    await entrar(pg, 'hugo');
    await ir(pg, '#lista');
    assert.ok((await pg.locator('#flt-body tr[data-q]').count()) >= 1);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('duas pessoas editando campos diferentes do mesmo PTS: nada se perde', async () => {
    const a = await abrir(URL_SRV, { servidor: true });
    const b = await abrir(URL_SRV, { servidor: true });
    const d = (await db.query("select dados from public.pts_pts where id='ex1'")).rows[0].dados;
    const membros = Object.keys(U).filter((q) => (d.respId === U[q].id || Object.values(d.equipe).includes(U[q].id)) && U[q].papel === 'prof').slice(0, 2);
    await entrar(a, membros[0]);
    await entrar(b, membros[1]);
    await ir(a, '#pts-ex1');
    await ir(b, '#pts-ex1');
    await a.fill('#cs-fatRisco', 'Risco escrito por A');
    await b.fill('#cs-fatPrev', 'Prevenção escrita por B');
    await a.locator('#cs-fatRisco').blur();
    await b.locator('#cs-fatPrev').blur();
    await a.waitForTimeout(2000);
    const f = (await db.query("select dados from public.pts_pts where id='ex1'")).rows[0].dados;
    assert.equal(f.fatRisco, 'Risco escrito por A');
    assert.equal(f.fatPrev, 'Prevenção escrita por B');
    assert.deepEqual([...a.erros, ...b.erros], []);
    await fechar(a);
    await fechar(b);
  });

  test('a mensagem de um chega ao outro (atualização automática)', async () => {
    const a = await abrir(URL_SRV, { servidor: true });
    const b = await abrir(URL_SRV, { servidor: true });
    await entrar(a, 'larissa');
    await entrar(b, 'hugo');
    await ir(a, '#pts-ex1');
    await a.click('[data-tab=discussao]');
    await a.fill('#msg-txt', 'Mensagem de teste automático');
    await a.click('#form-msg button[type=submit]');
    await ir(b, '#pts-ex1');
    await b.click('[data-tab=discussao]');
    await b.waitForFunction(() => document.querySelector('#msgs')?.innerText.includes('Mensagem de teste automático'), null, { timeout: 15000 });
    await fechar(a);
    await fechar(b);
  });

  test('notificações no servidor: mensagem nova aparece para o colega e o "visto" fica guardado', async () => {
    const a = await abrir(URL_SRV, { servidor: true });
    const b = await abrir(URL_SRV, { servidor: true });
    await entrar(a, 'larissa');
    await entrar(b, 'hugo');
    await b.click('[data-act=notif]');
    await b.click('[data-act=notif]');
    await b.waitForTimeout(1200);
    assert.equal(await b.locator('.notif-n').count(), 0);
    await ir(a, '#pts-ex1');
    await a.click('[data-tab=discussao]');
    await a.fill('#msg-txt', 'Notificação de teste');
    await a.click('#form-msg button[type=submit]');
    await b.waitForSelector('.notif-n', { timeout: 15000 });
    // o "visto" foi salvo no servidor: num novo acesso, o contador mostra só o que é novo
    const c = await abrir(URL_SRV, { servidor: true });
    await entrar(c, 'hugo');
    assert.equal(await c.locator('.notif-n').innerText(), '1');
    assert.deepEqual([...a.erros, ...b.erros, ...c.erros], []);
    await fechar(a); await fechar(b); await fechar(c);
  });

  test('quem não é da equipe não vê o PTS', async () => {
    const d = (await db.query("select id, dados from public.pts_pts")).rows;
    const fora = Object.keys(U).find((q) => U[q].papel === 'prof' && d.some((r) => r.dados.respId !== U[q].id && !Object.values(r.dados.equipe || {}).includes(U[q].id)));
    const alvo = d.find((r) => r.dados.respId !== U[fora].id && !Object.values(r.dados.equipe || {}).includes(U[fora].id));
    const pg = await abrir(URL_SRV, { servidor: true });
    await entrar(pg, fora);
    await ir(pg, '#pts-' + alvo.id);
    assert.match(await pg.locator('#app').innerText(), /não faz parte da equipe|não encontrado/i);
    await fechar(pg);
  });

  test('supervisão cobra pelo site e a cobrança chega ao profissional', async () => {
    const s = await abrir(URL_SRV, { servidor: true });
    await entrar(s, 'marta');
    const b = s.locator('[data-act=cobrar]').first();
    if (!(await b.count())) { await fechar(s); return; }
    const para = await b.getAttribute('data-para');
    await b.click();
    await s.waitForTimeout(1500);
    const quem = Object.keys(U).find((q) => U[q].id === para);
    const p = await abrir(URL_SRV, { servidor: true });
    await entrar(p, quem);
    assert.ok(await p.locator('.callout.late').count());
    assert.deepEqual([...s.erros, ...p.erros], []);
    await fechar(s);
    await fechar(p);
  });

  test('TI cadastra uma supervisora e não vê pacientes', async () => {
    const pg = await abrir(URL_SRV, { servidor: true });
    await entrar(pg, 'rafael');
    await ir(pg, '#lista');
    assert.equal(await pg.evaluate(() => location.hash), '#painel');
    await ir(pg, '#equipe');
    assert.equal(await pg.locator('#np-papel option[value=coord]').count(), 0);
    await pg.fill('#np-nome', 'Nova Supervisora');
    await pg.selectOption('#np-papel', 'sup');
    await pg.fill('#np-email', 'nova.sup@t');
    await pg.fill('#np-senha', 'senha1234');
    await pg.click('#form-prof button[type=submit]');
    await pg.waitForTimeout(800);
    const r = await db.query("select papel from public.pts_usuarios where email='nova.sup@t'");
    assert.equal(r.rows[0].papel, 'sup');
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });

  test('saída automática depois de 15 minutos sem uso', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.clock.install();
    const pg = await ctx.newPage();
    await pg.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await pg.route(/\/rest\/v1\/rpc\//, async (route) => {
      const fn = route.request().url().split('/rpc/')[1];
      try { const r = await rpc(db, fn, JSON.parse(route.request().postData() || '{}')); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r === undefined ? null : r) }); }
      catch (e) { await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: e.message }) }); }
    });
    await pg.goto(URL_SRV);
    await pg.clock.runFor(500);
    await entrar(pg, 'diego');
    await pg.clock.runFor(16 * 60 * 1000);
    await pg.waitForSelector('#lg-email', { timeout: 5000 });
    assert.match(await pg.locator('#login').innerText(), /15 minutos/);
    await ctx.close();
  });

  test('foto de perfil: envia, aparece para os outros e pode ser removida', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const pg = await abrir(URL_SRV, { servidor: true });
    await entrar(pg, 'camila');
    await pg.click('[data-act=perfil]');
    await pg.setInputFiles('#pf-file', { name: 'foto.png', mimeType: 'image/png', buffer: png });
    await pg.waitForTimeout(1500);
    const r = await db.query('select foto from public.pts_usuarios where id=$1', [U.camila.id]);
    assert.match(r.rows[0].foto || '', /^data:image\/jpeg;base64,/);
    const outro = await abrir(URL_SRV, { servidor: true });
    await entrar(outro, 'sonia');
    await ir(outro, '#equipe');
    assert.ok(await outro.locator('img.avatar').count() >= 1);
    await pg.click('[data-act=foto-remover]');
    await pg.waitForTimeout(1000);
    const r2 = await db.query('select foto from public.pts_usuarios where id=$1', [U.camila.id]);
    assert.equal(r2.rows[0].foto, null);
    assert.deepEqual([...pg.erros, ...outro.erros], []);
    await fechar(pg);
    await fechar(outro);
  });

  test('a ficha em PDF sai com 2 páginas também na versão com servidor', async () => {
    const pg = await abrir(URL_SRV, { servidor: true });
    await entrar(pg, 'hugo');
    await ir(pg, '#ficha-ex4');
    const [d] = await Promise.all([pg.waitForEvent('download', { timeout: 15000 }), pg.click('[data-act=gov-baixar]')]);
    assert.equal(paginasPDF(require('fs').readFileSync(await d.path())), 2);
    assert.deepEqual(pg.erros, []);
    await fechar(pg);
  });
});
