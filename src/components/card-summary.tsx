import type { CardTransaction } from "@/lib/cards";
import { formatMonthLabel } from "@/lib/date";
import { formatWon } from "@/lib/format";

/** "2026-10-12" → "10/12" */
function shortDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}/${day}`;
}

/**
 * 그 달(청구월) 카드 사용 합계, 건수, 이용기간, 분류별 합계. 분류가 없는 내역은 '미분류'로 묶는다.
 * 청구월의 내역은 이용일이 이전 달에 걸칠 수 있어서 이용기간을 함께 보여 준다.
 */
const NO_LABEL_NAME = "미분류";

export function CardSummary({
  month,
  transactions,
  fixed,
}: {
  month: string;
  transactions: CardTransaction[];
  /** 고정지출(카드 결제)로 알아본 줄의 개수와 합계. 없으면 보여 주지 않는다. */
  fixed?: { count: number; total: number };
}) {
  const total = transactions.reduce((sum, item) => sum + item.amount, 0);
  const unlabeled = transactions.filter((item) => item.label === "").length;
  const dates = transactions.map((item) => item.usedOn).sort();

  const byLabel = new Map<string, number>();
  for (const item of transactions) {
    const label = item.label || NO_LABEL_NAME;
    byLabel.set(label, (byLabel.get(label) ?? 0) + item.amount);
  }
  const groups = [...byLabel.entries()].sort((a, b) => b[1] - a[1]);
  const maxAmount = Math.max(1, ...groups.map(([, amount]) => Math.abs(amount)));

  return (
    <section aria-label="카드 사용 요약" className="mb-6 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-bold">{formatMonthLabel(month)} 카드 사용</h2>
      <p className="mt-2 text-2xl font-bold tabular-nums">{formatWon(total)}</p>
      <p className="mt-1 text-sm text-muted">
        {transactions.length}건
        {dates.length > 0 && ` · 이용기간 ${shortDate(dates[0])} ~ ${shortDate(dates[dates.length - 1])}`}
        {unlabeled > 0 && ` · 분류하지 않은 내역 ${unlabeled}건`}
      </p>
      {fixed && fixed.count > 0 && (
        <p className="mt-1 text-sm text-muted">
          이 중 고정지출 {fixed.count}건 {formatWon(fixed.total)}
        </p>
      )}
      {groups.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5">
          {groups.map(([label, amount]) => (
            <li key={label}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className={`font-medium ${label === NO_LABEL_NAME ? "text-muted" : ""}`}>{label}</span>
                <span className="font-semibold tabular-nums">{formatWon(amount)}</span>
              </div>
              <div
                role="img"
                aria-label={`${label} ${formatWon(amount)}`}
                className="h-2 overflow-hidden rounded-full bg-border"
              >
                <div
                  className={`h-full rounded-full ${label === NO_LABEL_NAME ? "bg-muted" : "bg-accent"}`}
                  style={{ width: `${(Math.abs(amount) / maxAmount) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
