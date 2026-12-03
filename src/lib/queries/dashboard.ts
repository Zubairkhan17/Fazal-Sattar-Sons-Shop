import { format, subDays } from "date-fns";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { addPKR, subtractPKR, sumPKR } from "@/lib/money";

export interface DashboardData {
  configured: boolean;
  selectedDate: string;
  kpis: {
    todayTotalSales: number;
    todayReceivedPayments: number;
    todayCreditSales: number;
    totalOutstandingBalance: number;
    totalRiceStockBags: number;
    todayPurchases: number;
    todayExpenses: number;
    estimatedProfit: number;
  };
  recentSales: Array<{
    id: string;
    invoice_number: string;
    sale_date: string;
    customer_name: string;
    marka_name: string;
    bags: number;
    total_amount: number;
    amount_received: number;
    remaining_balance: number;
    payment_status: string;
  }>;
  recentPayments: Array<{
    id: string;
    receipt_number: string;
    payment_date: string;
    customer_name: string;
    amount: number;
    payment_method: string;
  }>;
  lowStockMarkas: Array<{
    id: string;
    name: string;
    current_stock_bags: number;
    low_stock_threshold: number;
  }>;
  weeklySalesChart: Array<{
    date: string;
    label: string;
    salesAmount: number;
    bagsSold: number;
  }>;
  markaSalesOverview: Array<{
    markaName: string;
    bagsSold: number;
    totalSales: number;
  }>;
  outstandingCustomers: Array<{
    id: string;
    customer_code: string;
    name: string;
    phone: string | null;
    outstanding_balance: number;
  }>;
  recentPurchases: Array<{
    id: string;
    purchase_number: string;
    purchase_date: string;
    supplier_name: string;
    marka_name: string;
    bags: number;
    total_amount: number;
    remaining_payable: number;
  }>;
}

export async function getDashboardData(selectedDateInput?: string): Promise<DashboardData> {
  const selectedDate =
    selectedDateInput && /^\d{4}-\d{2}-\d{2}$/.test(selectedDateInput)
      ? selectedDateInput
      : format(new Date(), "yyyy-MM-dd");

  const empty: DashboardData = {
    configured: false,
    selectedDate,
    kpis: {
      todayTotalSales: 0,
      todayReceivedPayments: 0,
      todayCreditSales: 0,
      totalOutstandingBalance: 0,
      totalRiceStockBags: 0,
      todayPurchases: 0,
      todayExpenses: 0,
      estimatedProfit: 0,
    },
    recentSales: [],
    recentPayments: [],
    lowStockMarkas: [],
    weeklySalesChart: [],
    markaSalesOverview: [],
    outstandingCustomers: [],
    recentPurchases: [],
  };

  if (!isSupabaseServerConfigured()) {
    return empty;
  }

  const supabase = await createClient();
  const weekStartDate = format(subDays(new Date(`${selectedDate}T00:00:00`), 6), "yyyy-MM-dd");

  const [
    daySalesRes,
    dayPaymentsRes,
    customersRes,
    markasRes,
    dayPurchasesRes,
    dayExpensesRes,
    recentSalesRes,
    recentPaymentsRes,
    recentPurchasesRes,
    weekSalesRes,
  ] = await Promise.all([
    supabase
      .from("sales")
      .select("id, total_amount, amount_received, remaining_balance, sale_items(cost_of_goods_sold)")
      .eq("sale_date", selectedDate)
      .eq("status", "completed"),
    supabase
      .from("customer_payments")
      .select("amount")
      .eq("payment_date", selectedDate)
      .eq("status", "completed"),
    supabase
      .from("customers")
      .select("id, customer_code, name, phone, outstanding_balance")
      .gt("outstanding_balance", 0)
      .order("outstanding_balance", { ascending: false })
      .limit(200),
    supabase
      .from("rice_markas")
      .select("id, name, current_stock_bags, low_stock_threshold, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("purchases")
      .select("total_amount")
      .eq("purchase_date", selectedDate)
      .eq("status", "completed"),
    supabase
      .from("expenses")
      .select("amount")
      .eq("expense_date", selectedDate)
      .eq("status", "active"),
    supabase
      .from("sales")
      .select(
        "id, invoice_number, sale_date, total_amount, amount_received, remaining_balance, payment_status, customers(name), sale_items(bags, rice_markas(name))"
      )
      .eq("status", "completed")
      .order("sale_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("customer_payments")
      .select("id, receipt_number, payment_date, amount, payment_method, customers(name)")
      .eq("status", "completed")
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("purchases")
      .select(
        "id, purchase_number, purchase_date, total_amount, remaining_payable, suppliers(name), purchase_items(bags, rice_markas(name))"
      )
      .eq("status", "completed")
      .order("purchase_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("sales")
      .select("sale_date, total_amount, sale_items(bags, line_total, rice_markas(name))")
      .gte("sale_date", weekStartDate)
      .lte("sale_date", selectedDate)
      .eq("status", "completed"),
  ]);

  const daySales = daySalesRes.data ?? [];
  const todayTotalSales = sumPKR(daySales.map((s) => Number(s.total_amount ?? 0)));
  const todayCreditSales = sumPKR(daySales.map((s) => Number(s.remaining_balance ?? 0)));
  const todayCogs = sumPKR(
    daySales.flatMap((s) =>
      ((s.sale_items as Array<{ cost_of_goods_sold: number }> | null) ?? []).map((item) =>
        Number(item.cost_of_goods_sold ?? 0)
      )
    )
  );

  const todayReceivedPayments = sumPKR(
    (dayPaymentsRes.data ?? []).map((p) => Number(p.amount ?? 0))
  );

  const allDebtors = customersRes.data ?? [];
  const totalOutstandingBalance = sumPKR(
    allDebtors.map((c) => Number(c.outstanding_balance ?? 0))
  );

  const markas = markasRes.data ?? [];
  const totalRiceStockBags = markas.reduce(
    (acc, m) => acc + Number(m.current_stock_bags ?? 0),
    0
  );
  const lowStockMarkas = markas
    .filter((m) => Number(m.current_stock_bags) <= Number(m.low_stock_threshold))
    .map((m) => ({
      id: m.id,
      name: m.name,
      current_stock_bags: Number(m.current_stock_bags),
      low_stock_threshold: Number(m.low_stock_threshold),
    }));

  const todayPurchases = sumPKR(
    (dayPurchasesRes.data ?? []).map((p) => Number(p.total_amount ?? 0))
  );
  const todayExpenses = sumPKR(
    (dayExpensesRes.data ?? []).map((e) => Number(e.amount ?? 0))
  );

  // Estimated Profit = Sales Revenue - COGS - Operating Expenses
  const grossProfit = subtractPKR(todayTotalSales, todayCogs);
  const estimatedProfit = subtractPKR(grossProfit, todayExpenses);

  // Build 7-day chart & Marka-wise summary
  const dailyMap = new Map<string, { salesAmount: number; bagsSold: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = format(subDays(new Date(`${selectedDate}T00:00:00`), i), "yyyy-MM-dd");
    dailyMap.set(d, { salesAmount: 0, bagsSold: 0 });
  }

  const markaMap = new Map<string, { bagsSold: number; totalSales: number }>();
  for (const sale of weekSalesRes.data ?? []) {
    const d = sale.sale_date as string;
    const items =
      (sale.sale_items as unknown as Array<{
        bags: number;
        line_total: number;
        rice_markas: { name: string } | null;
      }> | null) ?? [];
    const saleBags = items.reduce((sum, it) => sum + Number(it.bags ?? 0), 0);

    const existingDay = dailyMap.get(d);
    if (existingDay) {
      existingDay.salesAmount = addPKR(existingDay.salesAmount, Number(sale.total_amount ?? 0));
      existingDay.bagsSold += saleBags;
    }

    for (const item of items) {
      const mName = item.rice_markas?.name ?? "Unknown";
      const prev = markaMap.get(mName) ?? { bagsSold: 0, totalSales: 0 };
      prev.bagsSold += Number(item.bags ?? 0);
      prev.totalSales = addPKR(prev.totalSales, Number(item.line_total ?? 0));
      markaMap.set(mName, prev);
    }
  }

  const weeklySalesChart = Array.from(dailyMap.entries()).map(([date, val]) => ({
    date,
    label: format(new Date(`${date}T00:00:00`), "dd MMM"),
    salesAmount: val.salesAmount,
    bagsSold: val.bagsSold,
  }));

  const markaSalesOverview = Array.from(markaMap.entries())
    .map(([markaName, val]) => ({
      markaName,
      bagsSold: val.bagsSold,
      totalSales: val.totalSales,
    }))
    .sort((a, b) => b.totalSales - a.totalSales);

  return {
    configured: true,
    selectedDate,
    kpis: {
      todayTotalSales,
      todayReceivedPayments,
      todayCreditSales,
      totalOutstandingBalance,
      totalRiceStockBags,
      todayPurchases,
      todayExpenses,
      estimatedProfit,
    },
    recentSales: (recentSalesRes.data ?? []).map((s) => {
      const firstItem = (s.sale_items as unknown as Array<{
        bags: number;
        rice_markas: { name: string } | null;
      }> | null)?.[0];
      const cust = s.customers as unknown as { name: string } | null;
      return {
        id: s.id,
        invoice_number: s.invoice_number,
        sale_date: s.sale_date,
        customer_name: cust?.name ?? "Unknown",
        marka_name: firstItem?.rice_markas?.name ?? "—",
        bags: Number(firstItem?.bags ?? 0),
        total_amount: Number(s.total_amount),
        amount_received: Number(s.amount_received),
        remaining_balance: Number(s.remaining_balance),
        payment_status: s.payment_status,
      };
    }),
    recentPayments: (recentPaymentsRes.data ?? []).map((p) => {
      const cust = p.customers as unknown as { name: string } | null;
      return {
        id: p.id,
        receipt_number: p.receipt_number,
        payment_date: p.payment_date,
        customer_name: cust?.name ?? "Unknown",
        amount: Number(p.amount),
        payment_method: p.payment_method,
      };
    }),
    lowStockMarkas,
    weeklySalesChart,
    markaSalesOverview,
    outstandingCustomers: allDebtors.slice(0, 6).map((c) => ({
      id: c.id,
      customer_code: c.customer_code,
      name: c.name,
      phone: c.phone,
      outstanding_balance: Number(c.outstanding_balance),
    })),
    recentPurchases: (recentPurchasesRes.data ?? []).map((p) => {
      const firstItem = (p.purchase_items as unknown as Array<{
        bags: number;
        rice_markas: { name: string } | null;
      }> | null)?.[0];
      const sup = p.suppliers as unknown as { name: string } | null;
      return {
        id: p.id,
        purchase_number: p.purchase_number,
        purchase_date: p.purchase_date,
        supplier_name: sup?.name ?? "Unknown",
        marka_name: firstItem?.rice_markas?.name ?? "—",
        bags: Number(firstItem?.bags ?? 0),
        total_amount: Number(p.total_amount),
        remaining_payable: Number(p.remaining_payable),
      };
    }),
  };
}
