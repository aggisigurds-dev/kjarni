-- Apex Constructions (/kjarni/apex-constructions) — kostnaðaráætlanir og efnislistar smíðaframkvæmda: verkliðir,
-- uppskriftir, birgjar, verð og skjöl hvers verks.
--
-- Engin innskráning, sama lag og Bíó og Tónklippa: langur lykill (≥ 32 stafir) býr í tækinu og er sendur í hausnum
-- x-apexc-key. Hver röð er merkt sha256(lykill) og reglurnar hleypa aðeins að röðum þeirrar skúffu. Lykillinn sjálfur
-- er hvergi geymdur í gagnagrunninum. Fylgi enginn lykill ræður rofinn apexc_opnun. Skipt er um lykil í einni færslu:
-- `set constraints all deferred`, uppfæra `skuffa` í öllum sjö töflunum og í rofanum, og færa svo skjölin í möppu nýja
-- lykilsins.
--
-- Eyðing er merkið `eytt`: enginn DELETE-réttur er gefinn. Allar upphæðir eru án VSK.

-- Rofinn: standi skúffa hér opnast síðan beint í hana án hlekks. Tóm tafla: aðeins lykillinn opnar. Læst er með því að
-- taka röðina út, engu öðru er breytt. Aðeins fallið hér fyrir neðan les töfluna.
create table if not exists public.apexc_opnun (
  ein    boolean     primary key default true check (ein),
  skuffa text        not null check (skuffa ~ '^[0-9a-f]{64}$'),
  fra    timestamptz not null default now()
);
alter table public.apexc_opnun enable row level security;
revoke all on public.apexc_opnun from anon, authenticated;

create or replace function public.apexc_skuffa()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when length(k) >= 32 then encode(sha256(convert_to(k, 'UTF8')), 'hex') else (select o.skuffa from public.apexc_opnun o) end
  from (
    select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-apexc-key', '') as k
  ) s
$$;

create table if not exists public.apexc_verk (
  skuffa      text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id          text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  heiti       text        not null check (length(heiti) between 1 and 200),
  stadur      text        not null default '',
  lysing      text,
  bord_id     text,
  tenglar     jsonb       not null default '[]',
  taxti       numeric     check (taxti >= 0),
  oviss_nidur numeric     not null default 10 check (oviss_nidur between 0 and 100),
  oviss_upp   numeric     not null default 20 check (oviss_upp between 0 and 500),
  hus         jsonb       not null default '[]',
  hindranir   jsonb       not null default '[]',
  ekki_i_tolu jsonb       not null default '[]',
  val_birgja  jsonb       not null default '{}',
  -- Húsið í þrívídd (mál, veggir, herbergi) og sér það sem notandinn raðar inn, óskar og velur
  hus3d       jsonb       check (jsonb_typeof(hus3d) = 'object' and octet_length(hus3d::text) < 300000),
  hus3d_stada jsonb       not null default '{}' check (jsonb_typeof(hus3d_stada) = 'object' and octet_length(hus3d_stada::text) < 300000),
  eytt        boolean     not null default false,
  stofnad     timestamptz not null default now(),
  uppfaert    timestamptz not null default now(),
  primary key (skuffa, id),
  check (octet_length(hus::text) + octet_length(hindranir::text) + octet_length(tenglar::text) + octet_length(ekki_i_tolu::text) + octet_length(val_birgja::text) < 500000)
);

create table if not exists public.apexc_efni (
  skuffa   text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id       text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  heiti    text        not null check (length(heiti) between 1 and 200),
  eining   text        not null check (eining in ('m2', 'm', 'stk', 'kg', 'l', 'heild')),
  flokkur  text        not null default 'Annað',
  ath      text,
  -- Myndin sem notandinn valdi: https-slóð eða slóð í geymslunni apexc, án skúffunnar fremst: <verk>/<skrá>
  mynd     text        check (length(mynd) <= 1000 and (mynd ~ '^https://[^\s"<>]+$' or mynd ~ '^[A-Za-z0-9_-]{1,64}/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$')),
  eytt     boolean     not null default false,
  uppfaert timestamptz not null default now(),
  primary key (skuffa, id)
);

create table if not exists public.apexc_uppskriftir (
  skuffa       text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id           text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  heiti        text        not null check (length(heiti) between 1 and 200),
  eining       text        not null check (eining in ('m2', 'm', 'stk', 'kg', 'l', 'heild')),
  linur        jsonb       not null default '[]' check (jsonb_typeof(linur) = 'array' and octet_length(linur::text) < 50000),
  klst         numeric     check (klst >= 0),
  klst_tillaga numeric     check (klst_tillaga >= 0),
  klst_heimild text,
  heimild      text,
  stadfest     boolean     not null default false,
  ath          text,
  eytt         boolean     not null default false,
  uppfaert     timestamptz not null default now(),
  primary key (skuffa, id)
);

create table if not exists public.apexc_lidir (
  skuffa        text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id            text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  verk_id       text        not null,
  hluti         text        not null default 'Annað',
  heiti         text        not null check (length(heiti) between 1 and 200),
  eining        text        not null check (eining in ('m2', 'm', 'stk', 'kg', 'l', 'heild')),
  radnr         integer     not null default 0,
  lykill        text,
  magn_teikning numeric     check (magn_teikning >= 0),
  magn_hand     numeric     check (magn_hand >= 0),
  uppskrift_id  text,
  -- Vara sett beint á efnislistann. Gildir aðeins í lið án uppskriftar
  efni_id       text,
  valkostir     jsonb       not null default '[]',
  fost_upphaed  numeric     check (fost_upphaed >= 0),
  fost_heimild  text,
  stada         text        not null default 'virkur' check (stada in ('virkur', 'bidur', 'slokktur')),
  ath           text,
  eytt          boolean     not null default false,
  uppfaert      timestamptz not null default now(),
  primary key (skuffa, id),
  foreign key (skuffa, verk_id) references public.apexc_verk (skuffa, id) deferrable initially immediate,
  foreign key (skuffa, uppskrift_id) references public.apexc_uppskriftir (skuffa, id) deferrable initially immediate,
  foreign key (skuffa, efni_id) references public.apexc_efni (skuffa, id) deferrable initially immediate
);
create index if not exists apexc_lidir_verk on public.apexc_lidir (skuffa, verk_id);
create index if not exists apexc_lidir_uppskrift on public.apexc_lidir (skuffa, uppskrift_id);
create index if not exists apexc_lidir_efni on public.apexc_lidir (skuffa, efni_id);

create table if not exists public.apexc_birgjar (
  skuffa     text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id         text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  heiti      text        not null check (length(heiti) between 1 and 200),
  vefur      text,
  tengilidur text,
  simi       text,
  netfang    text,
  afslattur  numeric     not null default 0 check (afslattur between 0 and 100),
  ath        text,
  eytt       boolean     not null default false,
  uppfaert   timestamptz not null default now(),
  primary key (skuffa, id)
);

create table if not exists public.apexc_verd (
  skuffa          text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id              text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  efni_id         text        not null,
  birgir_id       text        not null,
  heiti           text        not null check (length(heiti) between 1 and 300),
  vnr             text,
  pakkning        numeric     not null check (pakkning > 0),
  pakkning_heiti  text        not null default 'stk',
  listaverd       numeric     check (listaverd > 0),
  serverd         numeric     check (serverd > 0),
  serverd_til     date,
  vsk             numeric     not null default 24 check (vsk between 0 and 100),
  uppruni         text        not null default 'handvirkt' check (uppruni in ('vefverd', 'reikningur', 'tilbod', 'handvirkt')),
  url             text        check (url is null or url ~ '^https?://'),
  dags            date,
  ath             text,
  -- Mynd af vörunni hjá þessum birgi, sama snið og í apexc_efni
  mynd            text        check (length(mynd) <= 1000 and (mynd ~ '^https://[^\s"<>]+$' or mynd ~ '^[A-Za-z0-9_-]{1,64}/[A-Za-z0-9_-]{1,64}\.(png|jpg|webp)$')),
  saga            jsonb       not null default '[]' check (jsonb_typeof(saga) = 'array' and octet_length(saga::text) < 100000),
  eytt            boolean     not null default false,
  uppfaert        timestamptz not null default now(),
  primary key (skuffa, id),
  foreign key (skuffa, efni_id) references public.apexc_efni (skuffa, id) deferrable initially immediate,
  foreign key (skuffa, birgir_id) references public.apexc_birgjar (skuffa, id) deferrable initially immediate
);
create index if not exists apexc_verd_efni on public.apexc_verd (skuffa, efni_id);
create index if not exists apexc_verd_birgir on public.apexc_verd (skuffa, birgir_id);

create table if not exists public.apexc_skjol (
  skuffa   text        not null default public.apexc_skuffa() check (skuffa ~ '^[0-9a-f]{64}$'),
  id       text        not null default gen_random_uuid()::text check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  verk_id  text        not null,
  tegund   text        not null default 'skjal' check (tegund in ('teikning', 'mynd', 'skjal', 'tilbod')),
  heiti    text        not null check (length(heiti) between 1 and 200),
  -- Slóð í geymslunni apexc, án skúffunnar fremst: <verk>/<skrá>
  slod     text        not null check (slod ~ '^[A-Za-z0-9_-]{1,64}/[A-Za-z0-9_-]{1,64}\.[a-z0-9]{2,5}$'),
  mime     text        not null default 'application/octet-stream',
  radnr    integer     not null default 0,
  eytt     boolean     not null default false,
  uppfaert timestamptz not null default now(),
  primary key (skuffa, id),
  foreign key (skuffa, verk_id) references public.apexc_verk (skuffa, id) deferrable initially immediate
);
create index if not exists apexc_skjol_verk on public.apexc_skjol (skuffa, verk_id);

-- Tímastimpill á hverja breytingu, og verðsaga: eldra verð fer í `saga` svo alltaf sjáist hvað gilti áður.
create or replace function public.apexc_stimpill()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.uppfaert := now();
  return new;
end
$$;

create or replace function public.apexc_verdsaga()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.uppfaert := now();
  new.saga := old.saga;
  if (new.listaverd, new.serverd, new.serverd_til) is distinct from (old.listaverd, old.serverd, old.serverd_til) then
    new.saga := (
      select coalesce(jsonb_agg(x.v order by x.n), '[]')
      from (
        select v, n from jsonb_array_elements(
          old.saga || jsonb_build_object('listaverd', old.listaverd, 'serverd', old.serverd, 'serverd_til', old.serverd_til, 'dags', old.dags, 'uppruni', old.uppruni, 'til', now())
        ) with ordinality as e(v, n)
        order by n desc limit 50
      ) x
    );
  end if;
  return new;
end
$$;

-- Ein breyting á uppröðun, ósk eða vali, sameinuð við það sem stendur: tvö tæki geta þá ekki skrifað hvort yfir annað.
-- Aðeins nefndir lyklar breytast og null tekur lykil út. Reglurnar á töflunni gilda (security invoker).
create or replace function public.apexc_hus3d_breyta(verk text, breyting jsonb)
returns setof text
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.apexc_verk v
  set hus3d_stada = v.hus3d_stada || (
    select coalesce(jsonb_object_agg(g.key, jsonb_strip_nulls(coalesce(v.hus3d_stada -> g.key, '{}') || g.value)), '{}')
    from jsonb_each(breyting) g
    where g.key in ('innbu', 'oskir', 'val', 'mal') and jsonb_typeof(g.value) = 'object'
  )
  where v.id = verk and v.skuffa = (select public.apexc_skuffa()) and not v.eytt
  returning v.id
$$;
revoke all on function public.apexc_hus3d_breyta(text, jsonb) from public;
grant execute on function public.apexc_hus3d_breyta(text, jsonb) to anon, authenticated;

create or replace trigger apexc_verk_stimpill before update on public.apexc_verk for each row execute function public.apexc_stimpill();
create or replace trigger apexc_efni_stimpill before update on public.apexc_efni for each row execute function public.apexc_stimpill();
create or replace trigger apexc_uppskriftir_stimpill before update on public.apexc_uppskriftir for each row execute function public.apexc_stimpill();
create or replace trigger apexc_lidir_stimpill before update on public.apexc_lidir for each row execute function public.apexc_stimpill();
create or replace trigger apexc_birgjar_stimpill before update on public.apexc_birgjar for each row execute function public.apexc_stimpill();
create or replace trigger apexc_skjol_stimpill before update on public.apexc_skjol for each row execute function public.apexc_stimpill();
create or replace trigger apexc_verd_saga before update on public.apexc_verd for each row execute function public.apexc_verdsaga();

-- Lásinn: aðeins raðir í eigin skúffu, lesa, bæta við og breyta. Ekkert annað er gefið.
alter table public.apexc_verk enable row level security;
alter table public.apexc_efni enable row level security;
alter table public.apexc_uppskriftir enable row level security;
alter table public.apexc_lidir enable row level security;
alter table public.apexc_birgjar enable row level security;
alter table public.apexc_verd enable row level security;
alter table public.apexc_skjol enable row level security;

create policy "apexc_verk_select" on public.apexc_verk for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_verk_insert" on public.apexc_verk for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_verk_update" on public.apexc_verk for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_efni_select" on public.apexc_efni for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_efni_insert" on public.apexc_efni for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_efni_update" on public.apexc_efni for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_uppskriftir_select" on public.apexc_uppskriftir for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_uppskriftir_insert" on public.apexc_uppskriftir for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_uppskriftir_update" on public.apexc_uppskriftir for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_lidir_select" on public.apexc_lidir for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_lidir_insert" on public.apexc_lidir for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_lidir_update" on public.apexc_lidir for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_birgjar_select" on public.apexc_birgjar for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_birgjar_insert" on public.apexc_birgjar for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_birgjar_update" on public.apexc_birgjar for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_verd_select" on public.apexc_verd for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_verd_insert" on public.apexc_verd for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_verd_update" on public.apexc_verd for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_skjol_select" on public.apexc_skjol for select using (skuffa = (select public.apexc_skuffa()));
create policy "apexc_skjol_insert" on public.apexc_skjol for insert with check (skuffa = (select public.apexc_skuffa()));
create policy "apexc_skjol_update" on public.apexc_skjol for update using (skuffa = (select public.apexc_skuffa())) with check (skuffa = (select public.apexc_skuffa()));

revoke all on public.apexc_verk, public.apexc_efni, public.apexc_uppskriftir, public.apexc_lidir, public.apexc_birgjar, public.apexc_verd, public.apexc_skjol from anon, authenticated;
grant select, insert, update on public.apexc_verk, public.apexc_efni, public.apexc_uppskriftir, public.apexc_lidir, public.apexc_birgjar, public.apexc_verd, public.apexc_skjol to anon, authenticated;

-- Sjálfgefin réttindi annarra hlutverka eru tekin af þessum töflum: eigandinn og þjónustuhlutverkið standa ein eftir.
do $$
declare r record;
begin
  for r in
    select distinct c.relname, g.rolname
    from pg_catalog.pg_class c, lateral aclexplode(c.relacl) a join pg_catalog.pg_roles g on g.oid = a.grantee
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'apexc\_%'
      and g.oid <> c.relowner and g.rolname not in ('anon', 'authenticated', 'service_role')
  loop
    execute format('revoke all on public.%I from %I', r.relname, r.rolname);
  end loop;
end
$$;

-- Teikningar, myndir og tilboð: lokuð geymsla, <sha256(lykill)>/<verk>/<skrá>. Síðan fær undirritaða slóð í stuttan tíma.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('apexc', 'apexc', false, 26214400, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy "apexc_objects_select" on storage.objects
  for select using (
    bucket_id = 'apexc'
    and (storage.foldername(name))[1] = (select public.apexc_skuffa())
  );
create policy "apexc_objects_insert" on storage.objects
  for insert with check (
    bucket_id = 'apexc'
    and (storage.foldername(name))[1] = (select public.apexc_skuffa())
    and name ~ '^[0-9a-f]{64}/[A-Za-z0-9_-]{1,64}/[A-Za-z0-9_-]{1,64}\.(png|jpg|jpeg|webp|pdf)$'
  );
