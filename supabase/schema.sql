-- LISA storefront schema: run in the Supabase SQL editor or through your migration workflow.
create extension if not exists pgcrypto;

do $$ begin
  create type public.drop_status as enum ('open', 'closed', 'ordering', 'shipped');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payment_status as enum ('pending_wire', 'last5_submitted', 'confirmed', 'refund_needed', 'refunded');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.fulfillment_status as enum ('in_gathering_cart', 'ordered_eu', 'in_transit_eu_tw', 'arrived_tw', 'shipped_711', 'out_of_stock');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.tracking_source as enum ('none', 'eu', 'tw_711');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.order_item_status as enum ('normal', 'out_of_stock');
exception when duplicate_object then null; end $$;

create table if not exists public.drops (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status public.drop_status not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references public.drops(id) on delete cascade,
  name text not null,
  description text not null default '',
  poster_url text,
  price_twd integer not null check (price_twd >= 0),
  unit_label text not null default '件',
  unit_step numeric not null default 1 check (unit_step > 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique check (order_code ~ '^ORD-[0-9]{8}-[A-Z0-9]{4}$'),
  drop_id uuid not null references public.drops(id),
  line_name text not null,
  total_twd integer not null check (total_twd >= 0),
  payment_last5 text check (payment_last5 is null or payment_last5 ~ '^[0-9]{5}$'),
  recipient_name_enc text,
  store_711_enc text,
  payment_status public.payment_status not null default 'pending_wire',
  fulfillment_status public.fulfillment_status not null default 'in_gathering_cart',
  eu_tracking_number text,
  tw_711_tracking_number text,
  active_tracking_source public.tracking_source not null default 'none',
  status_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity numeric not null check (quantity > 0),
  unit_price_twd integer not null check (unit_price_twd >= 0),
  item_status public.order_item_status not null default 'normal'
);

create index if not exists products_drop_id_idx on public.products(drop_id);
create index if not exists orders_drop_id_idx on public.orders(drop_id);
create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

-- Only an administrator granted via Supabase Auth app_metadata can access private tables.
-- Set app_metadata.role = 'admin' through a trusted server/admin workflow, never user-editable user_metadata.
create or replace function public.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

alter table public.drops enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Public storefront can only read the live catalog.
drop policy if exists "Anyone can read open drops" on public.drops;
create policy "Anyone can read open drops" on public.drops
  for select to anon, authenticated using (status = 'open' or (select public.is_admin()));
drop policy if exists "Admins manage drops" on public.drops;
create policy "Admins manage drops" on public.drops
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Anyone can read available products in open drops" on public.products;
create policy "Anyone can read available products in open drops" on public.products
  for select to anon, authenticated using (
    is_available and exists (select 1 from public.drops d where d.id = drop_id and d.status = 'open')
    or (select public.is_admin())
  );
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Orders and order_items are deliberately not visible to anon or ordinary authenticated users.
drop policy if exists "Admins manage orders" on public.orders;
create policy "Admins manage orders" on public.orders
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins manage order items" on public.order_items;
create policy "Admins manage order items" on public.order_items
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

comment on column public.orders.recipient_name_enc is 'AES-256-GCM encrypted PII envelope; decrypt only in trusted server code.';
comment on column public.orders.store_711_enc is 'AES-256-GCM encrypted PII envelope; decrypt only in trusted server code.';
