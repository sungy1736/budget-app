import type { TransactionRow } from "@/lib/transactions";

export type MonthSummary = {
  income: number;
  expense: number;
  /** 수입 - 지출 */
  balance: number;
};

export function summarize(rows: Pick<TransactionRow, "type" | "amount">[]): MonthSummary {
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.type === "income") income += row.amount;
    else expense += row.amount;
  }
  return { income, expense, balance: income - expense };
}
