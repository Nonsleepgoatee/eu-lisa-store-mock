# LISA — European finds, gathered with care

A mobile-first storefront and admin-console foundation for a boutique European cross-border proxy-buying shop. Built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase.

## Requirements

- Node.js 20.9 or newer
- npm
- A Supabase project

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Supabase project URL, anon key, service-role key, and a private 32-byte PII encryption key. The encryption key may be 64 hexadecimal characters or base64 encoding of exactly 32 bytes. Keep `.env.local` and all secrets out of version control.

   Generate a key, for example:

   ```bash
   openssl rand -hex 32
   ```

3. In the Supabase SQL editor, run [`supabase/schema.sql`](supabase/schema.sql). If the base schema has already been applied, run the new `create_store_order` function block at the end of the file as a migration.

4. Create an administrator in Supabase Auth. Using a trusted server or Supabase admin interface, set that user's **app_metadata** to include `{ "role": "admin" }`. Do not use editable `user_metadata` for authorization. RLS policies use this claim to authorize private data access.

5. Create an open drop and add products in the Supabase dashboard. Products support fractional increments such as `unit_step = 0.5`; prices are TWD per unit.

6. Start the development server:

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000) for the storefront or `/admin/login` for the protected admin area.

## Order flow and security

- The storefront reads only the newest open drop and its available products through the public Supabase client. Visitors do not need an account.
- `POST /api/orders` accepts the drop, product IDs, quantities, and LINE display name; it never accepts prices or totals. The trusted server calls the `create_store_order` database function using the service-role key. That function checks that the drop is open, revalidates availability and unit steps, reads current prices, computes the total, and inserts the order and item rows atomically.
- The service-role key bypasses RLS. Keep it server-only and grant access only to narrowly scoped server code. The RPC itself is not executable by anon/authenticated roles.
- `/order/[orderCode]` shows the order summary and bank wire instructions. Payment-info submission also checks the LINE display name against the order before storing the last five digits and pickup details. Recipient and 7-ELEVEN details are encrypted with AES-256-GCM before database storage.
- Order codes are designed to be shared with the customer and are not an authentication credential. Add deployment-level rate limiting / abuse monitoring to the order lookup and submission routes before production. Consider a separate high-entropy private order access token if these pages will expose additional sensitive information.
- Configure `NEXT_PUBLIC_BANK_CODE`, `NEXT_PUBLIC_BANK_ACCOUNT`, and `NEXT_PUBLIC_BANK_ACCOUNT_NAME` to display transfer instructions. Never place secrets in `NEXT_PUBLIC_*` variables.

## Environment variables

| Variable | Purpose | Browser-safe? |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key; database access remains governed by RLS | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted server-only administrative operations; bypasses RLS | **No** |
| `PII_ENCRYPTION_KEY` | AES-256-GCM key for order recipient and 7-ELEVEN store PII | **No** |
| `NEXT_PUBLIC_BANK_CODE` | Bank code displayed to customers | Yes |
| `NEXT_PUBLIC_BANK_ACCOUNT` | Bank account displayed to customers | Yes |
| `NEXT_PUBLIC_BANK_ACCOUNT_NAME` | Bank account holder displayed to customers | Yes |

## Scripts

- `npm run dev` — local development
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run typecheck` — TypeScript check
- `npm run lint` — Next.js lint
