create table if not exists public.kjarni_teikna (
  id uuid primary key default gen_random_uuid(),
  safn text not null,
  tegund text not null check (tegund in ('sida', 'mynd')),
  nafn text not null default '',
  smamynd text not null default '',
  png text not null,
  psd text,
  updated_at timestamptz not null default now()
);
create index if not exists kjarni_teikna_safn on public.kjarni_teikna (safn, updated_at desc);
alter table public.kjarni_teikna enable row level security;
revoke all on table public.kjarni_teikna from anon, authenticated;

create or replace function public.kjarni_teikna_safn(p_lykill text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_lykill is null or length(p_lykill) < 32 then raise exception 'ogildur lykill'; end if;
  return encode(sha256(convert_to(p_lykill, 'UTF8')), 'hex');
end $$;

create or replace function public.kjarni_teikna_listi(p_lykill text)
returns table (id uuid, tegund text, nafn text, smamynd text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.id, t.tegund, t.nafn, t.smamynd, t.updated_at from public.kjarni_teikna t
  where t.safn = public.kjarni_teikna_safn(p_lykill) order by t.updated_at desc limit 200
$$;

create or replace function public.kjarni_teikna_saekja(p_lykill text, p_id uuid)
returns table (tegund text, nafn text, png text, psd text)
language sql stable security definer set search_path = '' as $$
  select t.tegund, t.nafn, t.png, t.psd from public.kjarni_teikna t
  where t.id = p_id and t.safn = public.kjarni_teikna_safn(p_lykill)
$$;

create or replace function public.kjarni_teikna_vista(
  p_lykill text, p_id uuid, p_tegund text, p_nafn text, p_smamynd text, p_png text, p_psd text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_safn text := public.kjarni_teikna_safn(p_lykill);
  v_id uuid;
begin
  if length(coalesce(p_png, '')) + length(coalesce(p_psd, '')) + length(coalesce(p_smamynd, '')) > 9000000 then
    raise exception 'myndin er of stor';
  end if;
  if (select coalesce(sum(pg_column_size(t.png) + coalesce(pg_column_size(t.psd), 0)), 0) from public.kjarni_teikna t) > 300000000 then
    raise exception 'myndasafnid er fullt';
  end if;
  if p_id is not null then
    update public.kjarni_teikna t
       set nafn = left(coalesce(p_nafn, ''), 80), smamynd = p_smamynd, png = p_png, psd = p_psd, updated_at = now()
     where t.id = p_id and t.safn = v_safn returning t.id into v_id;
    if v_id is not null then return v_id; end if;
  end if;
  if (select count(*) from public.kjarni_teikna t where t.safn = v_safn) >= 150 then
    raise exception 'myndasafnid er fullt';
  end if;
  insert into public.kjarni_teikna (safn, tegund, nafn, smamynd, png, psd)
  values (v_safn, p_tegund, left(coalesce(p_nafn, ''), 80), p_smamynd, p_png, p_psd) returning id into v_id;
  return v_id;
end $$;

create or replace function public.kjarni_teikna_eyda(p_lykill text, p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.kjarni_teikna t where t.id = p_id and t.safn = public.kjarni_teikna_safn(p_lykill)
$$;

grant execute on function public.kjarni_teikna_listi(text) to anon, authenticated;
grant execute on function public.kjarni_teikna_saekja(text, uuid) to anon, authenticated;
grant execute on function public.kjarni_teikna_vista(text, uuid, text, text, text, text, text) to anon, authenticated;
grant execute on function public.kjarni_teikna_eyda(text, uuid) to anon, authenticated;
