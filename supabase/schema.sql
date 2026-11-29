-- Public order creation runs only through the trusted service-role API and this
-- security-definer function. Prices are read and totals calculated in the DB.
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
  item_count integer := 0;
  order_total numeric := 0;
  new_order_id uuid := gen_random_uuid();
  new_order_code text;
  created_order_code text;
begin
  if p_line_name is null or length(btrim(p_line_name)) < 1 or length(p_line_name) > 80
     or p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then
    raise exception 'INVALID_ORDER';
  end if;

  if not exists (select 1 from public.drops d where d.id = p_drop_id and d.status = 'open') then
    raise exception 'DROP_NOT_OPEN';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_count := item_count + 1;
    if jsonb_typeof(item) <> 'object'
       or coalesce(item->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       or coalesce(item->>'quantity', '') !~ '^[0-9]+(\.[0-9]+)?$' then
      raise exception 'INVALID_ORDER';
    end if;
    item_quantity := (item->>'quantity')::numeric;
    if item_quantity <= 0 or item_quantity > 1000 then raise exception 'INVALID_ORDER'; end if;

    select p.id, p.price_twd, p.unit_step
      into product_row
      from public.products p
     where p.id = (item->>'product_id')::uuid
       and p.drop_id = p_drop_id
       and p.is_available = true;
    if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
    if mod(item_quantity, product_row.unit_step) <> 0 then raise exception 'INVALID_ORDER'; end if;

    order_total := order_total + (product_row.price_twd * item_quantity);
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object(
      'product_id', product_row.id,
      'quantity', item_quantity,
      'unit_price_twd', product_row.price_twd
    ));
  end loop;

  -- orders.total_twd is integer; round a fractional aggregate to the nearest TWD.
  order_total := round(order_total);
  if order_total < 0 or order_total > 2147483647 then raise exception 'INVALID_ORDER'; end if;

  -- Four hex characters remain human-readable and satisfy the published order-code format.
  -- The unique constraint is the final arbiter in the extremely unlikely collision case.
  for attempt in 1..5 loop
    new_order_code := 'ORD-' || to_char(now() at time zone 'Asia/Taipei', 'YYYYMMDD') || '-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 4));
    begin
      insert into public.orders (id, order_code, drop_id, line_name, total_twd, payment_status, fulfillment_status)
      values (new_order_id, new_order_code, p_drop_id, btrim(p_line_name), order_total::integer, 'pending_wire', 'in_gathering_cart');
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
