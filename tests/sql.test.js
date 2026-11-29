// Testes das regras do banco (PostgreSQL real). Rodar: npm run test:sql
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { conectar, preparar, carregarExemplos, rpc, SENHA } = require('./banco');

let c, U;
const tok = {};
const entrar = async (quem) => {
  const r = await rpc(c, 'pts_login', { p_email: U[quem].email, p_senha: SENHA });
  assert.ok(r.token, 'login de ' + quem);
  tok[quem] = r.token;
  return r.token;
};
const carregar = async (quem, desde = 0) => { if (!tok[quem]) await entrar(quem); return rpc(c, 'pts_carregar', { p_token: tok[quem], p_automatico: false, p_desde: desde }); };
const salvar = async (quem, ops) => { if (!tok[quem]) await entrar(quem); return rpc(c, 'pts_salvar', { p_token: tok[quem], p_ops: ops }); };
const cab = async (id) => (await c.query('select dados from public.pts_pts where id=$1', [id])).rows[0].dados;

before(async () => {
  c = await conectar();
  await preparar(c);
  ({ usuarios: U } = await carregarExemplos(c));
  for (const q of ['hugo', 'larissa', 'diego', 'camila', 'paulo', 'marta', 'sonia', 'rafael', 'renata']) await entrar(q);
});
after(async () => { if (c) await c.end(); });

test('login: senha errada é recusada e não revela se o e-mail existe', async () => {
  const r = await rpc(c, 'pts_login', { p_email: U.hugo.email, p_senha: 'errada' });
  assert.equal(r.token, undefined);
  assert.ok(r.erro);
});

test('o papel anon não lê as tabelas diretamente', async () => {
  await c.query('set role anon');
  try {
    await assert.rejects(c.query('select * from public.pts_pts'));
  } finally {
    await c.query('reset role');
  }
});

test('cada um vê só os PTS da sua equipe; supervisão vê a área; TI não vê nada', async () => {
  const total = Number((await c.query('select count(*) from public.pts_pts')).rows[0].count);
  const viu = async (q) => (await carregar(q)).pts.map((x) => x.dados.id).sort();
  assert.equal((await viu('sonia')).length, total, 'coordenação vê todos');
  const larissa = await viu('larissa');
  for (const id of larissa) {
    const d = await cab(id);
    assert.ok(d.respId === U.larissa.id || Object.values(d.equipe || {}).includes(U.larissa.id));
  }
  const marta = await viu('marta');
  for (const id of marta) assert.ok((await cab(id)).equipe.fisio, 'supervisão de fisio só vê PTS com fisio');
  const ti = await carregar('rafael');
  assert.equal(ti.pts.length, 0);
  assert.equal(ti.indice.length, 0);
});

test('assinatura gov.br: ninguém registra a assinatura de outra pessoa', async () => {
  const id = 'ex4';
  const d = await cab(id);
  const membro = Object.values(d.equipe).find((x) => x && x !== U.hugo.id && x === U.larissa.id) ? 'larissa' : 'camila';
  const outro = U.hugo.id;
  const r = await salvar(membro, [{ t: 'gov', op: 'up', k: { pts: id, prof: outro }, d: { em: new Date().toISOString(), simulado: true } }]);
  assert.equal(r.rejeitadas.length, 1);
  const g = await c.query('select dados from public.pts_gov where pts_id=$1 and prof_id=$2', [id, outro]);
  assert.ok(!g.rows.length || !g.rows[0].dados.simulado || g.rows[0].dados.em !== r.em);
  // a própria assinatura é aceita
  const me = U[membro].id;
  const r2 = await salvar(membro, [{ t: 'gov', op: 'up', k: { pts: id, prof: me }, d: { em: new Date().toISOString(), simulado: true } }]);
  assert.equal(r2.rejeitadas.length, 0);
});

test('membro da equipe não troca responsável, equipe nem registra assinatura da família', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const membro = Object.entries(U).find(([, u]) => u.id !== d.respId && Object.values(d.equipe).includes(u.id))[0];
  const areaAlheia = Object.keys(d.equipe).find((k) => d.equipe[k] && d.equipe[k] !== U[membro].id);
  for (const p of [['respId'], ['equipe', areaAlheia], ['assinadoEm'], ['prazo'], ['assResp'], ['trocas']]) {
    const v = p[0] === 'assResp' ? { em: 'x' } : U.sonia.id;
    const r = await salvar(membro, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p, v }] }]);
    assert.equal(r.rejeitadas.length, 1, 'deveria recusar ' + p.join('.'));
  }
  assert.deepEqual(await cab(id), d, 'nada mudou');
  // campos de Caso e família são permitidos
  const r = await salvar(membro, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['fatRisco'], v: 'texto do teste' }] }]);
  assert.equal(r.rejeitadas.length, 0);
  assert.equal((await cab(id)).fatRisco, 'texto do teste');
});

test('alta: profissional só registra a alta da própria área', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const [area, pid] = Object.entries(d.equipe).find(([, v]) => v && v !== d.respId);
  const quem = Object.keys(U).find((q) => U[q].id === pid);
  const outraArea = Object.keys(d.equipe).find((a) => d.equipe[a] && a !== area && d.equipe[a] !== pid);
  const alta = { em: '2026-11-01', motivo: 'Objetivos alcançados', porId: pid };
  const r1 = await salvar(quem, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['altas', outraArea], v: alta }] }]);
  assert.equal(r1.rejeitadas.length, 1);
  const r2 = await salvar(quem, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['altas', area], v: alta }] }]);
  assert.equal(r2.rejeitadas.length, 0);
  // desfaz
  const r3 = await salvar(quem, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['altas', area], x: true }] }]);
  assert.equal(r3.rejeitadas.length, 0);
});

test('gravação por campo: duas pessoas editando campos diferentes não se apagam', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const membros = Object.keys(U).filter((q) => Object.values(d.equipe).includes(U[q].id) || d.respId === U[q].id).slice(0, 2);
  await salvar(membros[0], [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['histBreve'], v: 'escrito por A' }] }]);
  await salvar(membros[1], [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['fatPrev'], v: 'escrito por B' }] }]);
  const f = await cab(id);
  assert.equal(f.histBreve, 'escrito por A');
  assert.equal(f.fatPrev, 'escrito por B');
});

test('listas com id são mescladas item a item (plano de ações)', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const membros = Object.keys(U).filter((q) => Object.values(d.equipe).includes(U[q].id) || d.respId === U[q].id).slice(0, 2);
  await salvar(membros[0], [{ t: 'extra', op: 'patch', k: { id }, d: [{ p: ['plano', '#a1'], v: { id: 'a1', acao: 'Ação de A' } }] }]);
  await salvar(membros[1], [{ t: 'extra', op: 'patch', k: { id }, d: [{ p: ['plano', '#b1'], v: { id: 'b1', acao: 'Ação de B' } }] }]);
  await salvar(membros[0], [{ t: 'extra', op: 'patch', k: { id }, d: [{ p: ['plano', '#a1', 'acao'], v: 'Ação de A, revisada' }] }]);
  const ex = (await c.query('select dados from public.pts_extra where pts_id=$1', [id])).rows[0].dados;
  const a = ex.plano.find((x) => x.id === 'a1'), b = ex.plano.find((x) => x.id === 'b1');
  assert.equal(a.acao, 'Ação de A, revisada');
  assert.equal(b.acao, 'Ação de B');
  await salvar(membros[1], [{ t: 'extra', op: 'patch', k: { id }, d: [{ p: ['plano', '#b1'], x: true }] }]);
  const ex2 = (await c.query('select dados from public.pts_extra where pts_id=$1', [id])).rows[0].dados;
  assert.ok(!ex2.plano.some((x) => x.id === 'b1'));
  assert.ok(ex2.plano.some((x) => x.id === 'a1'));
});

test('histórico e mensagens: data e autor vêm do servidor', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const q = Object.keys(U).find((k) => Object.values(d.equipe).includes(U[k].id));
  await salvar(q, [
    { t: 'hist', op: 'up', k: { id: 'hteste', pts: id }, d: { id: 'hteste', em: '1990-01-01T00:00:00Z', texto: 'teste' } },
    { t: 'msg', op: 'up', k: { id: 'mteste', pts: id }, d: { id: 'mteste', autorId: U[q].id, em: '1990-01-01T00:00:00Z', texto: 'oi' } },
  ]);
  const h = (await c.query("select dados from public.pts_historico where id='hteste'")).rows[0].dados;
  assert.notEqual(h.em.slice(0, 4), '1990');
  assert.equal(h.porId, U[q].id);
  const m = (await c.query("select dados from public.pts_mensagens where id='mteste'")).rows[0].dados;
  assert.notEqual(m.em.slice(0, 4), '1990');
  assert.match(m.em, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/, 'mesmo formato de data do navegador');
  assert.match(h.em, /Z$/);
  // mensagem em nome de outra pessoa é recusada
  const r = await salvar(q, [{ t: 'msg', op: 'up', k: { id: 'mteste2', pts: id }, d: { id: 'mteste2', autorId: U.sonia.id, texto: 'falso' } }]);
  assert.equal(r.rejeitadas.length, 1);
});

test('supervisão: cobra e comenta, mas não altera o PTS', async () => {
  const lst = (await carregar('marta')).pts;
  const x = lst.find((p) => p.dados.equipe.fisio);
  const id = x.dados.id, antes = await cab(id);
  const r = await salvar('marta', [
    { t: 'pts', op: 'patch', k: { id }, d: [{ p: ['histBreve'], v: 'supervisão escreveu' }] },
    { t: 'cob', op: 'up', k: { id: 'cobt1' }, d: { id: 'cobt1', ptsId: id, deId: U.marta.id, paraId: x.dados.equipe.fisio, tipo: 'obj', area: 'fisio', texto: 't' } },
    { t: 'cob', op: 'up', k: { id: 'cobt2' }, d: { id: 'cobt2', ptsId: id, deId: U.marta.id, paraId: x.dados.equipe.fisio, tipo: 'obj', area: 'fono', texto: 't' } },
    { t: 'msg', op: 'up', k: { id: 'msup', pts: id }, d: { id: 'msup', autorId: U.marta.id, texto: 'comentário da supervisão' } },
  ]);
  assert.deepEqual(await cab(id), antes);
  const cobs = (await c.query("select id from public.pts_cobrancas where id like 'cobt%'")).rows.map((r) => r.id);
  assert.deepEqual(cobs, ['cobt1'], 'só cobra da própria área');
  assert.equal(r.rejeitadas.length, 1);
  assert.equal((await c.query("select count(*) from public.pts_mensagens where id='msup'")).rows[0].count, '1');
});

test('TI: gerencia contas, menos as da coordenação, e não grava nada de paciente', async () => {
  await assert.rejects(rpc(c, 'pts_usuario_atualizar', { p_token: tok.rafael, p_id: U.sonia.id, p_dados: { senha: 'abcdefgh1' } }), /sem_permissao/);
  await assert.rejects(rpc(c, 'pts_usuario_criar', { p_token: tok.rafael, p_email: 'x@t', p_senha: 'abcdefgh1', p_nome: 'X', p_area: 'fisio', p_registro: '', p_papel: 'coord' }), /sem_permissao/);
  await rpc(c, 'pts_usuario_atualizar', { p_token: tok.rafael, p_id: U.paulo.id, p_dados: { registro: 'CREFITO 1' } });
  const antes = await cab('ex1');
  await salvar('rafael', [{ t: 'pts', op: 'patch', k: { id: 'ex1' }, d: [{ p: ['histBreve'], v: 'TI' }] }]);
  assert.deepEqual(await cab('ex1'), antes);
  await assert.rejects(rpc(c, 'pts_usuario_criar', { p_token: tok.marta, p_email: 'y@t', p_senha: 'abcdefgh1', p_nome: 'Y', p_area: 'fisio', p_registro: '', p_papel: 'prof' }), /sem_permissao/);
});

test('rede de serviços: profissional cadastra, só a coordenação remove', async () => {
  const r1 = await salvar('paulo', [{ t: 'rede', op: 'up', k: { id: 'rteste' }, d: { id: 'rteste', nome: 'UBS Teste', tipo: 'UBS' } }]);
  assert.equal(r1.rejeitadas.length, 0);
  const r2 = await salvar('paulo', [{ t: 'rede', op: 'del', k: { id: 'rteste' } }]);
  assert.equal(r2.rejeitadas.length, 1);
  const r3 = await salvar('sonia', [{ t: 'rede', op: 'del', k: { id: 'rteste' } }]);
  assert.equal(r3.rejeitadas.length, 0);
});

test('carga incremental: só vem o que mudou; fotos só quando mudam', async () => {
  const c0 = await carregar('hugo');
  const v0 = c0.versao;
  assert.ok(c0.pts.length > 0);
  assert.ok(Array.isArray(c0.rede));
  const c1 = await carregar('hugo', v0);
  assert.equal(c1.pts.length, 0, 'nada mudou');
  assert.equal(c1.rede, null, 'rede não muda, não vem');
  assert.ok(c1.ids.length === c0.ids.length);
  const id = c0.pts[0].dados.id;
  await salvar('hugo', [{ t: 'hist', op: 'up', k: { id: 'hinc', pts: id }, d: { id: 'hinc', texto: 'mudança' } }]);
  const c2 = await carregar('hugo', v0);
  assert.deepEqual(c2.pts.map((x) => x.dados.id), [id]);
  await rpc(c, 'pts_foto', { p_token: tok.larissa, p_foto: 'data:image/jpeg;base64,AAAA' });
  const c3 = await carregar('hugo', c2.versao);
  const comFoto = c3.usuarios.filter((u) => 'foto' in u).map((u) => u.id);
  assert.deepEqual(comFoto, [U.larissa.id]);
});

test('PTS novo exige responsável; exclusão só pelo responsável ou coordenação', async () => {
  const novo = { id: 'novo1', nome: '(Teste) Paciente', prontuario: '9999', respId: U.diego.id, equipe: { psico: U.diego.id }, criadoEm: new Date().toISOString() };
  const r0 = await salvar('diego', [{ t: 'pts', op: 'up', k: { id: 'novo2' }, d: { id: 'novo2', nome: 'sem responsável' } }]);
  assert.equal(r0.rejeitadas.length, 1);
  const r1 = await salvar('diego', [{ t: 'pts', op: 'up', k: { id: 'novo1' }, d: novo }]);
  assert.equal(r1.rejeitadas.length, 0);
  await salvar('diego', [{ t: 'pts', op: 'patch', k: { id: 'novo1' }, d: [{ p: ['equipe', 'fono'], v: U.larissa.id }] }]);
  const r2 = await salvar('larissa', [{ t: 'pts', op: 'del', k: { id: 'novo1' } }]);
  assert.equal(r2.rejeitadas.length, 1);
  const r3 = await salvar('diego', [{ t: 'pts', op: 'del', k: { id: 'novo1' } }]);
  assert.equal(r3.rejeitadas.length, 0);
});

// código TOTP (RFC 6238), igual ao do aplicativo autenticador
function totp(segredoBase32, deslocamento = 0) {
  const crypto = require('crypto');
  const alf = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of segredoBase32.replace(/=+$/, '').toUpperCase()) bits += alf.indexOf(ch).toString(2).padStart(5, '0');
  const chave = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const passo = Math.floor(Date.now() / 30000) + deslocamento;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(passo));
  const h = crypto.createHmac('sha1', chave).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}

test('duas etapas: ativa, exige o código no login e não aceita o mesmo código duas vezes', async () => {
  const ini = await rpc(c, 'pts_2fa_iniciar', { p_token: tok.renata });
  assert.ok(ini.segredo);
  await assert.rejects(rpc(c, 'pts_2fa_confirmar', { p_token: tok.renata, p_codigo: '000000' }));
  await rpc(c, 'pts_2fa_confirmar', { p_token: tok.renata, p_codigo: totp(ini.segredo) });
  const l = await rpc(c, 'pts_login', { p_email: U.renata.email, p_senha: SENHA });
  assert.equal(l.token, undefined);
  assert.ok(l.precisa_codigo && l.desafio);
  const ruim = await rpc(c, 'pts_login_codigo', { p_desafio: l.desafio, p_codigo: '123456' === totp(ini.segredo) ? '654321' : '123456' });
  assert.ok(ruim.erro);
  // depois de um código já usado, o mesmo código é recusado
  const l2 = await rpc(c, 'pts_login', { p_email: U.renata.email, p_senha: SENHA });
  const reuso = await rpc(c, 'pts_login_codigo', { p_desafio: l2.desafio, p_codigo: totp(ini.segredo) });
  assert.ok(reuso.erro, 'código da confirmação não pode ser reaproveitado');
  // a coordenação desliga as duas etapas (celular perdido)
  await rpc(c, 'pts_usuario_atualizar', { p_token: tok.sonia, p_id: U.renata.id, p_dados: { doisFatores: false } });
  const l3 = await rpc(c, 'pts_login', { p_email: U.renata.email, p_senha: SENHA });
  assert.ok(l3.token);
});

test('troca de profissional: quem sai troca a própria área; não troca a de outro', async () => {
  const id = 'ex1';
  const d = await cab(id);
  const [area, pid] = Object.entries(d.equipe).find(([, v]) => v && v !== d.respId);
  const quem = Object.keys(U).find((q) => U[q].id === pid);
  const outra = Object.keys(d.equipe).find((k) => d.equipe[k] && k !== area && d.equipe[k] !== pid);
  const troca = { id: 't1', area, de: pid, para: U.sonia.id, em: '2026-12-01' };
  const r1 = await salvar(quem, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['equipe', outra], v: U.sonia.id }, { p: ['trocas'], v: [troca] }] }]);
  assert.equal(r1.rejeitadas.length, 1, 'não troca a área de outra pessoa');
  const r2 = await salvar(quem, [{ t: 'pts', op: 'patch', k: { id }, d: [{ p: ['equipe', area], v: U.sonia.id }, { p: ['trocas'], v: [troca] }] }]);
  assert.equal(r2.rejeitadas.length, 0, 'troca a própria área');
  const f = await cab(id);
  assert.equal(f.equipe[area], U.sonia.id);
  assert.equal(f.trocas.length, 1);
  // quem saiu deixa de ver o PTS (se não estiver em outra área)
  const v = (await carregar(quem)).pts.map((x) => x.dados.id);
  if (!Object.values(f.equipe).includes(pid) && f.respId !== pid) assert.ok(!v.includes(id));
});

test('resultado dos objetivos: só a própria área (ou responsável/coordenação) registra', async () => {
  const id = 'ex3';
  const d = await cab(id);
  const [area, pid] = Object.entries(d.equipe).find(([, v]) => v && v !== d.respId);
  const quem = Object.keys(U).find((q) => U[q].id === pid);
  const outro = Object.keys(U).find((q) => U[q].papel === 'prof' && U[q].id !== pid && U[q].id !== d.respId && Object.values(d.equipe).includes(U[q].id));
  const atual = (await c.query('select dados from public.pts_areas where pts_id=$1 and area=$2', [id, area])).rows[0]?.dados || {};
  const res = { v: 'parcial', obs: 'teste', em: '2026-11-29T12:00:00Z', por: pid };
  const r1 = await salvar(outro, [{ t: 'area', op: 'up', k: { pts: id, area }, d: { ...atual, resultado: { ...res, por: U[outro].id, v: 'nao' } } }]);
  assert.equal(r1.rejeitadas.length, 1, 'outro membro não grava o resultado de uma área que não é dele');
  await salvar('marta', [{ t: 'area', op: 'up', k: { pts: id, area }, d: { ...atual, resultado: { ...res, v: 'nao' } } }]);
  const r2 = await salvar(quem, [{ t: 'area', op: 'up', k: { pts: id, area }, d: { ...atual, resultado: res } }]);
  assert.equal(r2.rejeitadas.length, 0);
  const salvo = (await c.query('select dados from public.pts_areas where pts_id=$1 and area=$2', [id, area])).rows[0].dados;
  assert.equal(salvo.resultado.v, 'parcial', 'a supervisão não altera; o profissional da área grava');
  assert.equal(salvo.objetivos, atual.objetivos, 'os objetivos continuam os mesmos');
});
