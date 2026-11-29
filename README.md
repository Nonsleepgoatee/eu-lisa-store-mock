## Admin dashboard setup

- Admin routes require a verified Supabase Auth session with `app_metadata.role = "admin"`. Assign this claim only through a trusted Supabase admin workflow; do not use user-editable metadata. Non-admin users are redirected to `/admin/unauthorized`, and every `/api/admin/*` endpoint independently verifies the same claim before it creates a service-role client.
- Admin pages: `/admin` dashboard summaries, `/admin/drops` catalog management, `/admin/gathering` batch EU purchasing, and `/admin/orders` payment reconciliation and packing.
- Run [`supabase/admin-storage.sql`](supabase/admin-storage.sql) once to create the public `product-posters` bucket. Public read is enabled for catalog images; browser uploads are not permitted. Product image upload is validated and performed server-side after admin authentication.
- The gathering action only transitions selected orders still in `in_gathering_cart` to `ordered_eu`; it does not delete orders or items. Optional EU tracking info is applied to those transitioned rows.
- In Orders, select **解密包貨資料** to request a server-authenticated packing view. Only that mode selects and decrypts encrypted pickup columns; public customer endpoints never return those values.

