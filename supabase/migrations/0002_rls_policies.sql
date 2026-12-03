-- ============================================================================
-- Fazal Sattar & Sons — Rice Business Management System
-- Migration 0002: Row Level Security (RLS) Policies
-- Requires authenticated Supabase users for all business data; zero anon access.
-- ============================================================================

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'business_settings',
      'profiles',
      'rice_markas',
      'customers',
      'suppliers',
      'sales',
      'sale_items',
      'customer_payments',
      'purchases',
      'purchase_items',
      'supplier_payments',
      'expense_categories',
      'expenses',
      'inventory_movements',
      'stock_adjustments',
      'audit_logs'
    ])
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END;
$$;

-- Profiles: users can view & update their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Business settings, Markas, Customers, Suppliers, Expense Categories, Expenses
CREATE POLICY "auth_all_business_settings" ON public.business_settings
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_all_rice_markas" ON public.rice_markas
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_all_customers" ON public.customers
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_all_suppliers" ON public.suppliers
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_all_expense_categories" ON public.expense_categories
  FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_expenses" ON public.expenses
  FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_expenses" ON public.expenses
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_expenses" ON public.expenses
  FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);

-- Sales, Purchases, Payments: SELECT + INSERT + controlled status updates via RPCs (no DELETE)
CREATE POLICY "auth_select_sales" ON public.sales FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_sales" ON public.sales FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_sale_items" ON public.sale_items FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_sale_items" ON public.sale_items FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_customer_payments" ON public.customer_payments FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_customer_payments" ON public.customer_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_customer_payments" ON public.customer_payments FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_purchases" ON public.purchases FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_purchases" ON public.purchases FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_purchases" ON public.purchases FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_purchase_items" ON public.purchase_items FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_purchase_items" ON public.purchase_items FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_supplier_payments" ON public.supplier_payments FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_supplier_payments" ON public.supplier_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "auth_update_supplier_payments" ON public.supplier_payments FOR UPDATE TO authenticated USING (auth.uid() IS NOT NULL);

-- Strictly append-only tables: inventory_movements, stock_adjustments, audit_logs (SELECT + INSERT only)
CREATE POLICY "auth_select_inventory_movements" ON public.inventory_movements FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_inventory_movements" ON public.inventory_movements FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_stock_adjustments" ON public.stock_adjustments FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_stock_adjustments" ON public.stock_adjustments FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "auth_select_audit_logs" ON public.audit_logs FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "auth_insert_audit_logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
