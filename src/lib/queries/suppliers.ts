import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { buildRunningLedger, type BuiltLedger, type LedgerEntryInput } from "@/lib/ledger";
import type {
  BusinessSettings,
  Purchase,
  Supplier,
  SupplierPayment,
} from "@/types/database";

export async function getSuppliers(): Promise<Supplier[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("suppliers")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Supplier[];
}

export interface SupplierLedgerData {
  supplier: Supplier | null;
  ledger: BuiltLedger;
  purchases: Purchase[];
  payments: SupplierPayment[];
  settings: BusinessSettings | null;
}

export async function getSupplierLedgerData(
  supplierId: string,
  fromDate?: string,
  toDate?: string
): Promise<SupplierLedgerData> {
  const emptyLedger = buildRunningLedger({ openingBalance: 0, entries: [] });
  if (!isSupabaseServerConfigured() || !supplierId) {
    return {
      supplier: null,
      ledger: emptyLedger,
      purchases: [],
      payments: [],
      settings: null,
    };
  }
  const supabase = await createClient();

  const [supplierRes, purchasesRes, paymentsRes, settingsRes] = await Promise.all([
    supabase.from("suppliers").select("*").eq("id", supplierId).maybeSingle(),
    supabase
      .from("purchases")
      .select("*, purchase_items(*, rice_markas(name))")
      .eq("supplier_id", supplierId)
      .eq("status", "completed")
      .order("purchase_date", { ascending: false }),
    supabase
      .from("supplier_payments")
      .select("*")
      .eq("supplier_id", supplierId)
      .order("payment_date", { ascending: false }),
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (supplierRes.error) throw new Error(supplierRes.error.message);
  const supplier = (supplierRes.data as Supplier | null) ?? null;
  const purchases = (purchasesRes.data ?? []) as Purchase[];
  const payments = (paymentsRes.data ?? []) as SupplierPayment[];
  const settings = (settingsRes.data as BusinessSettings | null) ?? null;

  if (!supplier) {
    return { supplier: null, ledger: emptyLedger, purchases: [], payments: [], settings };
  }

  const entries: LedgerEntryInput[] = [];
  for (const pur of purchases) {
    const item = pur.purchase_items?.[0];
    const itemSummary = item
      ? `${item.bags} bags ${item.rice_markas?.name ?? ""} @ Rs. ${item.purchase_price_per_bag}`
      : "Rice purchase";
    entries.push({
      id: `pur-${pur.id}`,
      date: pur.purchase_date,
      createdAt: pur.created_at,
      type: "purchase",
      referenceNumber: pur.purchase_number,
      description: `Purchase — ${itemSummary}`,
      debit: Number(pur.total_amount),
      credit: 0,
      href: `/purchases/${pur.id}`,
    });
  }

  for (const pay of payments.filter((p) => p.status === "completed")) {
    entries.push({
      id: `spay-${pay.id}`,
      date: pay.payment_date,
      createdAt: pay.created_at,
      type: "payment",
      referenceNumber: pay.payment_number,
      description: pay.is_initial_purchase_payment
        ? `Initial payment (${pay.payment_method})${pay.reference_number ? ` • ${pay.reference_number}` : ""}`
        : `Payment to supplier (${pay.payment_method})${pay.notes ? ` — ${pay.notes}` : ""}`,
      debit: 0,
      credit: Number(pay.amount),
      href: `/suppliers/payments/${pay.id}`,
    });
  }

  const ledger = buildRunningLedger({
    openingBalance: Number(supplier.opening_payable ?? 0),
    entries,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  });

  return { supplier, ledger, purchases, payments, settings };
}

export async function getSupplierPaymentById(id: string): Promise<{
  payment: SupplierPayment | null;
  settings: BusinessSettings | null;
}> {
  if (!isSupabaseServerConfigured()) return { payment: null, settings: null };
  const supabase = await createClient();
  const [payRes, setRes] = await Promise.all([
    supabase
      .from("supplier_payments")
      .select("*, suppliers(name, supplier_code)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
  ]);
  if (payRes.error) throw new Error(payRes.error.message);
  return {
    payment: (payRes.data as SupplierPayment | null) ?? null,
    settings: (setRes.data as BusinessSettings | null) ?? null,
  };
}
