-- ============================================================================
-- Fazal Sattar & Sons — Rice Business Management System
-- Migration 0005: Immutable Financial Reversal RPCs (Void Sale / Reverse Payment / Reverse Expense)
-- ============================================================================

-- 1. Void a completed sale (restores stock + reverses customer balance + reverses initial payment if any)
CREATE OR REPLACE FUNCTION public.void_sale_tx(
  p_sale_id UUID,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale RECORD;
  v_item RECORD;
  v_marka RECORD;
  v_new_stock INTEGER;
  v_new_total_cost NUMERIC(14, 2);
  v_new_avg_cost NUMERIC(14, 4);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'A void reason is required';
  END IF;

  SELECT * INTO v_sale FROM public.sales WHERE id = p_sale_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found';
  END IF;
  IF v_sale.status = 'voided' THEN
    RAISE EXCEPTION 'Sale % is already voided', v_sale.invoice_number;
  END IF;

  -- Lock customer
  PERFORM 1 FROM public.customers WHERE id = v_sale.customer_id FOR UPDATE;

  -- Restore stock for each sale item
  FOR v_item IN SELECT * FROM public.sale_items WHERE sale_id = p_sale_id LOOP
    SELECT * INTO v_marka FROM public.rice_markas WHERE id = v_item.marka_id FOR UPDATE;
    v_new_stock := v_marka.current_stock_bags + v_item.bags;
    v_new_total_cost := ROUND(v_marka.total_inventory_cost + v_item.cost_of_goods_sold, 2);
    v_new_avg_cost := CASE WHEN v_new_stock > 0 THEN ROUND(v_new_total_cost / v_new_stock, 4) ELSE 0 END;

    UPDATE public.rice_markas
    SET current_stock_bags = v_new_stock,
        total_inventory_cost = v_new_total_cost,
        avg_cost_per_bag = v_new_avg_cost,
        updated_at = NOW()
    WHERE id = v_item.marka_id;

    INSERT INTO public.inventory_movements (
      movement_date, marka_id, movement_type, bags_delta,
      balance_after_bags, unit_cost, total_cost_delta,
      reference_type, reference_id, reference_number, reason, created_by
    )
    VALUES (
      CURRENT_DATE, v_item.marka_id, 'sale_void_in', v_item.bags,
      v_new_stock, v_item.unit_cost_at_sale, v_item.cost_of_goods_sold,
      'sale_void', p_sale_id, v_sale.invoice_number, 'Voided sale: ' || TRIM(p_reason), auth.uid()
    );
  END LOOP;

  -- Mark initial sale payment (if any) as reversed
  UPDATE public.customer_payments
  SET status = 'reversed',
      reversal_reason = 'Parent sale voided: ' || TRIM(p_reason)
  WHERE sale_id = p_sale_id AND is_initial_sale_payment = TRUE AND status = 'completed';

  -- Restore customer totals safely
  UPDATE public.customers
  SET total_purchases_amount = GREATEST(0, total_purchases_amount - v_sale.total_amount),
      total_payments_amount = GREATEST(0, total_payments_amount - v_sale.amount_received),
      outstanding_balance = GREATEST(0, outstanding_balance - v_sale.remaining_balance),
      updated_at = NOW()
  WHERE id = v_sale.customer_id;

  UPDATE public.sales
  SET status = 'voided',
      void_reason = TRIM(p_reason),
      voided_at = NOW()
  WHERE id = p_sale_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, old_data)
  VALUES (auth.uid(), 'VOID_SALE', 'sale', p_sale_id, TRIM(p_reason), jsonb_build_object(
    'invoice_number', v_sale.invoice_number,
    'total_amount', v_sale.total_amount,
    'amount_received', v_sale.amount_received
  ));
END;
$$;

-- 2. Reverse a standalone customer payment (preserves original row, updates customer balance)
CREATE OR REPLACE FUNCTION public.reverse_customer_payment_tx(
  p_payment_id UUID,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_payment RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Reversal reason is required';
  END IF;

  SELECT * INTO v_payment FROM public.customer_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;
  IF v_payment.status = 'reversed' THEN
    RAISE EXCEPTION 'Payment % is already reversed', v_payment.receipt_number;
  END IF;
  IF v_payment.is_initial_sale_payment THEN
    RAISE EXCEPTION 'Initial sale payment cannot be reversed separately; void the invoice instead';
  END IF;

  PERFORM 1 FROM public.customers WHERE id = v_payment.customer_id FOR UPDATE;

  UPDATE public.customer_payments
  SET status = 'reversed',
      reversal_reason = TRIM(p_reason)
  WHERE id = p_payment_id;

  UPDATE public.customers
  SET total_payments_amount = GREATEST(0, total_payments_amount - v_payment.amount),
      outstanding_balance = outstanding_balance + v_payment.amount,
      updated_at = NOW()
  WHERE id = v_payment.customer_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, old_data)
  VALUES (auth.uid(), 'REVERSE_CUSTOMER_PAYMENT', 'customer_payment', p_payment_id, TRIM(p_reason), jsonb_build_object(
    'receipt_number', v_payment.receipt_number,
    'amount', v_payment.amount
  ));
END;
$$;

-- 3. Reverse a standalone supplier payment
CREATE OR REPLACE FUNCTION public.reverse_supplier_payment_tx(
  p_payment_id UUID,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_payment RECORD;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TRIM(COALESCE(p_reason, '')) = '' THEN
    RAISE EXCEPTION 'Reversal reason is required';
  END IF;

  SELECT * INTO v_payment FROM public.supplier_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier payment not found';
  END IF;
  IF v_payment.status = 'reversed' THEN
    RAISE EXCEPTION 'Payment % is already reversed', v_payment.payment_number;
  END IF;
  IF v_payment.is_initial_purchase_payment THEN
    RAISE EXCEPTION 'Initial purchase payment cannot be reversed separately';
  END IF;

  PERFORM 1 FROM public.suppliers WHERE id = v_payment.supplier_id FOR UPDATE;

  UPDATE public.supplier_payments
  SET status = 'reversed',
      reversal_reason = TRIM(p_reason)
  WHERE id = p_payment_id;

  UPDATE public.suppliers
  SET total_payments_amount = GREATEST(0, total_payments_amount - v_payment.amount),
      outstanding_payable = outstanding_payable + v_payment.amount,
      updated_at = NOW()
  WHERE id = v_payment.supplier_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, reason, old_data)
  VALUES (auth.uid(), 'REVERSE_SUPPLIER_PAYMENT', 'supplier_payment', p_payment_id, TRIM(p_reason), jsonb_build_object(
    'payment_number', v_payment.payment_number,
    'amount', v_payment.amount
  ));
END;
$$;
