-- Storage bucket for admin-managed product posters. The API uploads via the
-- service-role client after requiring a valid Supabase Auth admin session.
insert into storage.buckets (id, name, public)
values ('product-posters', 'product-posters', true)
on conflict (id) do update set public = true;

-- Poster URLs are public storefront content. No client upload policy is granted;
-- uploads are restricted to the authenticated admin API.
drop policy if exists "Public can view product posters" on storage.objects;
create policy "Public can view product posters" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-posters');
