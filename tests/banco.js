// Prepara um PostgreSQL de teste igual ao do Supabase: aplica os scripts de sql/ e carrega os dados de exemplo.
// Usa a variável DATABASE_URL (padrão: postgres://postgres@localhost:5432/postgres).
'use strict';
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const RAIZ = path.join(__dirname, '..');
const SCRIPTS = ['01_estrutura.sql', '03_rede_campo_grande.sql', '04_seguranca.sql', '05_foto_perfil.sql', '06_perfis.sql', '07_regras_e_sincronizacao.sql', '08_troca_profissional.sql'];
const SENHA = '12345678';

// ids dos exemplos (p1, p2…) viram UUIDs fixos
const uuid = (pid) => '00000000-0000-0000-0000-' + String(pid.slice(1)).padStart(12, '0');
const trocaIds = (o, ids) =>
  Array.isArray(o) ? o.map((x) => trocaIds(x, ids))
  : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [ids[k] || k, trocaIds(v, ids)]))
  : typeof o === 'string' && ids[o] ? ids[o] : o;
const emailDe = (nome) => nome.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() + '@t';

async function conectar() {
  const c = new Client({ connectionString: process.env.DATABASE_URL || 'postgres://postgres@localhost:5432/postgres' });
  await c.connect();
  await c.query("set client_min_messages = warning");
  return c;
}

async function preparar(c) {
  await c.query(`
    drop schema if exists public cascade; create schema public;
    do $$ begin
      if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    grant usage on schema public to anon, authenticated;
    create schema if not exists extensions;
    create extension if not exists pgcrypto with schema extensions;
    grant usage on schema extensions to anon, authenticated;`);
  for (const f of SCRIPTS) await c.query(fs.readFileSync(path.join(RAIZ, 'sql', f), 'utf8'));
}

async function carregarExemplos(c) {
  const bruto = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-exemplo.json'), 'utf8'));
  const ids = Object.fromEntries(bruto.profs.map((p) => [p.id, uuid(p.id)]));
  const D = trocaIds(bruto, ids);
  const usuarios = {};
  for (const p of D.profs) {
    const email = emailDe(p.nome);
    await c.query(
      `insert into public.pts_usuarios(id,email,senha_hash,nome,area,registro,papel)
       values ($1,$2,extensions.crypt($3,extensions.gen_salt('bf',4)),$4,$5,$6,$7)`,
      [p.id, email, SENHA, p.nome, p.area, p.registro || '', p.papel || 'prof']);
    usuarios[p.nome.split(' ')[0].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()] = { id: p.id, email, nome: p.nome, area: p.area, papel: p.papel || 'prof' };
  }
  for (const [k, v] of Object.entries({ inst1: D.inst1, inst2: D.inst2, metodoAss: D.metodoAss || 'govbr' }))
    await c.query('insert into public.pts_config(chave,valor) values ($1,$2) on conflict (chave) do update set valor=excluded.valor', [k, JSON.stringify(v)]);
  for (const x of D.pedidos || []) await c.query('insert into public.pts_pedidos(id,dados) values ($1,$2)', [x.id, x]);
  for (const p0 of D.pts) {
    const { areas, mensagens, historico, gov, diag, plano, pact, ...cab } = p0;
    await c.query('insert into public.pts_pts(id,dados) values ($1,$2)', [cab.id, cab]);
    await c.query('insert into public.pts_extra(pts_id,dados) values ($1,$2)', [cab.id, { diag: diag || null, plano: plano || [], pact: pact || {}, govBase: (gov && gov.base) || null }]);
    for (const [a, d] of Object.entries(areas || {})) await c.query('insert into public.pts_areas(pts_id,area,dados) values ($1,$2,$3)', [cab.id, a, d]);
    for (const m of mensagens || []) await c.query('insert into public.pts_mensagens(id,pts_id,autor_id,dados,em) values ($1,$2,$3,$4,$5)', [m.id, cab.id, m.autorId, m, m.em]);
    let i = 0;
    for (const h of historico || []) await c.query('insert into public.pts_historico(id,pts_id,dados,em) values ($1,$2,$3,$4)', [h.id || cab.id + '-h' + i++, cab.id, h, h.em]);
    for (const [pr, g] of Object.entries((gov && gov.ass) || {})) await c.query('insert into public.pts_gov(pts_id,prof_id,dados) values ($1,$2,$3)', [cab.id, pr, g]);
  }
  return { usuarios, ids };
}

// Chama uma função pts_* como o site chama (argumentos por nome)
async function rpc(c, fn, args = {}) {
  const nomes = Object.keys(args);
  const sql = `select public.${fn}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`;
  const vals = nomes.map((n) => (args[n] !== null && typeof args[n] === 'object' ? JSON.stringify(args[n]) : args[n]));
  const r = await c.query(sql, vals);
  return r.rows[0].r;
}

module.exports = { conectar, preparar, carregarExemplos, rpc, SENHA, uuid };
