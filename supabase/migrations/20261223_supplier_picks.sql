alter table public.products add column supplier_url text,
  add column supplier_id text, add column supplier_tags text[] not null default '{}';
create unique index products_supplier_per_drop on public.products(drop_id,supplier_id) where supplier_id is not null;
