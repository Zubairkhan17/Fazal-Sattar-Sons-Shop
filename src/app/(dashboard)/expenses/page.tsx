import React from "react";
import { getExpensesData } from "@/lib/queries/expenses";
import { ExpensesView } from "@/components/modules/expenses/expenses-view";

export const dynamic = "force-dynamic";

export default async function ExpensesPage() {
  const { expenses, categories } = await getExpensesData();
  return <ExpensesView expenses={expenses} categories={categories} />;
}
