import { daysInMonth, type DailyTotal } from "@/lib/living-calc";
import { formatDayLabel, formatMonthLabel } from "@/lib/date";
import { formatNumber, formatWon } from "@/lib/format";

/** 막대 그래프 아래에 날짜 숫자를 보여 줄 날(1일, 5일 단위, 마지막 날) */
function showsLabel(day: number, lastDay: number): boolean {
  return day === 1 || day % 5 === 0 || day === lastDay;
}

/**
 * 한 달의 일별 사용 금액 막대 그래프(1일부터 말일까지).
 * 한 달 생활비가 있으면 "하루 예산"(한 달 생활비 ÷ 그 달 날짜 수) 점선을 함께 그린다.
 * 날짜별 상세 내역과 추가·수정·삭제는 아래 목록에서 한다.
 */
export function DailySpending({
  month,
  totals,
  monthlyBudget,
  today,
}: {
  month: string;
  totals: DailyTotal[];
  /** 그 달의 한 달 생활비. 0이면 없음 */
  monthlyBudget: number;
  today: string;
}) {
  const lastDay = daysInMonth(month);
  const byDay = new Map(totals.map((item) => [Number(item.date.slice(8, 10)), item.total]));
  const days = Array.from({ length: lastDay }, (_, index) => index + 1);

  const pace = monthlyBudget > 0 ? Math.round(monthlyBudget / lastDay) : 0;
  const maxTotal = Math.max(0, ...totals.map((item) => item.total));
  const scale = Math.max(maxTotal, pace, 1);

  return (
    <section aria-label="일별 사용 금액" className="mb-6">
      <h2 className="mb-1 text-lg font-bold">일별 사용 금액</h2>
      <p className="mb-3 text-sm text-muted">
        {totals.length > 0
          ? `${formatMonthLabel(month)}에 생활비를 쓴 날은 ${totals.length}일이에요.`
          : `${formatMonthLabel(month)}에는 입력한 사용 내역이 없어요.`}
      </p>

      <div
        role="img"
        aria-label={`${formatMonthLabel(month)} 일별 사용 금액 막대 그래프`}
        className="rounded-2xl border border-border bg-surface p-3"
      >
        <div className="relative h-32">
          {pace > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted"
              style={{ bottom: `${(pace / scale) * 100}%` }}
            >
              <span className="absolute -top-5 right-0 rounded bg-surface px-1 text-xs text-muted">
                하루 예산 {formatNumber(pace)}원
              </span>
            </div>
          )}
          <div
            className="absolute inset-0 grid items-end gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${lastDay}, minmax(0, 1fr))` }}
          >
            {days.map((day) => {
              const total = byDay.get(day) ?? 0;
              const date = `${month}-${String(day).padStart(2, "0")}`;
              return (
                <div
                  key={day}
                  title={`${formatDayLabel(date)} ${formatWon(total)}`}
                  className={`rounded-t-sm ${
                    total === 0 ? "bg-border" : date === today ? "bg-accent" : "bg-expense"
                  }`}
                  style={{
                    height: total === 0 ? "2px" : `max(3px, ${(total / scale) * 100}%)`,
                  }}
                />
              );
            })}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="mt-1 grid gap-[2px] text-center text-[10px] text-muted"
          style={{ gridTemplateColumns: `repeat(${lastDay}, minmax(0, 1fr))` }}
        >
          {days.map((day) => (
            <span key={day} className="overflow-visible whitespace-nowrap">
              {showsLabel(day, lastDay) ? day : ""}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
