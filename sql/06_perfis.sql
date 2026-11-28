-- PTS Compartilhado · 06: perfis de supervisão de área e TI, e cobranças
-- Supervisão (sup): vê os PTS que têm alguém da sua área na equipe, comenta na Discussão e cobra pendências. Não edita nem assina.
-- TI (ti): cadastra e ajusta contas (menos as da coordenação). Não vê nenhum dado de paciente.

alter table public.pts_usuarios drop constraint if exists pts_usuarios_papel_check;
alter table public.pts_usuarios add constraint pts_usuarios_papel_check check (papel in ('prof','sup','coord','ti'));
alter table public.pts_usuarios drop constraint if exists pts_usuarios_area_check;
alter table public.pts_usuarios add constraint pts_usuarios_area_check check (area in ('fisio','fono','nutri','psico','to','ss','ti'));

create table if not exists public.pts_cobrancas(
  id text primary key,
  pts_id text not null references public.pts_pts(id) on delete cascade,
  de_id uuid not null, para_id uuid not null,
  dados jsonb not null, em timestamptz not null default now());
alter table public.pts_cobrancas enable row level security;
revoke all on public.pts_cobrancas from public, anon, authenticated;

create or replace function public.pts__pode_ver(u public.pts_usuarios, pd jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when u.papel = 'ti' then false else
      coalesce(u.papel = 'coord', false) or pd is null
      or coalesce(pd->>'respId' = u.id::text, false) or coalesce(pd->>'respDoc' = u.id::text, false)
      or exists (select 1 from jsonb_each_text(coalesce(pd->'equipe','{}'::jsonb)) e where e.value = u.id::text)
      or (u.papel = 'sup' and coalesce(pd->'equipe'->>u.area, '') <> '')
  end
$$;
revoke all on function public.pts__pode_ver(public.pts_usuarios, jsonb) from public, anon, authenticated;

create or replace function public.pts_usuario_criar(p_token uuid, p_email text, p_senha text, p_nome text, p_area text, p_registro text, p_papel text default 'prof') returns uuid
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token); nid uuid;
begin
  if u.papel not in ('coord','ti') then raise exception 'sem_permissao'; end if;
  if u.papel = 'ti' and coalesce(p_papel,'') = 'coord' then raise exception 'sem_permissao'; end if;
  if length(coalesce(p_senha,'')) < 8 then raise exception 'senha_curta'; end if;
  insert into public.pts_usuarios(email, senha_hash, nome, area, registro, papel)
  values (lower(trim(p_email)), extensions.crypt(p_senha, extensions.gen_salt('bf')), p_nome, p_area, coalesce(p_registro,''), coalesce(nullif(p_papel,''),'prof'))
  returning id into nid;
  insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id, 'cadastrou profissional', p_email);
  update public.pts_versao set n = n + 1 where id = 1;
  return nid;
end $$;

create or replace function public.pts_carregar(p_token uuid, p_automatico boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios;
begin
  if p_automatico then u := public.pts__usuario_passivo(p_token); else u := public.pts__usuario(p_token); end if;
  return jsonb_build_object(
    'eu', public.pts__publico(u, true),
    'versao', (select n from public.pts_versao where id = 1),
    'usuarios', coalesce((select jsonb_agg(public.pts__publico(x, false) order by x.nome) from public.pts_usuarios x), '[]'::jsonb),
    'config', coalesce((select jsonb_object_agg(chave, valor) from public.pts_config), '{}'::jsonb),
    'rede', coalesce((select jsonb_agg(dados) from public.pts_rede), '[]'::jsonb),
    'pedidos', coalesce((select jsonb_agg(dados) from public.pts_pedidos
        where u.papel = 'coord' or dados->>'solicitanteId' = u.id::text or dados->>'destinoId' = u.id::text), '[]'::jsonb),
    'cobrancas', coalesce((select jsonb_agg(c.dados order by c.em) from public.pts_cobrancas c
        where u.papel = 'coord' or c.de_id = u.id or c.para_id = u.id), '[]'::jsonb),
    'lidos', coalesce((select jsonb_object_agg(pts_id, em) from public.pts_lidos where usuario_id = u.id), '{}'::jsonb),
    -- índice mínimo dos PTS de outras equipes: só prontuário e responsável, para evitar PTS duplicado
    'indice', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'prontuario', p.dados->>'prontuario', 'respId', p.dados->>'respId',
        'ativo', (p.dados->>'assinadoEm') is null and (p.dados->>'encerradoEm') is null))
        from public.pts_pts p where u.papel <> 'ti' and not public.pts__pode_ver(u, p.dados)), '[]'::jsonb),
    'pts', coalesce((select jsonb_agg(jsonb_build_object(
        'dados', p.dados,
        'extra', (select e.dados from public.pts_extra e where e.pts_id = p.id),
        'areas', coalesce((select jsonb_object_agg(a.area, a.dados) from public.pts_areas a where a.pts_id = p.id), '{}'::jsonb),
        'mensagens', coalesce((select jsonb_agg(m.dados order by m.em) from public.pts_mensagens m where m.pts_id = p.id), '[]'::jsonb),
        'historico', coalesce((select jsonb_agg(h.dados order by h.em) from public.pts_historico h where h.pts_id = p.id), '[]'::jsonb),
        'gov', coalesce((select jsonb_object_agg(g.prof_id, g.dados) from public.pts_gov g where g.pts_id = p.id), '{}'::jsonb)
      )) from public.pts_pts p where public.pts__pode_ver(u, p.dados)), '[]'::jsonb)
  );
end $$;

create or replace function public.pts_salvar(p_token uuid, p_ops jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token);
  o jsonb; t text; op text; k jsonb; d jsonb; pd jsonb; coord boolean; rej jsonb := '[]'::jsonb; nv bigint; pid text;
begin
  coord := u.papel = 'coord';
  for o in select * from jsonb_array_elements(coalesce(p_ops,'[]'::jsonb)) loop
    t := o->>'t'; op := o->>'op'; k := o->'k'; d := o->'d';
    -- supervisão: só lê, comenta, registra no histórico e cobra; TI: não mexe em dados de pacientes
    if (u.papel = 'sup' and t not in ('msg','hist','lido','cob','eu')) or (u.papel = 'ti' and t <> 'eu') then continue; end if;
    pid := case when t = 'pts' or t = 'extra' then k->>'id' when t in ('area','msg','hist','gov','lido') then k->>'pts' else null end;
    if pid is not null and not public.pts__pode_ver_id(u, pid) then rej := rej || jsonb_build_array(o); continue; end if;
    if t = 'pts' then
      if op = 'up' then
        insert into public.pts_pts(id, dados, atualizado_por) values (k->>'id', d, u.id)
        on conflict (id) do update set dados = excluded.dados, atualizado_em = now(), atualizado_por = u.id;
      else
        select dados into pd from public.pts_pts where id = k->>'id';
        if coord or pd->>'respId' = u.id::text then delete from public.pts_pts where id = k->>'id';
          insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id, 'excluiu PTS', k->>'id');
        else rej := rej || jsonb_build_array(o); end if;
      end if;
    elsif t = 'extra' then
      insert into public.pts_extra(pts_id, dados, atualizado_por) values (k->>'id', d, u.id)
      on conflict (pts_id) do update set dados = excluded.dados, atualizado_em = now(), atualizado_por = u.id;
    elsif t = 'area' then
      select dados into pd from public.pts_pts where id = k->>'pts';
      if coord or pd->>'respId' = u.id::text or pd->'equipe'->>(k->>'area') = u.id::text
         or not exists (select 1 from public.pts_areas where pts_id = k->>'pts' and area = k->>'area') then
        insert into public.pts_areas(pts_id, area, dados, atualizado_por) values (k->>'pts', k->>'area', d, u.id)
        on conflict (pts_id, area) do update set dados = excluded.dados, atualizado_em = now(), atualizado_por = u.id;
      else rej := rej || jsonb_build_array(o); end if;
    elsif t = 'msg' then
      if d->>'autorId' = u.id::text then
        insert into public.pts_mensagens(id, pts_id, autor_id, dados) values (k->>'id', k->>'pts', u.id, d) on conflict (id) do nothing;
      else rej := rej || jsonb_build_array(o); end if;
    elsif t = 'hist' then
      insert into public.pts_historico(id, pts_id, dados, autor_id) values (k->>'id', k->>'pts', d, u.id) on conflict (id) do nothing;
    elsif t = 'gov' then
      if op = 'up' then
        insert into public.pts_gov(pts_id, prof_id, dados) values (k->>'pts', k->>'prof', d)
        on conflict (pts_id, prof_id) do update set dados = excluded.dados;
      else delete from public.pts_gov where pts_id = k->>'pts' and prof_id = k->>'prof'; end if;
    elsif t = 'ped' then
      select dados into pd from public.pts_pedidos where id = k->>'id';
      if coord or pd is null or pd->>'solicitanteId' = u.id::text or pd->>'destinoId' = u.id::text then
        if op = 'up' then
          insert into public.pts_pedidos(id, dados, atualizado_por) values (k->>'id', d, u.id)
          on conflict (id) do update set dados = excluded.dados, atualizado_em = now(), atualizado_por = u.id;
        else delete from public.pts_pedidos where id = k->>'id'; end if;
      else rej := rej || jsonb_build_array(o); end if;
    elsif t = 'rede' then
      if op = 'up' then
        insert into public.pts_rede(id, dados) values (k->>'id', d) on conflict (id) do update set dados = excluded.dados, atualizado_em = now();
      else delete from public.pts_rede where id = k->>'id'; end if;
    elsif t = 'cfg' then
      if coord then insert into public.pts_config(chave, valor) values (k->>'id', d) on conflict (chave) do update set valor = excluded.valor;
      else rej := rej || jsonb_build_array(o); end if;
    elsif t = 'cob' then
      select dados into pd from public.pts_pts where id = d->>'ptsId';
      if op = 'up' and exists (select 1 from public.pts_cobrancas where id = k->>'id') then
        update public.pts_cobrancas set dados = d where id = k->>'id' and (de_id = u.id or para_id = u.id);
      elsif op = 'up' and d->>'deId' = u.id::text and pd is not null and public.pts__pode_ver(u, pd)
            and (coord or pd->>'respId' = u.id::text or (u.papel = 'sup' and d->>'area' = u.area)) then
        insert into public.pts_cobrancas(id, pts_id, de_id, para_id, dados) values (k->>'id', d->>'ptsId', u.id, (d->>'paraId')::uuid, d);
      elsif op = 'del' then
        delete from public.pts_cobrancas where id = k->>'id' and (de_id = u.id or coord);
      else rej := rej || jsonb_build_array(o); end if;
    elsif t = 'lido' then
      insert into public.pts_lidos(usuario_id, pts_id, em) values (u.id, k->>'pts', d#>>'{}') on conflict (usuario_id, pts_id) do update set em = excluded.em;
    elsif t = 'eu' then
      update public.pts_usuarios set pin_hash = d->>'pinHash', assinatura_img = d->>'assinaturaImg' where id = u.id;
    else rej := rej || jsonb_build_array(o); end if;
  end loop;
  update public.pts_versao set n = n + 1 where id = 1 returning n into nv;
  return jsonb_build_object('versao', nv, 'rejeitadas', rej);
end $$;

create or replace function public.pts_usuario_atualizar(p_token uuid, p_id uuid, p_dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token);
begin
  if u.papel not in ('coord','ti') then raise exception 'sem_permissao'; end if;
  -- a TI cuida dos acessos, mas não cria nem altera contas da coordenação
  if u.papel = 'ti' and (coalesce(p_dados->>'papel','') = 'coord' or exists (select 1 from public.pts_usuarios where id = p_id and papel = 'coord')) then raise exception 'sem_permissao'; end if;
  if p_id = u.id and (coalesce(p_dados->>'papel', u.papel) <> u.papel or (p_dados->>'ativo') = 'false') then raise exception 'proprio_coord'; end if;
  if coalesce(p_dados->>'senha','') <> '' and length(p_dados->>'senha') < 8 then raise exception 'senha_curta'; end if;
  if p_dados ? 'nome' and trim(coalesce(p_dados->>'nome','')) = '' then raise exception 'nome_vazio'; end if;
  if p_dados ? 'email' and position('@' in coalesce(p_dados->>'email','')) = 0 then raise exception 'email_invalido'; end if;
  update public.pts_usuarios set
    nome = coalesce(nullif(trim(p_dados->>'nome'),''), nome),
    email = coalesce(nullif(lower(trim(p_dados->>'email')),''), email),
    area = coalesce(p_dados->>'area', area), registro = coalesce(trim(p_dados->>'registro'), registro),
    papel = coalesce(p_dados->>'papel', papel), ativo = coalesce((p_dados->>'ativo')::boolean, ativo),
    senha_hash = case when coalesce(p_dados->>'senha','') <> '' then extensions.crypt(p_dados->>'senha', extensions.gen_salt('bf')) else senha_hash end,
    totp_ativo = case when (p_dados->>'doisFatores') = 'false' then false else totp_ativo end,
    totp_segredo = case when (p_dados->>'doisFatores') = 'false' then null else totp_segredo end
  where id = p_id;
  if (p_dados->>'ativo') = 'false' or coalesce(p_dados->>'senha','') <> '' then delete from public.pts_sessoes where usuario_id = p_id and usuario_id <> u.id; end if;
  insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id,
    case when (p_dados->>'doisFatores') = 'false' then 'desativou duas etapas de profissional' else 'alterou profissional' end, p_id::text);
  update public.pts_versao set n = n + 1 where id = 1;
end $$;

grant execute on function public.pts_usuario_criar(uuid,text,text,text,text,text,text), public.pts_carregar(uuid,boolean), public.pts_salvar(uuid,jsonb), public.pts_usuario_atualizar(uuid,uuid,jsonb) to anon;
