import { formatDayLabel } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { TransactionRow } from "@/lib/transactions";

export type RowGroup = {
  /** 날짜(YYYY-MM-DD) */
  key: string;
  /** 예: "11월 27일 (금)" */
  label: string;
  /** 제목 옆에 흐리게 보여 주는 그날의 합계 */
  meta: string;
  rows: TransactionRow[];
};

/**
 * 거래를 날짜별로 묶는다. rows는 이미 날짜 내림차순이어야 하며,
 * 묶음과 묶음 안의 순서는 그대로 유지된다(최신 날짜가 위).
 */
export function groupRowsByDate(rows: TransactionRow[]): RowGroup[] {
  const map = new Map<string, TransactionRow[]>();
  for (const row of rows) {
    const bucket = map.get(row.occurredOn);
    if (bucket) bucket.push(row);
    else map.set(row.occurredOn, [row]);
  }

  return [...map.entries()].map(([date, groupRows]) => {
    let income = 0;
    let expense = 0;
    for (const row of groupRows) {
      if (row.type === "income") income += row.amount;
      else expense += row.amount;
    }
    const parts: string[] = [];
    if (expense > 0) parts.push(`-${formatNumber(expense)}원`);
    if (income > 0) parts.push(`+${formatNumber(income)}원`);
    return { key: date, label: formatDayLabel(date), meta: parts.join(" · "), rows: groupRows };
  });
}
