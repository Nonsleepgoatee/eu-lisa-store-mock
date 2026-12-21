-- Preserve prior receipts and the old storefront. Charge once in the preview checkout transaction.
alter table public.orders add column shipping_twd integer not null default 0 check (shipping_twd >= 0);
create function public.create_shipped_email_order(p_drop_id uuid,p_line_name text,p_items jsonb,p_email text,p_opt_in boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare
  result jsonb;
  receipt_id uuid;
begin
  result := public.create_test_email_order(p_drop_id,p_line_name,p_items,p_email,p_opt_in);
  update public.orders set total_twd=total_twd+60, shipping_twd=60
    where order_code=result->>'order_code' and shipping_twd=0
    returning id into strict receipt_id;
  return result;
end $$;
revoke all on function public.create_shipped_email_order(uuid,text,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.create_shipped_email_order(uuid,text,jsonb,text,boolean) to service_role;
