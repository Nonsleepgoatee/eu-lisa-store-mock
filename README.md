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

3. In the Supabase SQL editor, run [`supabase/schema.sql`](supabase/schema.sql).

4. Create an administrator in Supabase Auth. Using a trusted server or Supabase admin interface, set that user's **app_metadata** to include `{ "role": "admin" }`. Do not use editable `user_metadata` for authorization. RLS policies use this claim to authorize private data access.

5. Start the development server:

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000) for the storefront or `/admin/login` for the protected admin area.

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

Never import the service-role key or PII encryption helpers into client components. The provided server Supabase client uses the user's authenticated session and anon key; a service-role client should only be added for narrowly scoped trusted server workflows.

## Security notes

- `/admin/*` is guarded by Next.js middleware using Supabase Auth sessions. Database RLS is the final authorization boundary; the admin UI requires an authenticated user, and privileged rows require the `app_metadata.role = "admin"` claim.
- Public catalog reads are restricted to open drops and available products. Orders and order items have admin-only policies. Customer-facing order creation and lookup should be implemented through validated server endpoints or carefully scoped database functions—never by granting broad anonymous access to orders.
- `src/lib/crypto.ts` uses AES-256-GCM with a fresh 96-bit nonce for each encrypted value. Stored values have a versioned envelope. Keep a secure backup and rotation plan for `PII_ENCRYPTION_KEY`; changing the key without migration makes existing PII unreadable.
- The current product cards and hero imagery are editorial mock content. Replace with records from Supabase and your licensed product photography as catalog flows are added.

## Scripts

- `npm run dev` — local development
- `npm run build` — production build
- `npm run start` — serve production build
- `npm run typecheck` — TypeScript check
- `npm run lint` — Next.js lint
