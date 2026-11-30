import type { MonthlyLiving } from "@/lib/living";
import { formatWon } from "@/lib/format";

/** "2026-11" → "11월" */
function shortMonth(month: string): string {
  return `${Number(month.slice(5, 7))}월`;
}

/**
 * 최근 몇 달의 월별 사용 금액. 막대 길이는 실제로 쓴 금액이고,
 * 그 달의 한 달 생활비(내역에 입력한 생활비 합계)가 있으면 세로 선으로 표시한다.
 * 생활비를 넘긴 달은 막대가 빨간색이다.
 */
export function MonthlyTrend({
  rows,
  currentMonth,
}: {
  rows: MonthlyLiving[];
  /** 지금 진행 중인 달(YYYY-MM). 그 달 막대 옆에 '진행 중'을 표시한다. */
  currentMonth: string;
}) {
  const scale = Math.max(1, ...rows.map((row) => Math.max(row.spent, row.budget)));
  const spendMonths = rows.filter((row) => row.spent > 0);
  const average = spendMonths.length
    ? Math.round(spendMonths.reduce((sum, row) => sum + row.spent, 0) / spendMonths.length)
    : 0;

  return (
    <section aria-label="월별 추이" className="mb-6">
      <h2 className="mb-1 text-lg font-bold">월별 추이</h2>
      <p className="mb-3 text-sm text-muted">
        최근 {rows.length}개월 실제로 쓴 금액이에요.
        {average > 0 && ` 사용 내역이 있던 ${spendMonths.length}개월 평균은 ${formatWon(average)}이에요.`}
      </p>
      <ul className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
        {rows.map((row) => {
          const over = row.budget > 0 && row.spent > row.budget;
          return (
            <li key={row.month}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  {shortMonth(row.month)}
                  {row.month === currentMonth && (
                    <span className="ml-1 text-xs font-normal text-muted">진행 중</span>
                  )}
                </span>
                <span className={`font-semibold tabular-nums ${over ? "text-expense" : ""}`}>
                  {formatWon(row.spent)}
                  {row.budget > 0 && (
                    <span className="ml-1 text-xs font-normal text-muted">
                      / {formatWon(row.budget)}
                    </span>
                  )}
                </span>
              </div>
              <div
                role="img"
                aria-label={`${shortMonth(row.month)} ${formatWon(row.spent)}${
                  row.budget > 0 ? `, 한 달 생활비 ${formatWon(row.budget)}` : ""
                }`}
                className="relative h-2.5 rounded-full bg-border"
              >
                <div
                  className={`h-full rounded-full ${over ? "bg-expense" : "bg-accent"}`}
                  style={{ width: `${(row.spent / scale) * 100}%` }}
                />
                {row.budget > 0 && (
                  <div
                    className="absolute -top-0.5 h-3.5 w-0.5 rounded bg-foreground"
                    style={{ left: `calc(${(row.budget / scale) * 100}% - 1px)` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted">검은 세로선은 그 달의 한 달 생활비예요.</p>
    </section>
  );
}
