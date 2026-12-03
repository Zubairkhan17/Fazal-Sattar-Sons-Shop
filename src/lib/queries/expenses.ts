import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { Expense, ExpenseCategory } from "@/types/database";

export async function getExpensesData(): Promise<{
  expenses: Expense[];
  categories: ExpenseCategory[];
}> {
  if (!isSupabaseServerConfigured()) return { expenses: [], categories: [] };
  const supabase = await createClient();

  const [expRes, catRes] = await Promise.all([
    supabase
      .from("expenses")
      .select("*, expense_categories(name)")
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(400),
    supabase.from("expense_categories").select("*").order("name", { ascending: true }),
  ]);

  if (expRes.error) throw new Error(expRes.error.message);
  if (catRes.error) throw new Error(catRes.error.message);

  return {
    expenses: (expRes.data ?? []) as Expense[],
    categories: (catRes.data ?? []) as ExpenseCategory[],
  };
}
