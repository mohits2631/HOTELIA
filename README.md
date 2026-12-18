# HOTELIA

HOTELIA is a responsive hotel booking and management system built with Next.js App Router, TypeScript and Supabase. It includes a public hotel website, customer accounts and reservations, invoices, and a protected admin dashboard. Sample reviews and seeded hotel information are clearly marked as project content.

## Requirements

- Node.js 20.9 or newer (Node 20 LTS recommended)
- npm
- A free Supabase project

## Install and run

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, copy the environment file with `Copy-Item .env.example .env.local`. Set the following values in `.env.local` from the Supabase dashboard under **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-anon-key
```

The anon/publishable key is safe for browser use because all exposed tables have RLS. Never place a Supabase service-role key in this project or in a `NEXT_PUBLIC_` variable. HOTELIA shows an explicit setup error if the public Supabase values are missing.

## Supabase database setup

1. Create a Supabase project on the free plan.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run `supabase/migrations/20260101000000_hotelia.sql` in full.
4. Run `supabase/seed.sql` to create one hotel settings record and eight sample rooms.
5. In **Authentication → URL Configuration**, set the local site URL to `http://localhost:3000`. Add `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/reset` to the redirect URL allow list. Add the production equivalents after deployment.
6. Start the application and register a customer account. Supabase email confirmation may be enabled; configure the SMTP/email settings in Supabase if you need reliable confirmation emails. For local class demonstrations, email confirmation can be disabled in **Authentication → Providers → Email**.

The migration creates a profile automatically for each new auth user. Public registration always assigns the `customer` role; the sign-up form does not accept a role.

### Create the first admin account securely

1. Register the intended admin email through HOTELIA like any other account. Complete email confirmation if enabled.
2. In the Supabase **SQL Editor**, verify the account exists and promote its profile using the trusted database owner session:

```sql
select id, email from auth.users where email = 'admin@example.com';

update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

3. Sign out and sign back in, then open `/admin`.

Do not add admin credentials to the seed file or expose a service-role key. The SQL editor runs with database-owner rights; customer sessions cannot change their role. Admin routes and server actions check the profile role, and RLS policies enforce access again in PostgreSQL.

## Features

- Luxury-inspired responsive customer portal, hotel information, room listing/detail pages, date availability and capacity/category/price filters.
- Supabase email/password registration, sign in, sign out, password reset and customer profile.
- Atomic booking RPC: locks a room row, validates dates and capacity, rejects overlapping non-cancelled bookings, reads the current room rate and tax setting, computes the bill, and inserts the booking plus invoice in one transaction.
- Checkout is the first available date for another stay. Customers can cancel future confirmed bookings; cancelled bookings no longer block availability.
- Pay at Hotel or **Simulate Successful Payment — DEMO PAYMENT**. Demo payment never asks for card or bank details and is not a real transaction.
- Customer-only booking history and invoices; invoices can be printed or saved to PDF with the browser print dialog.
- Protected admin dashboard, room CRUD (rooms with booking history cannot be deleted), status management, reservations, customers, invoices, configurable settings and database-derived analytics.
- RLS across profiles, rooms, settings, bookings and invoices. The service-role credential is not used.

## Commands

```bash
npm run dev        # local development server
npm run typecheck  # TypeScript check
npm test           # unit tests for billing/date overlap logic
npm run build      # production build
npm start          # run the production build
```

## GitHub and Vercel deployment

1. Create a GitHub repository and push the contents of this `hotelia/` directory.
2. Import the repository into Vercel. Select the Next.js framework preset and keep the default build command (`npm run build`).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Vercel project environment variables for Preview and Production.
4. Deploy. In Supabase **Authentication → URL Configuration**, set the Site URL to the deployed domain and add `https://YOUR_DOMAIN/auth/callback` plus `https://YOUR_DOMAIN/auth/reset` to the redirect allow list.
5. Register your admin account on the deployed site and promote it using the trusted SQL Editor procedure above.

This repository contains deployment instructions only; HOTELIA is not represented as deployed.

## Project structure

```text
app/                    Next.js pages, admin section, and server actions
components/             Shared customer, admin, chart, and form components
lib/                    Supabase clients, authorization, types, billing helpers
supabase/migrations/    PostgreSQL schema, transaction functions, and RLS
supabase/seed.sql       Hotel settings and eight room records
tests/                  Unit tests for core billing and availability rules
```

## Security and project notes

- Room prices, tax and totals are re-read and calculated in the database transaction. Browser-supplied prices are never accepted.
- The database locks the selected room before checking overlap, preventing concurrent reservations from double-booking that room.
- This sample tax percentage is an admin-configurable project value and must not be presented as applicable GST.
- Booking value and demo payment receipts are separate dashboard measures. A pay-at-hotel booking is not counted as a payment.
- Sample image URLs and review text are for the academic demo. Replace them with authorized hotel content for any real use.
