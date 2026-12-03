# Setup, Database, Backup & Deployment Guide — Fazal Sattar & Sons

## 1. Environment Variables

Copy `.env.local.example` to `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-SUPABASE-ANON-KEY
```

- **Never** commit `.env.local` to Git.
- **Never** prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`. Keep secret keys server-only.

## 2. Database Setup (Supabase PostgreSQL)

1. Create a free project at [supabase.com](https://supabase.com/).
2. Open **SQL Editor** in your Supabase Dashboard.
3. Run the migration files in `supabase/migrations/` in exact numerical order:
   1. `0001_initial_schema.sql` — Tables, indexes, constraints, sequences, profile trigger
   2. `0002_rls_policies.sql` — Row Level Security (authenticated users only; zero anonymous access)
   3. `0003_financial_rpcs.sql` — Atomic PostgreSQL transactions (`record_sale_tx`, `record_purchase_tx`, `record_customer_payment_tx`, `record_supplier_payment_tx`, `record_stock_adjustment_tx`, `create_marka_tx`, `create_customer_tx`)
   4. `0004_seed_defaults.sql` — Initial business settings, default Markas (0 stock), and expense categories
   5. `0005_reversals_and_audit.sql` — Safe void/reversal RPCs (`void_sale_tx`, `reverse_customer_payment_tx`, `reverse_supplier_payment_tx`)
4. Go to **Authentication -> Users -> Add User** and create the owner email + password for your father.

## 3. Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with the owner email and password.

> **Windows OneDrive Note:** If you ever see an `EINVAL: invalid argument, readlink ... .next` error while running inside `OneDrive`, delete the `.next` folder and either pause OneDrive syncing while working or move the project folder to a non-OneDrive path such as `C:\Projects\fazal-sattar`.

## 4. Database Backup & Recovery Strategy

1. **Automated Supabase Backups**: Enable daily automated backups in Supabase Project Settings -> Database -> Backups (included on Pro plans; free-tier users should schedule weekly exports below).
2. **Weekly Manual SQL Backup (`pg_dump`)**:
   - Copy your database connection string from Supabase Settings -> Database.
   - Run:
     ```bash
     pg_dump "postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres" --format=custom --file="backup-fazal-sattar-$(date +%F).dump"
     ```
   - Store the backup file in a secure cloud folder or external USB drive.
3. **Monthly CSV Archive**:
   - Use the **CSV** export buttons in **Sales**, **Customer Khata**, **Suppliers**, **Expenses**, and **Reports** at the end of every month and save them in a `Monthly-Backups` folder.

## 5. Production Deployment (Vercel)

1. Push your repository to a **private** GitHub repository (ensure `.env.local` is ignored).
2. Import the repository in [vercel.com](https://vercel.com/).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Settings -> Environment Variables.
4. Click **Deploy**.
5. In Supabase Authentication -> URL Configuration, add your Vercel production URL (e.g. `https://fazal-sattar.vercel.app`) to **Site URL** and **Redirect URLs**.
