-- Keep contact data separate from public order responses.
create table public.order_contacts (
  order_id uuid primary key references public.orders(id) on delete cascade,
  email text not null check (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  marketing_requested_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.test_mail_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.order_contacts(order_id) on delete cascade,
  order_code text not null,
  event text not null,
  created_at timestamptz not null default clock_timestamp(),
  accepted_at timestamptz,
  attempts int not null default 0,
  last_error text
);
create index test_mail_pending on public.test_mail_events(created_at) where accepted_at is null;
alter table public.order_contacts enable row level security;
alter table public.test_mail_events enable row level security;
revoke all on public.order_contacts, public.test_mail_events from public, anon, authenticated;
grant select,insert on public.order_contacts to service_role;
grant select,insert,update on public.test_mail_events to service_role;

create function public.create_test_email_order(p_drop_id uuid,p_line_name text,p_items jsonb,p_email text,p_opt_in boolean)
returns jsonb language plpgsql set search_path = '' as $$
declare
  result jsonb;
  oid uuid;
begin
  result := public.create_store_order(p_drop_id,p_line_name,p_items);
  select id into strict oid from public.orders where order_code = result->>'order_code';
  insert into public.order_contacts(order_id,email,marketing_requested_at)
    values(oid, trim(p_email), case when p_opt_in then now() end);
  insert into public.test_mail_events(order_id,order_code,event)
    values(oid,result->>'order_code','created');
  return result;
end $$;
revoke all on function public.create_test_email_order(uuid,text,jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.create_test_email_order(uuid,text,jsonb,text,boolean) to service_role;

create function public.queue_test_order_status() returns trigger language plpgsql set search_path = '' as $$
begin
  if not exists(select from public.order_contacts where order_id=new.id) then return new; end if;
  if old.payment_status is distinct from new.payment_status then
    insert into public.test_mail_events(order_id,order_code,event) values(new.id,new.order_code,new.payment_status::text);
  end if;
  if old.fulfillment_status is distinct from new.fulfillment_status and
     (new.fulfillment_status::text not in ('ordered_eu','in_transit_eu_tw','in_gathering_cart')
      or exists(select from public.drops where id=new.drop_id and fulfillment_mode='europe')) then
    insert into public.test_mail_events(order_id,order_code,event) values(new.id,new.order_code,new.fulfillment_status::text);
  end if;
  return new;
end $$;
revoke all on function public.queue_test_order_status() from public,anon,authenticated;
create trigger test_order_status after update of payment_status, fulfillment_status on public.orders
for each row execute function public.queue_test_order_status();
