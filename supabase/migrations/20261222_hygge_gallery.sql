alter table public.products
  add column collection_label text not null default 'new' check (collection_label in ('new','classic','explore')),
  add column image_urls text[] not null default '{}';
update public.products set image_urls=array[poster_url] where poster_url is not null;
update public.products set collection_label='classic' where name='義大利手工黃銅燭台組';
update public.products set collection_label='explore' where name='歐洲復古印花純棉布料';
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-posters','product-posters',true,4194304,array['image/jpeg','image/png','image/webp','image/avif'])
on conflict(id) do nothing;
