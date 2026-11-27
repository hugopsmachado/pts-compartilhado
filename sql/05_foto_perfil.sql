-- PTS Compartilhado · foto de perfil (rodar depois de 04)
alter table public.pts_usuarios add column if not exists foto text;

create or replace function public.pts__publico(u public.pts_usuarios, eu boolean) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('id',u.id,'email',u.email,'nome',u.nome,'area',u.area,'registro',u.registro,'papel',u.papel,'ativo',u.ativo,'doisFatores',u.totp_ativo,'foto',u.foto)
    || case when eu then jsonb_build_object('pinHash',u.pin_hash,'assinaturaImg',u.assinatura_img) else '{}'::jsonb end
$$;
revoke all on function public.pts__publico(public.pts_usuarios, boolean) from public, anon, authenticated;

-- a foto chega já reduzida (192 x 192 px, JPEG) e é limitada a ~150 KB
create or replace function public.pts_foto(p_token uuid, p_foto text) returns void
language plpgsql security definer set search_path = '' as $$
declare u public.pts_usuarios := public.pts__usuario(p_token);
begin
  if p_foto is not null and (length(p_foto) > 150000 or p_foto !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$') then raise exception 'foto_invalida'; end if;
  update public.pts_usuarios set foto = p_foto where id = u.id;
  update public.pts_versao set n = n + 1 where id = 1;
end $$;
revoke all on function public.pts_foto(uuid, text) from public, authenticated;
grant execute on function public.pts_foto(uuid, text) to anon;
