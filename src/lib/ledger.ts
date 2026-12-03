import { addPKR, subtractPKR, sumPKR } from "./money";

export interface LedgerEntryInput {
  id: string;
  date: string;
  createdAt: string;
  type: "opening" | "sale" | "payment" | "purchase";
  referenceNumber: string;
  description: string;
  debit: number; // increases balance owed (Sale / Purchase)
  credit: number; // reduces balance owed (Payment)
  href?: string;
}

export interface LedgerRow extends LedgerEntryInput {
  runningBalance: number;
}

export interface BuiltLedger {
  broughtForwardBalance: number;
  rows: LedgerRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
}

/**
 * Builds a chronological Khata/Ledger with exact running balances.
 * When fromDate/toDate are specified, transactions before fromDate are rolled
 * into `broughtForwardBalance` so the running balance remains 100% accurate.
 */
export function buildRunningLedger(options: {
  openingBalance: number;
  entries: LedgerEntryInput[];
  fromDate?: string;
  toDate?: string;
}): BuiltLedger {
  const { openingBalance, entries, fromDate, toDate } = options;

  // Sort chronologically: date ASC, then opening -> sale/purchase -> payment, then createdAt ASC
  const typeOrder: Record<LedgerEntryInput["type"], number> = {
    opening: 0,
    sale: 1,
    purchase: 1,
    payment: 2,
  };

  const sorted = [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (typeOrder[a.type] !== typeOrder[b.type]) {
      return typeOrder[a.type] - typeOrder[b.type];
    }
    return a.createdAt.localeCompare(b.createdAt);
  });

  let running = openingBalance;
  let broughtForwardBalance = openingBalance;
  const rows: LedgerRow[] = [];

  for (const entry of sorted) {
    if (fromDate && entry.date < fromDate) {
      running = subtractPKR(addPKR(running, entry.debit), entry.credit);
      broughtForwardBalance = running;
      continue;
    }
    if (toDate && entry.date > toDate) {
      continue;
    }

    running = subtractPKR(addPKR(running, entry.debit), entry.credit);
    rows.push({
      ...entry,
      runningBalance: running,
    });
  }

  const totalDebit = sumPKR([
    ...(broughtForwardBalance > 0 ? [broughtForwardBalance] : []),
    ...rows.map((r) => r.debit),
  ]);
  const totalCredit = sumPKR(rows.map((r) => r.credit));

  return {
    broughtForwardBalance,
    rows,
    totalDebit,
    totalCredit,
    closingBalance: running,
  };
}
