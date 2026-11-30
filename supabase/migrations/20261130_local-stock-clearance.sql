-- Local-stock clearance section. Apply after the existing Supabase schema.
-- All local stock orders start at arrived_tw (stock is already in Taiwan), so
-- they do not enter the European gathering queue.
alter table public.drops add column if not exists fulfillment_mode text not null default 'europe';
do $$ begin
  alter table public.drops add constraint drops_fulfillment_mode_check check (fulfillment_mode in ('europe', 'local'));
exception when duplicate_object then null; end $$;

create or replace function public.create_store_order(
  p_drop_id uuid,
  p_line_name text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  item jsonb;
  product_row record;
  item_quantity numeric;
  normalized_items jsonb := '[]'::jsonb;
  order_total numeric := 0;
  new_order_id uuid := gen_random_uuid();
  new_order_code text;
  created_order_code text;
  selected_mode text;
  initial_fulfillment public.fulfillment_status;
begin
  if p_line_name is null or length(btrim(p_line_name)) < 1 or length(p_line_name) > 80
     or p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then
    raise exception 'INVALID_ORDER';
  end if;

  select d.fulfillment_mode into selected_mode from public.drops d where d.id = p_drop_id and d.status = 'open';
  if not found then raise exception 'DROP_NOT_OPEN'; end if;
  initial_fulfillment := case when selected_mode = 'local' then 'arrived_tw'::public.fulfillment_status else 'in_gathering_cart'::public.fulfillment_status end;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(item) <> 'object'
       or coalesce(item->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
       or coalesce(item->>'quantity', '') !~ '^[0-9]+(\.[0-9]+)?$' then
      raise exception 'INVALID_ORDER';
    end if;
    item_quantity := (item->>'quantity')::numeric;
    if item_quantity <= 0 or item_quantity > 1000 then raise exception 'INVALID_ORDER'; end if;

    select p.id, p.price_twd, p.unit_step into product_row
      from public.products p where p.id = (item->>'product_id')::uuid and p.drop_id = p_drop_id and p.is_available = true;
    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
    if mod(item_quantity, product_row.unit_step) <> 0 then raise exception 'INVALID_ORDER'; end if;

    order_total := order_total + (product_row.price_twd * item_quantity);
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object('product_id', product_row.id, 'quantity', item_quantity, 'unit_price_twd', product_row.price_twd));
  end loop;

  order_total := round(order_total);
  if order_total < 0 or order_total > 2147483647 then raise exception 'INVALID_ORDER'; end if;

  for attempt in 1..5 loop
    new_order_code := 'ORD-' || to_char(now() at time zone 'Asia/Taipei', 'YYYYMMDD') || '-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4));
    begin
      insert into public.orders (id, order_code, drop_id, line_name, total_twd, payment_status, fulfillment_status)
      values (new_order_id, new_order_code, p_drop_id, btrim(p_line_name), order_total::integer, 'pending_wire', initial_fulfillment);
      created_order_code := new_order_code;
      exit;
    exception when unique_violation then
      if attempt = 5 then raise exception 'ORDER_CODE_RETRY'; end if;
    end;
  end loop;

  insert into public.order_items (order_id, product_id, quantity, unit_price_twd)
  select new_order_id, (line->>'product_id')::uuid, (line->>'quantity')::numeric, (line->>'unit_price_twd')::integer
  from jsonb_array_elements(normalized_items) as lines(line);
  return jsonb_build_object('order_code', created_order_code);
end;
$$;
revoke all on function public.create_store_order(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_store_order(uuid, text, jsonb) to service_role;

-- Four sample products for the in-stock test catalog. Replace example artwork
-- and pricing before going live. Re-running this migration updates the sample data.
insert into public.drops (id, title, status, fulfillment_mode)
values ('d0000000-0000-4000-8000-000000000711', '台灣現貨小物・試營運', 'open', 'local')
on conflict (id) do update set title = excluded.title, status = excluded.status, fulfillment_mode = excluded.fulfillment_mode;

insert into public.products (id, drop_id, name, description, poster_url, price_twd, unit_label, unit_step, is_available)
values
('a0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000711', '手作釉色馬克杯', '台灣現貨測試商品｜溫潤釉面，每只色澤略有不同。', 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85', 480, '個', 1, true),
('a0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000711', '天然棉麻托特袋', '台灣現貨測試商品｜輕巧耐用的日常購物袋。', 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', 390, '件', 1, true),
('a0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000711', '復古花器小瓶', '台灣現貨測試商品｜適合單枝花與窗邊小景。', 'https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85', 620, '個', 1, true),
('a0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000711', '柔軟織紋餐巾', '台灣現貨測試商品｜為餐桌添上一點自然織紋。', 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85', 260, '件', 1, true)
on conflict (id) do update set name = excluded.name, description = excluded.description, poster_url = excluded.poster_url, price_twd = excluded.price_twd, unit_label = excluded.unit_label, unit_step = excluded.unit_step, is_available = excluded.is_available;
