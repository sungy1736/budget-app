import Link from "next/link";
import { formatWon } from "@/lib/format";
import type { BudgetStatus } from "@/lib/living-calc";

function hint(status: BudgetStatus): string {
  if (status.phase === "future") return "아직 시작 전인 달이에요.";
  if (status.phase === "past") return `하루 평균 ${formatWon(status.dailyAverage)}`;
  if (status.over) return "이번 달 생활비를 넘겼어요.";
  const average = `오늘까지 하루 평균 ${formatWon(status.dailyAverage)}`;
  if (status.perDay > 0) {
    return `남은 ${status.daysLeft}일, 하루 ${formatWon(status.perDay)}까지 쓸 수 있어요. (${average})`;
  }
  return average;
}

/**
 * 한 달 생활비(내역에 입력한 생활비 합계), 사용 금액, 남은 금액.
 * 한 달 생활비는 이 화면에서 정하지 않고, 내역 화면에 입력한 생활비 합계로 계산한다.
 */
export function BudgetCard({
  categoryName,
  categoryId,
  month,
  periodLabel,
  status,
  allocationCount,
  source,
}: {
  categoryName: string;
  categoryId: number;
  /** 기간 이름(시작하는 달) */
  month: string;
  /** 화면에 보이는 기간 이름("2026년 11월" 또는 "11/25 ~ 12/24") */
  periodLabel: string;
  status: BudgetStatus;
  /** 한 달 생활비를 이루는 내역 거래 건수(설정한 금액을 쓰면 0) */
  allocationCount: number;
  /** 한 달 생활비를 어디서 가져왔는지: 설정에서 정한 금액 또는 내역에 입력한 합계 */
  source: "setting" | "entries";
}) {
  const hasBudget = status.budget > 0;
  const barPercent = Math.min(status.percent, 100);

  return (
    <section
      aria-label="한 달 생활비"
      className="mb-6 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="font-bold">{periodLabel} 생활비</h2>

      {hasBudget ? (
        <>
          <p
            className={`mt-3 text-2xl font-bold tabular-nums ${status.over ? "text-expense" : ""}`}
          >
            {status.over
              ? `${formatWon(-status.remaining)} 초과`
              : `${formatWon(status.remaining)} 남음`}
          </p>
          <div
            role="progressbar"
            aria-label="생활비 사용 비율"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={barPercent}
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-border"
          >
            <div
              className={`h-full rounded-full ${status.over ? "bg-expense" : "bg-accent"}`}
              style={{ width: `${barPercent}%` }}
            />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm tabular-nums text-muted">
            <span>
              사용 {formatWon(status.spent)} ({status.percent}%)
            </span>
            <span>한 달 생활비 {formatWon(status.budget)}</span>
          </p>
          <p className="mt-2 text-sm">{hint(status)}</p>
          <p className="mt-3 text-xs text-muted">
            {source === "setting" ? (
              <>
                한 달 생활비는 설정에서 정한 금액이에요.{" "}
                <Link href="/settings/period" className="font-medium text-accent underline">
                  기간·금액 설정
                </Link>
              </>
            ) : (
              <>
                한 달 생활비는 내역에 입력한 &lsquo;{categoryName}&rsquo; {allocationCount}건의 합계예요.{" "}
                <Link
                  href={`/history?month=${month}&category=${categoryId}`}
                  className="font-medium text-accent underline"
                >
                  내역에서 보기
                </Link>
              </>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-sm">
            이 기간의 한 달 생활비가 정해지지 않았어요.{" "}
            <Link href="/settings/period" className="font-medium text-accent underline">
              설정에서 금액을 정하거나
            </Link>
            , 내역에 &lsquo;{categoryName}&rsquo; 카테고리로 입력하면 그 합계가 한 달 생활비가 돼요.
          </p>
          <p className="mt-1 text-sm text-muted">
            지금까지 사용한 금액은 {formatWon(status.spent)}이에요.
          </p>
          <Link
            href={`/history?month=${month}`}
            className="mt-3 inline-block rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            내역에서 입력하기
          </Link>
        </>
      )}
    </section>
  );
}
