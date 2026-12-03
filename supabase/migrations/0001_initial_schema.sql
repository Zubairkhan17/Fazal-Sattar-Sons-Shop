-- ============================================================================
-- Fazal Sattar & Sons — Rice Business Management System
-- Migration 0001: Core Normalized Database Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Sequence counters for human-readable unique business numbers
CREATE SEQUENCE IF NOT EXISTS seq_customer_code START 1;
CREATE SEQUENCE IF NOT EXISTS seq_supplier_code START 1;
CREATE SEQUENCE IF NOT EXISTS seq_sale_invoice START 1;
CREATE SEQUENCE IF NOT EXISTS seq_customer_receipt START 1;
CREATE SEQUENCE IF NOT EXISTS seq_purchase_number START 1;
CREATE SEQUENCE IF NOT EXISTS seq_supplier_payment START 1;
CREATE SEQUENCE IF NOT EXISTS seq_stock_adjustment START 1;

-- 1. Business Settings
CREATE TABLE IF NOT EXISTS public.business_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL DEFAULT 'Fazal Sattar & Sons',
  tagline TEXT DEFAULT 'Wholesale & Retail Rice Merchants',
  phone TEXT,
  address TEXT,
  kg_per_bag INTEGER NOT NULL DEFAULT 20 CHECK (kg_per_bag = 20),
  default_low_stock_threshold INTEGER NOT NULL DEFAULT 20 CHECK (default_low_stock_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Profiles (linked 1-to-1 with Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'staff')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Rice Markas (Varieties) — each Marka tracks its own inventory & WAC cost
CREATE TABLE IF NOT EXISTS public.rice_markas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  opening_stock_bags INTEGER NOT NULL DEFAULT 0 CHECK (opening_stock_bags >= 0),
  current_stock_bags INTEGER NOT NULL DEFAULT 0 CHECK (current_stock_bags >= 0),
  total_inventory_cost NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_inventory_cost >= 0),
  avg_cost_per_bag NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (avg_cost_per_bag >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 20 CHECK (low_stock_threshold >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Customers (phone is optional; identifiable via customer_code + name)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_code TEXT NOT NULL UNIQUE DEFAULT ('CUST-' || LPAD(nextval('seq_customer_code')::TEXT, 4, '0')),
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  notes TEXT,
  customer_type TEXT NOT NULL DEFAULT 'wholesale' CHECK (customer_type IN ('wholesale', 'retail', 'other')),
  opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (opening_balance >= 0),
  outstanding_balance NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (outstanding_balance >= 0),
  total_purchases_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_purchases_amount >= 0),
  total_payments_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_payments_amount >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON public.customers (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone) WHERE phone IS NOT NULL;

-- 5. Suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_code TEXT NOT NULL UNIQUE DEFAULT ('SUP-' || LPAD(nextval('seq_supplier_code')::TEXT, 4, '0')),
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  business_info TEXT,
  notes TEXT,
  opening_payable NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (opening_payable >= 0),
  outstanding_payable NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (outstanding_payable >= 0),
  total_purchases_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_purchases_amount >= 0),
  total_payments_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (total_payments_amount >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_name_lower ON public.suppliers (LOWER(name));

-- 6. Sales & Sale Items
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE DEFAULT ('INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('seq_sale_invoice')::TEXT, 5, '0')),
  sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  sale_type TEXT NOT NULL DEFAULT 'wholesale' CHECK (sale_type IN ('wholesale', 'retail')),
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  amount_received NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_received >= 0),
  remaining_balance NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (remaining_balance >= 0),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('paid', 'partially_paid', 'unpaid')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'voided')),
  void_reason TEXT,
  voided_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_sale_amounts CHECK (amount_received <= total_amount AND remaining_balance = total_amount - amount_received)
);

CREATE INDEX IF NOT EXISTS idx_sales_date ON public.sales (sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON public.sales (customer_id, sale_date DESC);

CREATE TABLE IF NOT EXISTS public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE RESTRICT,
  marka_id UUID NOT NULL REFERENCES public.rice_markas(id) ON DELETE RESTRICT,
  bags INTEGER NOT NULL CHECK (bags > 0),
  kg_equivalent INTEGER NOT NULL CHECK (kg_equivalent = bags * 20),
  price_per_bag NUMERIC(14, 2) NOT NULL CHECK (price_per_bag > 0),
  line_total NUMERIC(14, 2) NOT NULL CHECK (line_total = bags * price_per_bag),
  unit_cost_at_sale NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (unit_cost_at_sale >= 0),
  cost_of_goods_sold NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (cost_of_goods_sold >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON public.sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_marka ON public.sale_items (marka_id);

-- 7. Customer Payments (Immutable Ledger History)
CREATE TABLE IF NOT EXISTS public.customer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT NOT NULL UNIQUE DEFAULT ('RCP-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('seq_customer_receipt')::TEXT, 5, '0')),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  sale_id UUID REFERENCES public.sales(id) ON DELETE RESTRICT,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'bank', 'other')),
  reference_number TEXT,
  is_initial_sale_payment BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
  reversed_payment_id UUID REFERENCES public.customer_payments(id),
  reversal_reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_payments_customer ON public.customer_payments (customer_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_customer_payments_date ON public.customer_payments (payment_date DESC);

-- 8. Purchases & Purchase Items
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_number TEXT NOT NULL UNIQUE DEFAULT ('PUR-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('seq_purchase_number')::TEXT, 5, '0')),
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  reference_number TEXT,
  total_amount NUMERIC(14, 2) NOT NULL CHECK (total_amount > 0),
  amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  remaining_payable NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (remaining_payable >= 0),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('paid', 'partially_paid', 'unpaid')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'voided')),
  void_reason TEXT,
  voided_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_purchase_amounts CHECK (amount_paid <= total_amount AND remaining_payable = total_amount - amount_paid)
);

CREATE INDEX IF NOT EXISTS idx_purchases_date ON public.purchases (purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON public.purchases (supplier_id, purchase_date DESC);

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE RESTRICT,
  marka_id UUID NOT NULL REFERENCES public.rice_markas(id) ON DELETE RESTRICT,
  bags INTEGER NOT NULL CHECK (bags > 0),
  kg_equivalent INTEGER NOT NULL CHECK (kg_equivalent = bags * 20),
  purchase_price_per_bag NUMERIC(14, 2) NOT NULL CHECK (purchase_price_per_bag > 0),
  line_total NUMERIC(14, 2) NOT NULL CHECK (line_total = bags * purchase_price_per_bag),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON public.purchase_items (purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_marka ON public.purchase_items (marka_id);

-- 9. Supplier Payments
CREATE TABLE IF NOT EXISTS public.supplier_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number TEXT NOT NULL UNIQUE DEFAULT ('SPY-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('seq_supplier_payment')::TEXT, 5, '0')),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  purchase_id UUID REFERENCES public.purchases(id) ON DELETE RESTRICT,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'bank', 'other')),
  reference_number TEXT,
  is_initial_purchase_payment BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
  reversal_reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_supplier_payments_supplier ON public.supplier_payments (supplier_id, payment_date DESC);

-- 10. Expense Categories & Expenses
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  description TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'bank', 'other')),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reversed')),
  reversal_reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses (expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON public.expenses (category_id);

-- 11. Inventory Movements & Stock Adjustments (Immutable Stock History)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  marka_id UUID NOT NULL REFERENCES public.rice_markas(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN (
      'opening',
      'purchase',
      'sale',
      'adjustment_in',
      'adjustment_out',
      'sale_void_in',
      'purchase_void_out'
    )
  ),
  bags_delta INTEGER NOT NULL CHECK (bags_delta <> 0),
  balance_after_bags INTEGER NOT NULL CHECK (balance_after_bags >= 0),
  unit_cost NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  total_cost_delta NUMERIC(14, 2) NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id UUID,
  reference_number TEXT,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_movements_marka_date ON public.inventory_movements (marka_id, movement_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.stock_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_number TEXT NOT NULL UNIQUE DEFAULT ('ADJ-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(nextval('seq_stock_adjustment')::TEXT, 5, '0')),
  adjustment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  marka_id UUID NOT NULL REFERENCES public.rice_markas(id) ON DELETE RESTRICT,
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  bags INTEGER NOT NULL CHECK (bags > 0),
  unit_cost NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  total_cost_impact NUMERIC(14, 2) NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Audit Logs (Append-only)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_data JSONB,
  new_data JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, created_at DESC);

-- Trigger to auto-create profile when a new Supabase auth user signs up / is created
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email, 'Owner'),
    'owner'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
