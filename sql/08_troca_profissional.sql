-- PTS Compartilhado · 08: troca de profissional numa área (ex.: rodízio de residentes)
-- Quem pode trocar: o responsável pelo PTS, a coordenação ou o próprio profissional que está saindo
-- (só na área dele). Funciona também com o PTS assinado; a ficha assinada guarda os nomes de quem
-- assinou em "equipeAssinada". Pode ser rodado mais de uma vez.

create or replace function public.pts__cab_ok(u public.pts_usuarios, velho jsonb, novo jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; equipe_mudou boolean;
  protegidos text[] := array['id','nome','prontuario','nasc','ensino','escolaQual','hipotese','reab','admissao','setores',
    'respId','respDoc','prazo','objPaciente','assinadoEm','dataExplicacao','criadoEm'];
begin
  if u.papel = 'coord' or velho->>'respId' = u.id::text then return true; end if;
  if u.papel in ('sup','ti') then return false; end if;
  equipe_mudou := (velho->'equipe') is distinct from (novo->'equipe');
  for k in select key from jsonb_each(velho) union select key from jsonb_each(novo) loop
    continue when (velho->k) is not distinct from (novo->k);
    if k = any(protegidos) then return false; end if;
    -- assinatura da família: só pode ser anulada por quem não é responsável
    if k = 'assResp' and jsonb_typeof(coalesce(novo->k, 'null'::jsonb)) <> 'null' then return false; end if;
    -- troca de profissional: só na própria área
    if k = 'equipe' then
      if exists (
        select 1 from (select key from jsonb_each(coalesce(velho->'equipe','{}'::jsonb))
                       union select key from jsonb_each(coalesce(novo->'equipe','{}'::jsonb))) a
        where (velho->'equipe'->a.key) is distinct from (novo->'equipe'->a.key)
          and coalesce(velho->'equipe'->>a.key, '') <> u.id::text) then
        return false;
      end if;
    end if;
    -- registro da troca e nomes da ficha assinada só acompanham uma troca
    if k = 'trocas' and not equipe_mudou then return false; end if;
    if k = 'equipeAssinada' and (not equipe_mudou or jsonb_typeof(coalesce(velho->k, 'null'::jsonb)) <> 'null') then return false; end if;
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
    if k = 'encerradoEm' and (velho->'altas') is not distinct from (novo->'altas') then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function public.pts__cab_ok(public.pts_usuarios, jsonb, jsonb) from public, anon, authenticated;
