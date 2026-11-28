-- PTS Compartilhado · 07: regras de negócio no servidor, gravação por campo e carga incremental
--
-- 1. O servidor passa a conferir O QUE cada pessoa pode mudar (antes conferia só quem pode ver):
--    - assinatura gov.br: cada profissional só registra a própria;
--    - dados de abertura, equipe, responsável, prazo e assinatura da família: só o responsável e a coordenação;
--    - alta: só da própria área (ou responsável/coordenação);
--    - histórico e mensagens: data e autor definidos pelo servidor;
--    - rede de serviços: qualquer profissional cadastra ou corrige, só a coordenação remove.
-- 2. Gravação por campo ("patch"): duas pessoas editando campos diferentes do mesmo PTS não apagam
--    o trabalho uma da outra. Listas com id (plano, familiares, vínculos) são mescladas item a item.
-- 3. Carga incremental: o navegador recebe só os PTS que mudaram desde a última carga, e as fotos
--    dos profissionais só quando mudam.
-- Pode ser rodado mais de uma vez.

-- ---------- colunas de versão ----------
alter table public.pts_pts add column if not exists ver bigint not null default 0;
alter table public.pts_usuarios add column if not exists ver bigint not null default 0;
alter table public.pts_versao add column if not exists rede_n bigint not null default 0;
create index if not exists pts_pts_ver on public.pts_pts(ver);

-- ---------- data e hora no formato do navegador (UTC, terminando em Z) ----------
-- O site compara datas como texto; por isso todas precisam estar no mesmo formato.
create or replace function public.pts__agora() returns text
language sql volatile set search_path = '' as $$
  select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
revoke all on function public.pts__agora() from public, anon, authenticated;

-- ---------- aplica uma alteração num caminho do JSON ----------
-- caminho: lista de chaves; "#<id>" escolhe o item de uma lista pelo campo id.
create or replace function public.pts__patch(doc jsonb, caminho text[], val jsonb, apagar boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare h text; resto text[]; i int; n int; achou int := -1; el jsonb;
begin
  if caminho is null or cardinality(caminho) = 0 then
    return case when apagar then null else val end;
  end if;
  h := caminho[1]; resto := caminho[2:];
  if left(h, 1) = '#' then
    if doc is null or jsonb_typeof(doc) <> 'array' then doc := '[]'::jsonb; end if;
    n := jsonb_array_length(doc);
    for i in 0 .. n - 1 loop
      if doc->i->>'id' = substr(h, 2) then achou := i; exit; end if;
    end loop;
    if achou < 0 then
      if apagar then return doc; end if;
      return doc || jsonb_build_array(public.pts__patch(null, resto, val, false));
    end if;
    if apagar and cardinality(resto) = 0 then return doc - achou; end if;
    el := public.pts__patch(doc->achou, resto, val, apagar);
    return jsonb_set(doc, array[achou::text], coalesce(el, 'null'::jsonb));
  end if;
  if doc is null or jsonb_typeof(doc) <> 'object' then doc := '{}'::jsonb; end if;
  if apagar and cardinality(resto) = 0 then return doc - h; end if;
  return doc || jsonb_build_object(h, public.pts__patch(doc->h, resto, val, apagar));
end $$;
revoke all on function public.pts__patch(jsonb, text[], jsonb, boolean) from public, anon, authenticated;

-- aplica uma lista de alterações [{p:[...], v:..., x:true(apagar)}]
create or replace function public.pts__aplicar(doc jsonb, ops jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare o jsonb;
begin
  for o in select * from jsonb_array_elements(coalesce(ops, '[]'::jsonb)) loop
    doc := public.pts__patch(doc, array(select jsonb_array_elements_text(o->'p')), o->'v', coalesce((o->>'x')::boolean, false));
  end loop;
  return doc;
end $$;
revoke all on function public.pts__aplicar(jsonb, jsonb) from public, anon, authenticated;

-- ---------- quem pode mudar o quê no cabeçalho do PTS ----------
create or replace function public.pts__cab_ok(u public.pts_usuarios, velho jsonb, novo jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text;
  protegidos text[] := array['id','nome','prontuario','nasc','ensino','escolaQual','hipotese','reab','admissao','setores',
    'respId','respDoc','equipe','prazo','objPaciente','assinadoEm','dataExplicacao','criadoEm'];
begin
  if u.papel = 'coord' or velho->>'respId' = u.id::text then return true; end if;
  if u.papel in ('sup','ti') then return false; end if;
  for k in select key from jsonb_each(velho) union select key from jsonb_each(novo) loop
    continue when (velho->k) is not distinct from (novo->k);
    if k = any(protegidos) then return false; end if;
    -- a assinatura da família só pode ser anulada (ex.: área reaberta), nunca registrada por quem não é responsável
    if k = 'assResp' and jsonb_typeof(coalesce(novo->k, 'null'::jsonb)) <> 'null' then return false; end if;
    -- alta: só da própria área
    if k = 'altas' then
      if exists (
        select 1 from (select key from jsonb_each(coalesce(velho->'altas','{}'::jsonb))
                       union select key from jsonb_each(coalesce(novo->'altas','{}'::jsonb))) a
        where (velho->'altas'->a.key) is distinct from (novo->'altas'->a.key)
          and coalesce(velho->'equipe'->>a.key, '') <> u.id::text) then
        return false;
      end if;
    end if;
    -- encerramento só acompanha uma alta
    if k = 'encerradoEm' and (velho->'altas') is not distinct from (novo->'altas') then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function public.pts__cab_ok(public.pts_usuarios, jsonb, jsonb) from public, anon, authenticated;

-- ---------- leitura (com carga incremental) ----------
drop function if exists public.pts_carregar(uuid, boolean);
create or replace function public.pts_carregar(p_token uuid, p_automatico boolean default false, p_desde bigint default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios; v public.pts_versao;
begin
  if p_automatico then u := public.pts__usuario_passivo(p_token); else u := public.pts__usuario(p_token); end if;
  select * into v from public.pts_versao where id = 1;
  return jsonb_build_object(
    'eu', public.pts__publico(u, true),
    'versao', v.n,
    'desde', coalesce(p_desde, 0),
    -- lista de profissionais sempre completa; a foto só vai quando mudou
    'usuarios', coalesce((select jsonb_agg(case when coalesce(p_desde,0) = 0 or x.ver > p_desde then public.pts__publico(x, false)
                                              else public.pts__publico(x, false) - 'foto' end order by x.nome)
                          from public.pts_usuarios x), '[]'::jsonb),
    'config', coalesce((select jsonb_object_agg(chave, valor) from public.pts_config), '{}'::jsonb),
    'rede', case when coalesce(p_desde,0) = 0 or v.rede_n > p_desde
                 then coalesce((select jsonb_agg(dados) from public.pts_rede), '[]'::jsonb) end,
    'pedidos', coalesce((select jsonb_agg(dados) from public.pts_pedidos
        where u.papel = 'coord' or dados->>'solicitanteId' = u.id::text or dados->>'destinoId' = u.id::text), '[]'::jsonb),
    'cobrancas', coalesce((select jsonb_agg(c.dados order by c.em) from public.pts_cobrancas c
        where u.papel = 'coord' or c.de_id = u.id or c.para_id = u.id), '[]'::jsonb),
    'lidos', coalesce((select jsonb_object_agg(pts_id, em) from public.pts_lidos where usuario_id = u.id), '{}'::jsonb),
    -- índice mínimo dos PTS de outras equipes (só prontuário e responsável), para evitar PTS duplicado
    'indice', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'prontuario', p.dados->>'prontuario', 'respId', p.dados->>'respId',
        'ativo', (p.dados->>'assinadoEm') is null and (p.dados->>'encerradoEm') is null))
        from public.pts_pts p where u.papel <> 'ti' and not public.pts__pode_ver(u, p.dados)), '[]'::jsonb),
    -- todos os PTS que a pessoa pode ver (para o navegador descartar os que saíram)
    'ids', coalesce((select jsonb_agg(p.id) from public.pts_pts p where public.pts__pode_ver(u, p.dados)), '[]'::jsonb),
    'pts', coalesce((select jsonb_agg(jsonb_build_object(
        'dados', p.dados,
        'extra', (select e.dados from public.pts_extra e where e.pts_id = p.id),
        'areas', coalesce((select jsonb_object_agg(a.area, a.dados) from public.pts_areas a where a.pts_id = p.id), '{}'::jsonb),
        'mensagens', coalesce((select jsonb_agg(m.dados order by m.em) from public.pts_mensagens m where m.pts_id = p.id), '[]'::jsonb),
        'historico', coalesce((select jsonb_agg(h.dados order by h.em) from public.pts_historico h where h.pts_id = p.id), '[]'::jsonb),
        'gov', coalesce((select jsonb_object_agg(g.prof_id, g.dados) from public.pts_gov g where g.pts_id = p.id), '{}'::jsonb)
      )) from public.pts_pts p where public.pts__pode_ver(u, p.dados) and (coalesce(p_desde,0) = 0 or p.ver > p_desde)), '[]'::jsonb)
  );
end $$;

-- ---------- gravação ----------
create or replace function public.pts_salvar(p_token uuid, p_ops jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token);
  o jsonb; t text; op text; k jsonb; d jsonb; pd jsonb; nd jsonb; coord boolean; membro boolean;
  rej jsonb := '[]'::jsonb; nv bigint; pid text; tocados text[] := '{}'; rede_mudou boolean := false;
begin
  coord := u.papel = 'coord';
  for o in select * from jsonb_array_elements(coalesce(p_ops,'[]'::jsonb)) loop
    t := o->>'t'; op := o->>'op'; k := o->'k'; d := o->'d';
    -- supervisão: só lê, comenta, registra no histórico e cobra; TI: não mexe em dados de pacientes
    if (u.papel = 'sup' and t not in ('msg','hist','lido','cob','eu')) or (u.papel = 'ti' and t <> 'eu') then continue; end if;
    pid := case when t in ('pts','extra') then k->>'id' when t in ('area','msg','hist','gov','lido') then k->>'pts' else null end;
    if pid is not null and not public.pts__pode_ver_id(u, pid) then rej := rej || jsonb_build_array(o); continue; end if;
    if pid is not null and t <> 'lido' then tocados := tocados || pid; end if;

    if t = 'pts' then
      select dados into pd from public.pts_pts where id = k->>'id';
      if op = 'del' then
        if pd is not null and (coord or pd->>'respId' = u.id::text) then
          delete from public.pts_pts where id = k->>'id';
          insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id, 'excluiu PTS', k->>'id');
        else rej := rej || jsonb_build_array(o); end if;
      elsif pd is null then
        -- PTS novo: quem abre precisa ser profissional ou coordenação e indicar um responsável
        nd := case when op = 'patch' then public.pts__aplicar('{}'::jsonb, d) else d end;
        if coalesce(nd->>'respId','') <> '' and coalesce(nd->>'id','') = k->>'id' then
          insert into public.pts_pts(id, dados, atualizado_por) values (k->>'id', nd, u.id);
        else rej := rej || jsonb_build_array(o); end if;
      else
        nd := case when op = 'patch' then public.pts__aplicar(pd, d) else d end;
        if public.pts__cab_ok(u, pd, nd) then
          update public.pts_pts set dados = nd, atualizado_em = now(), atualizado_por = u.id where id = k->>'id';
        else rej := rej || jsonb_build_array(o); end if;
      end if;

    elsif t = 'extra' then
      select dados into pd from public.pts_extra where pts_id = k->>'id';
      nd := case when op = 'patch' then public.pts__aplicar(coalesce(pd,'{}'::jsonb), d) else d end;
      insert into public.pts_extra(pts_id, dados, atualizado_por) values (k->>'id', nd, u.id)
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
        insert into public.pts_mensagens(id, pts_id, autor_id, dados)
        values (k->>'id', k->>'pts', u.id, d || jsonb_build_object('em', public.pts__agora())) on conflict (id) do nothing;
      else rej := rej || jsonb_build_array(o); end if;

    elsif t = 'hist' then
      insert into public.pts_historico(id, pts_id, dados, autor_id)
      values (k->>'id', k->>'pts', d || jsonb_build_object('em', public.pts__agora(), 'porId', u.id), u.id) on conflict (id) do nothing;

    elsif t = 'gov' then
      select dados into pd from public.pts_pts where id = k->>'pts';
      membro := coord or pd->>'respId' = u.id::text or exists (select 1 from jsonb_each_text(coalesce(pd->'equipe','{}'::jsonb)) e where e.value = u.id::text);
      if op = 'up' and k->>'prof' = u.id::text then
        -- cada profissional registra só a própria assinatura
        insert into public.pts_gov(pts_id, prof_id, dados) values (k->>'pts', k->>'prof', d)
        on conflict (pts_id, prof_id) do update set dados = excluded.dados;
      elsif op = 'del' and membro then
        -- reiniciar as assinaturas (ficha mudou) é permitido à equipe, e fica registrado
        delete from public.pts_gov where pts_id = k->>'pts' and prof_id = k->>'prof';
        if k->>'prof' <> u.id::text then
          insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id, 'reiniciou assinatura gov.br', (k->>'pts') || ' / ' || (k->>'prof'));
        end if;
      else rej := rej || jsonb_build_array(o); end if;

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
        rede_mudou := true;
      elsif coord then
        delete from public.pts_rede where id = k->>'id'; rede_mudou := true;
      else rej := rej || jsonb_build_array(o); end if;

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

  update public.pts_versao set n = n + 1, rede_n = case when rede_mudou then n + 1 else rede_n end where id = 1 returning n into nv;
  if cardinality(tocados) > 0 then update public.pts_pts set ver = nv where id = any(tocados); end if;
  if jsonb_array_length(rej) > 0 then
    insert into public.pts_auditoria(usuario_id, acao, detalhe) values (u.id, 'alterações recusadas pelo servidor', left(rej::text, 2000));
  end if;
  return jsonb_build_object('versao', nv, 'rejeitadas', rej);
end $$;

-- ---------- foto: marca a versão para a carga incremental ----------
create or replace function public.pts_foto(p_token uuid, p_foto text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token); nv bigint;
begin
  if p_foto is not null and (length(p_foto) > 150000 or p_foto !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then raise exception 'foto_invalida'; end if;
  update public.pts_versao set n = n + 1 where id = 1 returning n into nv;
  update public.pts_usuarios set foto = p_foto, ver = nv where id = u.id;
end $$;

-- ---------- permissões das funções públicas ----------
do $$ declare f text; begin
  foreach f in array array['pts_carregar(uuid,boolean,bigint)','pts_salvar(uuid,jsonb)','pts_foto(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, authenticated', f);
    execute format('grant execute on function public.%s to anon', f);
  end loop;
end $$;
