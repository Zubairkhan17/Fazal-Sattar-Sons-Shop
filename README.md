# Fazal Sattar & Sons — Rice Business Management System

A practical, reliable web application built to replace paper registers for daily rice trading operations at **Fazal Sattar & Sons**.

## Core Business Rules

- **Primary Unit**: Bags (**Boriyan**). **1 Bori = 20 KG** (KG shown as secondary conversion).
- **Currency**: Pakistani Rupees (**PKR** / `Rs.`), stored with exact decimal precision (`NUMERIC(14,2)`).
- **Inventory Costing**: **Perpetual Weighted Average Cost (WAC)** per Marka.
- **Financial Integrity**: Completed sales, purchases, and payments are immutable. Corrections are handled via explicit void/reversal records with audit trails.

## Technology Stack

- **Frontend**: Next.js (App Router), React, TypeScript (strict mode), Tailwind CSS, shadcn/ui, Lucide Icons, React Hook Form, Zod, TanStack Table, Recharts, `date-fns`
- **Backend & Database**: Next.js Server Actions, Supabase (PostgreSQL, Row Level Security, Authentication, Atomic RPC Transactions)
- **Testing**: Vitest (unit & financial calculations) & Playwright (end-to-end tests)

## Getting Started (Prerequisites)

1. Install **Node.js LTS** (v20 or v22) from [nodejs.org](https://nodejs.org/).
2. Install **Git** from [git-scm.com](https://git-scm.com/download/win).
3. Create a free Supabase project at [supabase.com](https://supabase.com/).

Once prerequisites are installed and Phase 1+ is set up:

```bash
npm install
npm run dev
```

Open [http://local
host:3000](http://localhost:3000) in your browser.
