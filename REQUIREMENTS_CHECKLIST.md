# Requirements Checklist — Fazal Sattar & Sons

Items are marked `[x]` only after implementation AND verification.

## Core & Setup
- [x] Phase 0: Workspace & environment inspection completed
- [x] Phase 0: Implementation plan approved & tracking files created
- [x] Next.js App Router + TypeScript strict mode + Tailwind CSS + shadcn/ui setup
- [x] Supabase PostgreSQL + Auth + RLS + Environment variables configured
- [x] Sidebar navigation (11 modules) & responsive layout

## Module 1 — Dashboard
- [x] Today's Total Sales, Received Payments, Credit Sales cards
- [x] Total Outstanding Customer Balance & Total Rice Stock (Bags) cards
- [x] Today's Purchases, Today's Expenses, Estimated Profit cards
- [x] Recent sales, recent payments, low stock items, weekly & Marka-wise overviews, outstanding customers, recent purchases

## Module 2 — Rice Marka Management
- [x] Add, edit, enable/disable Markas (manageable, not hardcoded)
- [x] Current stock, purchase history, sales history, average cost, stock value per Marka

## Module 3 — Sales Management
- [x] Sales form (whole bags, manual price/bag, auto total & balance, Wholesale/Retail)
- [x] Paid / Partially Paid / Unpaid status logic
- [x] Prevent sales exceeding available stock & atomic stock deduction
- [x] Unique invoice numbers, sales history, search, filters, invoice printing

## Module 4 — Customer Management
- [x] Add/edit customer (name, optional phone, address, notes, type)
- [x] Duplicate prevention warning, search, profile with totals & ledger link

## Module 5 — Customer Khata / Ledger
- [x] Complete transaction history (sales, payments, opening balances)
- [x] Accurate running balance & immutable payment entries
- [x] Date range filter, balance summary, printable ledger

## Module 6 — Payment Collection
- [x] Separate payment entry (Cash, Bank, Other, reference, notes)
- [x] Overpayment protection & automatic balance update
- [x] Immutable history, reversal mechanism, payment receipts & printing

## Module 7 — Inventory / Stock Management
- [x] Bags (1 Bori = 20 KG) primary display with KG secondary conversion
- [x] Opening stock, purchased, sold, adjustments, current stock
- [x] Immutable stock movement history & low-stock alerts

## Module 8 — Purchase Management
- [x] Purchase form (whole bags, supplier, Marka, price, paid/payable)
- [x] Atomic stock increase & WAC cost update
- [x] Purchase history, filters, details, printing

## Module 9 — Supplier Management
- [x] Add/edit supplier, search, profile
- [x] Supplier ledger, purchase payables, supplier payments, running balance

## Module 10 — Expense Management
- [x] Manageable expense categories
- [x] Add expenses, edit with audit tracking, safe reversal
- [x] Daily, monthly, category-wise expense reports

## Module 11 — Profit & Loss
- [x] Perpetual Weighted Average Cost (WAC) COGS calculation
- [x] Sales Revenue, COGS, Gross Profit, Expenses, Net Profit
- [x] Daily, monthly, custom date range P&L + Remaining Inventory Valuation

## Module 12 — Reports & Analytics
- [x] Weekly Marka-wise sales report (bags sold & revenue per Marka + totals)
- [x] Daily, monthly, custom sales; customer-wise; outstanding; payments; purchases; supplier balances; inventory & stock movements
- [x] Print & CSV export

## Module 13 — Invoices & Printing
- [x] Print-friendly Sales Invoice, Payment Receipt, Customer Ledger, Supplier Ledger, Reports

## Module 14 — Authentication & Security
- [x] Login, logout, protected routes, secure server-side access, Supabase RLS

## Module 15 — Testing & QA
- [x] Unit tests for Scenarios A–F & financial math (`vitest`)
- [x] Playwright E2E tests for core app shell & route smoke suite
- [x] `tsc --noEmit`, `npm run lint`, `npm run build` passing
- [x] Final documentation & user guide for owner
