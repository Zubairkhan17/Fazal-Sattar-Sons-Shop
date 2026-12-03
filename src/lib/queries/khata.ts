import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { buildRunningLedger, type BuiltLedger, type LedgerEntryInput } from "@/lib/ledger";
import type {
  BusinessSettings,
  Customer,
  CustomerPayment,
  Sale,
} from "@/types/database";

export interface CustomerKhataData {
  customer: Customer | null;
  ledger: BuiltLedger;
  settings: BusinessSettings | null;
}

export async function getCustomerLedgerData(
  customerId: string,
  fromDate?: string,
  toDate?: string
): Promise<CustomerKhataData> {
  const emptyLedger = buildRunningLedger({ openingBalance: 0, entries: [] });
  if (!isSupabaseServerConfigured() || !customerId) {
    return { customer: null, ledger: emptyLedger, settings: null };
  }

  const supabase = await createClient();

  const [customerRes, salesRes, paymentsRes, settingsRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", customerId).maybeSingle(),
    supabase
      .from("sales")
      .select("*, sale_items(bags, price_per_bag, rice_markas(name))")
      .eq("customer_id", customerId)
      .eq("status", "completed"),
    supabase
      .from("customer_payments")
      .select("*")
      .eq("customer_id", customerId)
      .eq("status", "completed"),
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (customerRes.error) throw new Error(customerRes.error.message);
  const customer = (customerRes.data as Customer | null) ?? null;
  if (!customer) {
    return {
      customer: null,
      ledger: emptyLedger,
      settings: (settingsRes.data as BusinessSettings | null) ?? null,
    };
  }

  const entries: LedgerEntryInput[] = [];

  for (const s of (salesRes.data ?? []) as Sale[]) {
    const item = s.sale_items?.[0];
    const itemSummary = item
      ? `${item.bags} bags ${item.rice_markas?.name ?? ""} @ Rs. ${item.price_per_bag}`
      : "Rice sale";
    entries.push({
      id: `sale-${s.id}`,
      date: s.sale_date,
      createdAt: s.created_at,
      type: "sale",
      referenceNumber: s.invoice_number,
      description: `Sale (${s.sale_type}) — ${itemSummary}`,
      debit: Number(s.total_amount),
      credit: 0,
      href: `/sales/${s.id}`,
    });
  }

  for (const p of (paymentsRes.data ?? []) as CustomerPayment[]) {
    entries.push({
      id: `pay-${p.id}`,
      date: p.payment_date,
      createdAt: p.created_at,
      type: "payment",
      referenceNumber: p.receipt_number,
      description: p.is_initial_sale_payment
        ? `Initial payment (${p.payment_method})${p.reference_number ? ` • ${p.reference_number}` : ""}`
        : `Payment received (${p.payment_method})${p.notes ? ` — ${p.notes}` : ""}`,
      debit: 0,
      credit: Number(p.amount),
      href: `/payments/${p.id}`,
    });
  }

  const ledger = buildRunningLedger({
    openingBalance: Number(customer.opening_balance ?? 0),
    entries,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  });

  return {
    customer,
    ledger,
    settings: (settingsRes.data as BusinessSettings | null) ?? null,
  };
}

export async function getCustomerPayments(): Promise<CustomerPayment[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_payments")
    .select("*, customers(name, customer_code, outstanding_balance)")
    .order("payment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(400);

  if (error) throw new Error(error.message);
  return (data ?? []) as CustomerPayment[];
}

export interface PaymentReceiptData {
  payment: CustomerPayment | null;
  settings: BusinessSettings | null;
}

export async function getCustomerPaymentById(id: string): Promise<PaymentReceiptData> {
  if (!isSupabaseServerConfigured()) return { payment: null, settings: null };
  const supabase = await createClient();

  const [paymentRes, settingsRes] = await Promise.all([
    supabase
      .from("customer_payments")
      .select("*, customers(name, customer_code, outstanding_balance)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (paymentRes.error) throw new Error(paymentRes.error.message);

  return {
    payment: (paymentRes.data as CustomerPayment | null) ?? null,
    settings: (settingsRes.data as BusinessSettings | null) ?? null,
  };
}
