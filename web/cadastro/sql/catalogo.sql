-- Catalogo de produtos usado no autocomplete da pagina web de cadastro.
-- Execute este script no SQL Editor do Supabase (uma unica vez).
-- Cria as tabelas de producao (tb_catalog) e de desenvolvimento (tb_catalog_dev)
-- e popula o catalogo com os nomes distintos que ja existem em tb_products / tb_products_dev.

-- ======================= PRODUCAO =======================
create table if not exists public.tb_catalog (
  id   bigint primary key,
  name varchar not null
);

create unique index if not exists tb_catalog_name_uq
  on public.tb_catalog (lower(name));

-- Ativo/inativo do item (inativos nao aparecem no autocomplete do cadastro).
alter table public.tb_catalog add column if not exists status boolean not null default true;

alter table public.tb_catalog enable row level security;

drop policy if exists "catalog_select_anon" on public.tb_catalog;
create policy "catalog_select_anon" on public.tb_catalog
  for select to anon using (true);

drop policy if exists "catalog_insert_anon" on public.tb_catalog;
create policy "catalog_insert_anon" on public.tb_catalog
  for insert to anon with check (true);

drop policy if exists "catalog_update_anon" on public.tb_catalog;
create policy "catalog_update_anon" on public.tb_catalog
  for update to anon using (true) with check (true);

drop policy if exists "catalog_delete_anon" on public.tb_catalog;
create policy "catalog_delete_anon" on public.tb_catalog
  for delete to anon using (true);

insert into public.tb_catalog (id, name)
select (extract(epoch from now()) * 1000000)::bigint + row_number() over (order by t.name), t.name
from (
  select distinct on (lower(trim(name))) trim(name) as name
  from public.tb_products
  where name is not null and trim(name) <> ''
  order by lower(trim(name)), trim(name)
) t
on conflict do nothing;

-- ===================== DESENVOLVIMENTO =====================
create table if not exists public.tb_catalog_dev (
  id   bigint primary key,
  name varchar not null
);

create unique index if not exists tb_catalog_dev_name_uq
  on public.tb_catalog_dev (lower(name));

alter table public.tb_catalog_dev add column if not exists status boolean not null default true;

alter table public.tb_catalog_dev enable row level security;

drop policy if exists "catalog_dev_select_anon" on public.tb_catalog_dev;
create policy "catalog_dev_select_anon" on public.tb_catalog_dev
  for select to anon using (true);

drop policy if exists "catalog_dev_insert_anon" on public.tb_catalog_dev;
create policy "catalog_dev_insert_anon" on public.tb_catalog_dev
  for insert to anon with check (true);

drop policy if exists "catalog_dev_update_anon" on public.tb_catalog_dev;
create policy "catalog_dev_update_anon" on public.tb_catalog_dev
  for update to anon using (true) with check (true);

drop policy if exists "catalog_dev_delete_anon" on public.tb_catalog_dev;
create policy "catalog_dev_delete_anon" on public.tb_catalog_dev
  for delete to anon using (true);

insert into public.tb_catalog_dev (id, name)
select (extract(epoch from now()) * 1000000)::bigint + row_number() over (order by t.name), t.name
from (
  select distinct on (lower(trim(name))) trim(name) as name
  from public.tb_products_dev
  where name is not null and trim(name) <> ''
  order by lower(trim(name)), trim(name)
) t
on conflict do nothing;
