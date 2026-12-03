import { addPKR, subtractPKR, sumPKR } from "./money";

export interface MarkaSaleAggregate {
  markaId: string;
  markaName: string;
  bagsSold: number;
  kgSold: number;
  totalSales: number;
  totalCogs: number;
  grossProfit: number;
}

export interface CustomerSaleAggregate {
  customerId: string;
  customerName: string;
  invoiceCount: number;
  bagsSold: number;
  totalSales: number;
  amountReceived: number;
  remainingBalance: number;
}

export interface ProfitLossSummary {
  salesRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  operatingExpenses: number;
  netOperatingProfit: number;
  grossMarginPercent: number;
  remainingInventoryValuation: number;
  totalStockBags: number;
}

export interface SaleReportInput {
  id: string;
  customer_id: string;
  customer_name: string;
  total_amount: number;
  amount_received: number;
  remaining_balance: number;
  items: Array<{
    marka_id: string;
    marka_name: string;
    bags: number;
    line_total: number;
    cost_of_goods_sold: number;
  }>;
}

export function aggregateMarkaSales(sales: SaleReportInput[]): {
  rows: MarkaSaleAggregate[];
  totalBags: number;
  totalRevenue: number;
  totalCogs: number;
  totalGrossProfit: number;
} {
  const map = new Map<string, MarkaSaleAggregate>();

  for (const sale of sales) {
    for (const item of sale.items) {
      const prev = map.get(item.marka_id) ?? {
        markaId: item.marka_id,
        markaName: item.marka_name,
        bagsSold: 0,
        kgSold: 0,
        totalSales: 0,
        totalCogs: 0,
        grossProfit: 0,
      };
      prev.bagsSold += item.bags;
      prev.kgSold = prev.bagsSold * 20;
      prev.totalSales = addPKR(prev.totalSales, item.line_total);
      prev.totalCogs = addPKR(prev.totalCogs, item.cost_of_goods_sold);
      prev.grossProfit = subtractPKR(prev.totalSales, prev.totalCogs);
      map.set(item.marka_id, prev);
    }
  }

  const rows = Array.from(map.values()).sort((a, b) => b.bagsSold - a.bagsSold);
  const totalBags = rows.reduce((acc, r) => acc + r.bagsSold, 0);
  const totalRevenue = sumPKR(rows.map((r) => r.totalSales));
  const totalCogs = sumPKR(rows.map((r) => r.totalCogs));
  const totalGrossProfit = subtractPKR(totalRevenue, totalCogs);

  return { rows, totalBags, totalRevenue, totalCogs, totalGrossProfit };
}

export function aggregateCustomerSales(sales: SaleReportInput[]): CustomerSaleAggregate[] {
  const map = new Map<string, CustomerSaleAggregate>();

  for (const sale of sales) {
    const prev = map.get(sale.customer_id) ?? {
      customerId: sale.customer_id,
      customerName: sale.customer_name,
      invoiceCount: 0,
      bagsSold: 0,
      totalSales: 0,
      amountReceived: 0,
      remainingBalance: 0,
    };
    prev.invoiceCount += 1;
    prev.bagsSold += sale.items.reduce((acc, i) => acc + i.bags, 0);
    prev.totalSales = addPKR(prev.totalSales, sale.total_amount);
    prev.amountReceived = addPKR(prev.amountReceived, sale.amount_received);
    prev.remainingBalance = addPKR(prev.remainingBalance, sale.remaining_balance);
    map.set(sale.customer_id, prev);
  }

  return Array.from(map.values()).sort((a, b) => b.totalSales - a.totalSales);
}

/**
 * Computes Profit & Loss using Perpetual Weighted Average Cost COGS.
 * Never subtracts raw inventory purchases from revenue.
 */
export function computeProfitAndLoss(options: {
  salesRevenue: number;
  costOfGoodsSold: number;
  operatingExpenses: number;
  remainingInventoryValuation: number;
  totalStockBags: number;
}): ProfitLossSummary {
  const grossProfit = subtractPKR(options.salesRevenue, options.costOfGoodsSold);
  const netOperatingProfit = subtractPKR(grossProfit, options.operatingExpenses);
  const grossMarginPercent =
    options.salesRevenue > 0
      ? Math.round((grossProfit / options.salesRevenue) * 10000) / 100
      : 0;

  return {
    salesRevenue: options.salesRevenue,
    costOfGoodsSold: options.costOfGoodsSold,
    grossProfit,
    operatingExpenses: options.operatingExpenses,
    netOperatingProfit,
    grossMarginPercent,
    remainingInventoryValuation: options.remainingInventoryValuation,
    totalStockBags: options.totalStockBags,
  };
}
