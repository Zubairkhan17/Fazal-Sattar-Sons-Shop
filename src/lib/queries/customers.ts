import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { Customer, CustomerPayment, Sale } from "@/types/database";

export async function getCustomers(): Promise<Customer[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Customer[];
}

export interface CustomerProfileData {
  customer: Customer | null;
  recentSales: Sale[];
  recentPayments: CustomerPayment[];
}

export async function getCustomerProfile(customerId: string): Promise<CustomerProfileData> {
  if (!isSupabaseServerConfigured()) {
    return { customer: null, recentSales: [], recentPayments: [] };
  }
  const supabase = await createClient();

  const [customerRes, salesRes, paymentsRes] = await Promise.all([
    supabase.from("customers").select("*").eq("id", customerId).maybeSingle(),
    supabase
      .from("sales")
      .select("*, sale_items(*, rice_markas(name))")
      .eq("customer_id", customerId)
      .order("sale_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(25),
    supabase
      .from("customer_payments")
      .select("*")
      .eq("customer_id", customerId)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  if (customerRes.error) throw new Error(customerRes.error.message);

  return {
    customer: (customerRes.data as Customer | null) ?? null,
    recentSales: (salesRes.data ?? []) as Sale[],
    recentPayments: (paymentsRes.data ?? []) as CustomerPayment[],
  };
}
