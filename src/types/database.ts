export type CustomerType = "wholesale" | "retail" | "other";
export type SaleType = "wholesale" | "retail";
export type PaymentMethod = "cash" | "bank" | "other";
export type PaymentStatus = "paid" | "partially_paid" | "unpaid";

export interface BusinessSettings {
  id: string;
  business_name: string;
  tagline: string | null;
  phone: string | null;
  address: string | null;
  kg_per_bag: number;
  default_low_stock_threshold: number;
  updated_at: string;
}

export interface RiceMarka {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  opening_stock_bags: number;
  current_stock_bags: number;
  total_inventory_cost: number;
  avg_cost_per_bag: number;
  low_stock_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  customer_code: string;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  customer_type: CustomerType;
  opening_balance: number;
  outstanding_balance: number;
  total_purchases_amount: number;
  total_payments_amount: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  supplier_code: string;
  name: string;
  phone: string | null;
  address: string | null;
  business_info: string | null;
  notes: string | null;
  opening_payable: number;
  outstanding_payable: number;
  total_purchases_amount: number;
  total_payments_amount: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  marka_id: string;
  bags: number;
  kg_equivalent: number;
  price_per_bag: number;
  line_total: number;
  unit_cost_at_sale: number;
  cost_of_goods_sold: number;
  rice_markas?: { name: string } | null;
}

export interface Sale {
  id: string;
  invoice_number: string;
  sale_date: string;
  customer_id: string;
  sale_type: SaleType;
  total_amount: number;
  amount_received: number;
  remaining_balance: number;
  payment_status: PaymentStatus;
  status: "completed" | "voided";
  void_reason: string | null;
  notes: string | null;
  created_at: string;
  customers?: { name: string; customer_code: string; phone: string | null } | null;
  sale_items?: SaleItem[];
}

export interface CustomerPayment {
  id: string;
  receipt_number: string;
  customer_id: string;
  sale_id: string | null;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  is_initial_sale_payment: boolean;
  status: "completed" | "reversed";
  reversal_reason: string | null;
  notes: string | null;
  created_at: string;
  customers?: { name: string; customer_code: string; outstanding_balance?: number } | null;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  marka_id: string;
  bags: number;
  kg_equivalent: number;
  purchase_price_per_bag: number;
  line_total: number;
  rice_markas?: { name: string } | null;
}

export interface Purchase {
  id: string;
  purchase_number: string;
  purchase_date: string;
  supplier_id: string;
  reference_number: string | null;
  total_amount: number;
  amount_paid: number;
  remaining_payable: number;
  payment_status: PaymentStatus;
  status: "completed" | "voided";
  notes: string | null;
  created_at: string;
  suppliers?: { name: string; supplier_code: string } | null;
  purchase_items?: PurchaseItem[];
}

export interface SupplierPayment {
  id: string;
  payment_number: string;
  supplier_id: string;
  purchase_id: string | null;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  is_initial_purchase_payment: boolean;
  status: "completed" | "reversed";
  reversal_reason: string | null;
  notes: string | null;
  created_at: string;
  suppliers?: { name: string; supplier_code: string } | null;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Expense {
  id: string;
  expense_date: string;
  category_id: string;
  amount: number;
  description: string;
  payment_method: PaymentMethod;
  notes: string | null;
  status: "active" | "reversed";
  reversal_reason: string | null;
  created_at: string;
  expense_categories?: { name: string } | null;
}

export interface InventoryMovement {
  id: string;
  movement_date: string;
  marka_id: string;
  movement_type:
    | "opening"
    | "purchase"
    | "sale"
    | "adjustment_in"
    | "adjustment_out"
    | "sale_void_in"
    | "purchase_void_out";
  bags_delta: number;
  balance_after_bags: number;
  unit_cost: number;
  total_cost_delta: number;
  reference_type: string | null;
  reference_id: string | null;
  reference_number: string | null;
  reason: string | null;
  created_at: string;
  rice_markas?: { name: string } | null;
}
