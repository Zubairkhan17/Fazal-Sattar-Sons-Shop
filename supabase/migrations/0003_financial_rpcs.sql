-- ============================================================================
-- Fazal Sattar & Sons — Rice Business Management System
-- Migration 0003: Atomic Financial RPC Transactions (PL/pgSQL)
-- Ensures all multi-table financial operations commit or roll back atomically.
-- ============================================================================

-- 1. Create Customer (with optional opening balance recorded cleanly)
CREATE OR REPLACE FUNCTION public.create_customer_tx(
  p_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_address TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_customer_type TEXT DEFAULT 'wholesale',
  p_opening_balance NUMERIC DEFAULT 0
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_customer_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TRIM(COALESCE(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Customer name is required';
  END IF;
  IF COALESCE(p_opening_balance, 0) < 0 THEN
    RAISE EXCEPTION 'Opening balance cannot be negative';
  END IF;

  INSERT INTO public.customers (
    name, phone, address, notes, customer_type,
    opening_balance, outstanding_balance
  )
  VALUES (
    TRIM(p_name),
    NULLIF(TRIM(COALESCE(p_phone, '')), ''),
    NULLIF(TRIM(COALESCE(p_address, '')), ''),
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    COALESCE(p_customer_type, 'wholesale'),
    ROUND(COALESCE(p_opening_balance, 0), 2),
    ROUND(COALESCE(p_opening_balance, 0), 2)
  )
  RETURNING id INTO v_customer_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'CREATE_CUSTOMER', 'customer', v_customer_id, jsonb_build_object(
    'name', TRIM(p_name),
    'opening_balance', ROUND(COALESCE(p_opening_balance, 0), 2)
  ));

  RETURN v_customer_id;
END;
$$;

-- 2. Create Marka with Optional Opening Stock (and Opening Inventory Movement)
CREATE OR REPLACE FUNCTION public.create_marka_tx(
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_opening_stock_bags INTEGER DEFAULT 0,
  p_opening_cost_per_bag NUMERIC DEFAULT 0,
  p_low_stock_threshold INTEGER DEFAULT 20
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_marka_id UUID;
  v_bags INTEGER := COALESCE(p_opening_stock_bags, 0);
  v_cost NUMERIC := ROUND(COALESCE(p_opening_cost_per_bag, 0), 4);
  v_total_cost NUMERIC;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TRIM(COALESCE(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Marka name is required';
  END IF;
  IF v_bags < 0 OR v_cost < 0 THEN
    RAISE EXCEPTION 'Opening stock and cost must be zero or positive';
  END IF;

  v_total_cost := ROUND(v_bags * v_cost, 2);

  INSERT INTO public.rice_markas (
    name, description, opening_stock_bags, current_stock_bags,
    total_inventory_cost, avg_cost_per_bag, low_stock_threshold
  )
  VALUES (
    TRIM(p_name),
    NULLIF(TRIM(COALESCE(p_description, '')), ''),
    v_bags,
    v_bags,
    v_total_cost,
    CASE WHEN v_bags > 0 THEN ROUND(v_total_cost / v_bags, 4) ELSE 0 END,
    COALESCE(p_low_stock_threshold, 20)
  )
  RETURNING id INTO v_marka_id;

  IF v_bags > 0 THEN
    INSERT INTO public.inventory_movements (
      movement_date, marka_id, movement_type, bags_delta,
      balance_after_bags, unit_cost, total_cost_delta,
      reference_type, reference_id, reference_number, reason, created_by
    )
    VALUES (
      CURRENT_DATE, v_marka_id, 'opening', v_bags,
      v_bags, v_cost, v_total_cost,
      'marka_opening', v_marka_id, 'OPENING', 'Opening stock at Marka creation', auth.uid()
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'CREATE_MARKA', 'rice_marka', v_marka_id, jsonb_build_object(
    'name', TRIM(p_name),
    'opening_stock_bags', v_bags,
    'opening_cost_per_bag', v_cost
  ));

  RETURN v_marka_id;
END;
$$;

-- 3. Record Purchase (Atomic: purchase + item + WAC update + inventory movement + supplier balance + optional initial payment)
CREATE OR REPLACE FUNCTION public.record_purchase_tx(
  p_purchase_date DATE,
  p_supplier_id UUID,
  p_marka_id UUID,
  p_bags INTEGER,
  p_purchase_price_per_bag NUMERIC,
  p_amount_paid NUMERIC DEFAULT 0,
  p_payment_method TEXT DEFAULT 'cash',
  p_reference_number TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_purchase_id UUID;
  v_purchase_number TEXT;
  v_total_amount NUMERIC(14, 2);
  v_amount_paid NUMERIC(14, 2);
  v_remaining NUMERIC(14, 2);
  v_status TEXT;
  v_marka RECORD;
  v_new_stock INTEGER;
  v_new_total_cost NUMERIC(14, 2);
  v_new_avg_cost NUMERIC(14, 4);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_bags IS NULL OR p_bags <= 0 THEN
    RAISE EXCEPTION 'Purchase quantity must be a positive whole number of bags';
  END IF;
  IF p_purchase_price_per_bag IS NULL OR p_purchase_price_per_bag <= 0 THEN
    RAISE EXCEPTION 'Purchase price per bag must be greater than zero';
  END IF;

  v_total_amount := ROUND(p_bags * ROUND(p_purchase_price_per_bag, 2), 2);
  v_amount_paid := ROUND(COALESCE(p_amount_paid, 0), 2);

  IF v_amount_paid < 0 OR v_amount_paid > v_total_amount THEN
    RAISE EXCEPTION 'Amount paid (%) must be between 0 and total amount (%)', v_amount_paid, v_total_amount;
  END IF;

  v_remaining := v_total_amount - v_amount_paid;
  v_status := CASE
    WHEN v_remaining = 0 THEN 'paid'
    WHEN v_amount_paid > 0 THEN 'partially_paid'
    ELSE 'unpaid'
  END;

  -- Lock supplier and marka rows
  PERFORM 1 FROM public.suppliers WHERE id = p_supplier_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier not found';
  END IF;

  SELECT * INTO v_marka FROM public.rice_markas WHERE id = p_marka_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice Marka not found';
  END IF;

  INSERT INTO public.purchases (
    purchase_date, supplier_id, reference_number, total_amount,
    amount_paid, remaining_payable, payment_status, notes, created_by
  )
  VALUES (
    COALESCE(p_purchase_date, CURRENT_DATE),
    p_supplier_id,
    NULLIF(TRIM(COALESCE(p_reference_number, '')), ''),
    v_total_amount,
    v_amount_paid,
    v_remaining,
    v_status,
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING id, purchase_number INTO v_purchase_id, v_purchase_number;

  INSERT INTO public.purchase_items (
    purchase_id, marka_id, bags, kg_equivalent, purchase_price_per_bag, line_total
  )
  VALUES (
    v_purchase_id, p_marka_id, p_bags, p_bags * 20, ROUND(p_purchase_price_per_bag, 2), v_total_amount
  );

  -- Perpetual Weighted Average Cost update
  v_new_stock := v_marka.current_stock_bags + p_bags;
  v_new_total_cost := ROUND(v_marka.total_inventory_cost + v_total_amount, 2);
  v_new_avg_cost := ROUND(v_new_total_cost / v_new_stock, 4);

  UPDATE public.rice_markas
  SET current_stock_bags = v_new_stock,
      total_inventory_cost = v_new_total_cost,
      avg_cost_per_bag = v_new_avg_cost,
      updated_at = NOW()
  WHERE id = p_marka_id;

  INSERT INTO public.inventory_movements (
    movement_date, marka_id, movement_type, bags_delta,
    balance_after_bags, unit_cost, total_cost_delta,
    reference_type, reference_id, reference_number, reason, created_by
  )
  VALUES (
    COALESCE(p_purchase_date, CURRENT_DATE), p_marka_id, 'purchase', p_bags,
    v_new_stock, ROUND(p_purchase_price_per_bag, 4), v_total_amount,
    'purchase', v_purchase_id, v_purchase_number, 'Stock received via purchase', auth.uid()
  );

  -- Update supplier totals & outstanding payable
  UPDATE public.suppliers
  SET total_purchases_amount = total_purchases_amount + v_total_amount,
      total_payments_amount = total_payments_amount + v_amount_paid,
      outstanding_payable = outstanding_payable + v_remaining,
      updated_at = NOW()
  WHERE id = p_supplier_id;

  IF v_amount_paid > 0 THEN
    INSERT INTO public.supplier_payments (
      supplier_id, purchase_id, payment_date, amount, payment_method,
      reference_number, is_initial_purchase_payment, notes, created_by
    )
    VALUES (
      p_supplier_id, v_purchase_id, COALESCE(p_purchase_date, CURRENT_DATE),
      v_amount_paid, COALESCE(p_payment_method, 'cash'),
      v_purchase_number, TRUE, 'Initial payment at purchase', auth.uid()
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'RECORD_PURCHASE', 'purchase', v_purchase_id, jsonb_build_object(
    'purchase_number', v_purchase_number,
    'bags', p_bags,
    'total_amount', v_total_amount,
    'amount_paid', v_amount_paid
  ));

  RETURN v_purchase_id;
END;
$$;

-- 4. Record Sale (Atomic: stock check + sale + item + COGS + stock deduction + movement + customer balance + initial payment)
CREATE OR REPLACE FUNCTION public.record_sale_tx(
  p_sale_date DATE,
  p_customer_id UUID,
  p_marka_id UUID,
  p_bags INTEGER,
  p_price_per_bag NUMERIC,
  p_amount_received NUMERIC DEFAULT 0,
  p_sale_type TEXT DEFAULT 'wholesale',
  p_payment_method TEXT DEFAULT 'cash',
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale_id UUID;
  v_invoice_number TEXT;
  v_total_amount NUMERIC(14, 2);
  v_amount_received NUMERIC(14, 2);
  v_remaining NUMERIC(14, 2);
  v_status TEXT;
  v_marka RECORD;
  v_unit_cost NUMERIC(14, 4);
  v_cogs NUMERIC(14, 2);
  v_new_stock INTEGER;
  v_new_total_cost NUMERIC(14, 2);
  v_new_avg_cost NUMERIC(14, 4);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_bags IS NULL OR p_bags <= 0 THEN
    RAISE EXCEPTION 'Number of bags must be a positive whole number';
  END IF;
  IF p_price_per_bag IS NULL OR p_price_per_bag <= 0 THEN
    RAISE EXCEPTION 'Price per bag must be greater than zero';
  END IF;

  v_total_amount := ROUND(p_bags * ROUND(p_price_per_bag, 2), 2);
  v_amount_received := ROUND(COALESCE(p_amount_received, 0), 2);

  IF v_amount_received < 0 OR v_amount_received > v_total_amount THEN
    RAISE EXCEPTION 'Amount received (%) must be between 0 and total amount (%)', v_amount_received, v_total_amount;
  END IF;

  v_remaining := v_total_amount - v_amount_received;
  v_status := CASE
    WHEN v_remaining = 0 THEN 'paid'
    WHEN v_amount_received > 0 THEN 'partially_paid'
    ELSE 'unpaid'
  END;

  PERFORM 1 FROM public.customers WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  SELECT * INTO v_marka FROM public.rice_markas WHERE id = p_marka_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice Marka not found';
  END IF;
  IF NOT v_marka.is_active THEN
    RAISE EXCEPTION 'Selected Rice Marka (%) is currently disabled', v_marka.name;
  END IF;
  IF p_bags > v_marka.current_stock_bags THEN
    RAISE EXCEPTION 'Insufficient stock for %: requested % bags, only % available',
      v_marka.name, p_bags, v_marka.current_stock_bags;
  END IF;

  -- Perpetual WAC COGS calculation
  v_unit_cost := CASE
    WHEN v_marka.current_stock_bags > 0 THEN ROUND(v_marka.total_inventory_cost / v_marka.current_stock_bags, 4)
    ELSE 0
  END;
  v_cogs := ROUND(p_bags * v_unit_cost, 2);
  IF v_cogs > v_marka.total_inventory_cost THEN
    v_cogs := v_marka.total_inventory_cost;
  END IF;

  v_new_stock := v_marka.current_stock_bags - p_bags;
  v_new_total_cost := CASE
    WHEN v_new_stock = 0 THEN 0
    ELSE GREATEST(0, ROUND(v_marka.total_inventory_cost - v_cogs, 2))
  END;
  v_new_avg_cost := CASE
    WHEN v_new_stock > 0 THEN ROUND(v_new_total_cost / v_new_stock, 4)
    ELSE 0
  END;

  INSERT INTO public.sales (
    sale_date, customer_id, sale_type, total_amount,
    amount_received, remaining_balance, payment_status, notes, created_by
  )
  VALUES (
    COALESCE(p_sale_date, CURRENT_DATE),
    p_customer_id,
    COALESCE(p_sale_type, 'wholesale'),
    v_total_amount,
    v_amount_received,
    v_remaining,
    v_status,
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING id, invoice_number INTO v_sale_id, v_invoice_number;

  INSERT INTO public.sale_items (
    sale_id, marka_id, bags, kg_equivalent, price_per_bag,
    line_total, unit_cost_at_sale, cost_of_goods_sold
  )
  VALUES (
    v_sale_id, p_marka_id, p_bags, p_bags * 20, ROUND(p_price_per_bag, 2),
    v_total_amount, v_unit_cost, v_cogs
  );

  UPDATE public.rice_markas
  SET current_stock_bags = v_new_stock,
      total_inventory_cost = v_new_total_cost,
      avg_cost_per_bag = v_new_avg_cost,
      updated_at = NOW()
  WHERE id = p_marka_id;

  INSERT INTO public.inventory_movements (
    movement_date, marka_id, movement_type, bags_delta,
    balance_after_bags, unit_cost, total_cost_delta,
    reference_type, reference_id, reference_number, reason, created_by
  )
  VALUES (
    COALESCE(p_sale_date, CURRENT_DATE), p_marka_id, 'sale', -p_bags,
    v_new_stock, v_unit_cost, -v_cogs,
    'sale', v_sale_id, v_invoice_number, 'Stock sold via invoice ' || v_invoice_number, auth.uid()
  );

  UPDATE public.customers
  SET total_purchases_amount = total_purchases_amount + v_total_amount,
      total_payments_amount = total_payments_amount + v_amount_received,
      outstanding_balance = outstanding_balance + v_remaining,
      updated_at = NOW()
  WHERE id = p_customer_id;

  IF v_amount_received > 0 THEN
    INSERT INTO public.customer_payments (
      customer_id, sale_id, payment_date, amount, payment_method,
      reference_number, is_initial_sale_payment, notes, created_by
    )
    VALUES (
      p_customer_id, v_sale_id, COALESCE(p_sale_date, CURRENT_DATE),
      v_amount_received, COALESCE(p_payment_method, 'cash'),
      v_invoice_number, TRUE, 'Initial payment on invoice ' || v_invoice_number, auth.uid()
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'RECORD_SALE', 'sale', v_sale_id, jsonb_build_object(
    'invoice_number', v_invoice_number,
    'bags', p_bags,
    'total_amount', v_total_amount,
    'amount_received', v_amount_received,
    'cogs', v_cogs
  ));

  RETURN v_sale_id;
END;
$$;

-- 5. Record Separate Customer Payment (Overpayment guarded)
CREATE OR REPLACE FUNCTION public.record_customer_payment_tx(
  p_customer_id UUID,
  p_payment_date DATE,
  p_amount NUMERIC,
  p_payment_method TEXT DEFAULT 'cash',
  p_reference_number TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_customer RECORD;
  v_payment_id UUID;
  v_receipt_number TEXT;
  v_amount NUMERIC(14, 2) := ROUND(COALESCE(p_amount, 0), 2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  IF v_amount > v_customer.outstanding_balance THEN
    RAISE EXCEPTION 'Payment amount (Rs. %) exceeds customer outstanding balance (Rs. %)',
      v_amount, v_customer.outstanding_balance;
  END IF;

  INSERT INTO public.customer_payments (
    customer_id, payment_date, amount, payment_method,
    reference_number, is_initial_sale_payment, notes, created_by
  )
  VALUES (
    p_customer_id,
    COALESCE(p_payment_date, CURRENT_DATE),
    v_amount,
    COALESCE(p_payment_method, 'cash'),
    NULLIF(TRIM(COALESCE(p_reference_number, '')), ''),
    FALSE,
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING id, receipt_number INTO v_payment_id, v_receipt_number;

  UPDATE public.customers
  SET total_payments_amount = total_payments_amount + v_amount,
      outstanding_balance = outstanding_balance - v_amount,
      updated_at = NOW()
  WHERE id = p_customer_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'RECORD_CUSTOMER_PAYMENT', 'customer_payment', v_payment_id, jsonb_build_object(
    'receipt_number', v_receipt_number,
    'customer_id', p_customer_id,
    'amount', v_amount
  ));

  RETURN v_payment_id;
END;
$$;

-- 6. Record Separate Supplier Payment (Overpayment guarded)
CREATE OR REPLACE FUNCTION public.record_supplier_payment_tx(
  p_supplier_id UUID,
  p_payment_date DATE,
  p_amount NUMERIC,
  p_payment_method TEXT DEFAULT 'cash',
  p_reference_number TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_supplier RECORD;
  v_payment_id UUID;
  v_payment_number TEXT;
  v_amount NUMERIC(14, 2) := ROUND(COALESCE(p_amount, 0), 2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero';
  END IF;

  SELECT * INTO v_supplier FROM public.suppliers WHERE id = p_supplier_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier not found';
  END IF;

  IF v_amount > v_supplier.outstanding_payable THEN
    RAISE EXCEPTION 'Payment amount (Rs. %) exceeds outstanding supplier payable (Rs. %)',
      v_amount, v_supplier.outstanding_payable;
  END IF;

  INSERT INTO public.supplier_payments (
    supplier_id, payment_date, amount, payment_method,
    reference_number, is_initial_purchase_payment, notes, created_by
  )
  VALUES (
    p_supplier_id,
    COALESCE(p_payment_date, CURRENT_DATE),
    v_amount,
    COALESCE(p_payment_method, 'cash'),
    NULLIF(TRIM(COALESCE(p_reference_number, '')), ''),
    FALSE,
    NULLIF(TRIM(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING id, payment_number INTO v_payment_id, v_payment_number;

  UPDATE public.suppliers
  SET total_payments_amount = total_payments_amount + v_amount,
      outstanding_payable = outstanding_payable - v_amount,
      updated_at = NOW()
  WHERE id = p_supplier_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data)
  VALUES (auth.uid(), 'RECORD_SUPPLIER_PAYMENT', 'supplier_payment', v_payment_id, jsonb_build_object(
    'payment_number', v_payment_number,
    'supplier_id', p_supplier_id,
    'amount', v_amount
  ));

  RETURN v_payment_id;
END;
$$;

-- 7. Record Stock Adjustment (Atomic: updates stock + WAC + movement + adjustment + audit)
CREATE OR REPLACE FUNCTION public.record_stock_adjustment_tx(
  p_marka_id UUID,
  p_adjustment_date DATE,
  p_direction TEXT,
  p_bags INTEGER,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_reason TEXT DEFAULT '',
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_marka RECORD;
  v_adj_id UUID;
  v_adj_number TEXT;
  v_unit_cost NUMERIC(14, 4);
  v_cost_impact NUMERIC(14, 2);
  v_new_stock INTEGER;
  v_new_total_cost NUMERIC(14, 2);
  v_new_avg_cost NUMERIC(14, 4);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_bags IS NULL OR p_bags <= 0 THEN
    RAISE EXCEPTION 'Adjustment bags must be a positive whole number';
  END IF;
  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Adjustment reason is required';
  END IF;
  IF p_direction NOT IN ('in', 'out') THEN
    RAISE EXCEPTION 'Direction must be in or out';
  END IF;

  SELECT * INTO v_marka FROM public.rice_markas WHERE id = p_marka_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice Marka not found';
  END IF;

  IF p_direction = 'out' THEN
    IF p_bags > v_marka.current_stock_bags THEN
      RAISE EXCEPTION 'Cannot deduct % bags from % (only % in stock)',
        p_bags, v_marka.name, v_marka.current_stock_bags;
    END IF;
    v_unit_cost := CASE
      WHEN v_marka.current_stock_bags > 0 THEN ROUND(v_marka.total_inventory_cost / v_marka.current_stock_bags, 4)
      ELSE 0
    END;
    v_cost_impact := -ROUND(p_bags * v_unit_cost, 2);
    v_new_stock := v_marka.current_stock_bags - p_bags;
    v_new_total_cost := CASE
      WHEN v_new_stock = 0 THEN 0
      ELSE GREATEST(0, ROUND(v_marka.total_inventory_cost + v_cost_impact, 2))
    END;
  ELSE
    v_unit_cost := ROUND(COALESCE(p_unit_cost, v_marka.avg_cost_per_bag, 0), 4);
    IF v_unit_cost < 0 THEN
      RAISE EXCEPTION 'Unit cost cannot be negative';
    END IF;
    v_cost_impact := ROUND(p_bags * v_unit_cost, 2);
    v_new_stock := v_marka.current_stock_bags + p_bags;
    v_new_total_cost := ROUND(v_marka.total_inventory_cost + v_cost_impact, 2);
  END IF;

  v_new_avg_cost := CASE
    WHEN v_new_stock > 0 THEN ROUND(v_new_total_cost / v_new_stock, 4)
    ELSE 0
  END;

  INSERT INTO public.stock_adjustments (
    adjustment_date, marka_id, direction, bags, unit_cost, total_cost_impact, reason, notes, created_by
  )
  VALUES (
    COALESCE(p_adjustment_date, CURRENT_DATE), p_marka_id, p_direction,
    p_bags, v_unit_cost, v_cost_impact, TRIM(p_reason), NULLIF(TRIM(COALESCE(p_notes, '')), ''), auth.uid()
  )
  RETURNING id, adjustment_number INTO v_adj_id, v_adj_number;

  UPDATE public.rice_markas
  SET current_stock_bags = v_new_stock,
      total_inventory_cost = v_new_total_cost,
      avg_cost_per_bag = v_new_avg_cost,
      updated_at = NOW()
  WHERE id = p_marka_id;

  INSERT INTO public.inventory_movements (
    movement_date, marka_id, movement_type,
    bags_delta, balance_after_bags, unit_cost, total_cost_delta,
    reference_type, reference_id, reference_number, reason, created_by
  )
  VALUES (
    COALESCE(p_adjustment_date, CURRENT_DATE),
    p_marka_id,
    CASE WHEN p_direction = 'in' THEN 'adjustment_in' ELSE 'adjustment_out' END,
    CASE WHEN p_direction = 'in' THEN p_bags ELSE -p_bags END,
    v_new_stock,
    v_unit_cost,
    v_cost_impact,
    'stock_adjustment',
    v_adj_id,
    v_adj_number,
    TRIM(p_reason),
    auth.uid()
  );

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, new_data, reason)
  VALUES (auth.uid(), 'STOCK_ADJUSTMENT', 'stock_adjustment', v_adj_id, jsonb_build_object(
    'adjustment_number', v_adj_number,
    'direction', p_direction,
    'bags', p_bags,
    'total_cost_impact', v_cost_impact
  ), TRIM(p_reason));

  RETURN v_adj_id;
END;
$$;
