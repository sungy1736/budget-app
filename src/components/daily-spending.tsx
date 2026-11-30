"use client";

import { useState } from "react";
import { formatDayLabel, formatMonthLabel } from "@/lib/date";
import { formatNumber, formatWon } from "@/lib/format";
import { daysInMonth, type DailyTotal } from "@/lib/living-calc";

/** 막대 그래프 아래에 날짜 숫자를 보여 줄 날(1일, 5일 단위, 마지막 날) */
function showsLabel(day: number, lastDay: number): boolean {
  return day === 1 || day % 5 === 0 || day === lastDay;
}

/**
 * 한 달의 일별 사용 금액 막대 그래프(1일부터 말일까지).
 * 막대(또는 그 날짜 칸)를 누르거나 키보드로 고르면 위에 그날의 금액과 건수가 보인다(폰에서도 동작).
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
  const byDay = new Map(totals.map((item) => [Number(item.date.slice(8, 10)), item]));
  const days = Array.from({ length: lastDay }, (_, index) => index + 1);

  const pace = monthlyBudget > 0 ? Math.round(monthlyBudget / lastDay) : 0;
  const maxTotal = Math.max(0, ...totals.map((item) => item.total));
  const scale = Math.max(maxTotal, pace, 1);

  // 처음에는 가장 최근에 쓴 날을 보여 준다(없으면 아무것도 고르지 않음).
  const latest = totals.reduce<number | null>((best, item) => {
    const day = Number(item.date.slice(8, 10));
    return best === null || day > best ? day : best;
  }, null);
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? latest;
  const selectedItem = selected === null ? undefined : byDay.get(selected);
  const selectedDate = selected === null ? null : `${month}-${String(selected).padStart(2, "0")}`;

  return (
    <section aria-label="일별 사용 금액" className="mb-6">
      <h2 className="mb-1 text-lg font-bold">일별 사용 금액</h2>
      <p className="mb-3 text-sm text-muted">
        {totals.length > 0
          ? `${formatMonthLabel(month)}에 생활비를 쓴 날은 ${totals.length}일이에요. 막대를 누르면 그날 금액을 볼 수 있어요.`
          : `${formatMonthLabel(month)}에는 입력한 사용 내역이 없어요.`}
      </p>

      <div className="rounded-2xl border border-border bg-surface p-3">
        {/* 고른 날의 금액. 폰에서는 마우스를 올릴 수 없으므로 누르면 여기에 나온다. */}
        <p role="status" className="mb-2 min-h-10 text-sm md:min-h-5">
          {selectedDate ? (
            <>
              <span className="font-semibold">{formatDayLabel(selectedDate)}</span>{" "}
              {selectedItem ? (
                <>
                  <span className="font-bold tabular-nums">{formatWon(selectedItem.total)}</span>
                  <span className="text-muted"> · {selectedItem.count}건</span>
                  {pace > 0 && (
                    <span className={selectedItem.total > pace ? "text-expense" : "text-muted"}>
                      {" "}
                      · 하루 예산보다 {formatNumber(Math.abs(selectedItem.total - pace))}원{" "}
                      {selectedItem.total > pace ? "많아요" : "적어요"}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-muted">입력한 사용 내역이 없어요.</span>
              )}
            </>
          ) : (
            <span className="text-muted">날짜를 누르면 그날 금액이 보여요.</span>
          )}
        </p>

        <div role="group" aria-label={`${formatMonthLabel(month)} 일별 사용 금액 막대 그래프`} className="relative h-32">
          {pace > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-muted"
              style={{ bottom: `${(pace / scale) * 100}%` }}
            />
          )}
          <div
            className="absolute inset-0 grid gap-[2px]"
            style={{ gridTemplateColumns: `repeat(${lastDay}, minmax(0, 1fr))` }}
          >
            {days.map((day) => {
              const item = byDay.get(day);
              const total = item?.total ?? 0;
              const date = `${month}-${String(day).padStart(2, "0")}`;
              const isSelected = day === selected;
              return (
                // 막대 위쪽의 빈 곳을 눌러도 되도록 버튼이 열 전체 높이를 차지하고, 막대는 그 안에서 아래에 붙는다.
                <button
                  key={day}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${formatDayLabel(date)} ${formatWon(total)}`}
                  onClick={() => setPicked(isSelected && picked !== null ? null : day)}
                  className={`group flex h-full w-full items-end rounded-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                    isSelected ? "bg-foreground/10" : "hover:bg-foreground/5"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`block w-full rounded-t-sm ${
                      total === 0 ? "bg-border" : date === today ? "bg-accent" : "bg-expense"
                    }`}
                    style={{
                      height: total === 0 ? "2px" : `max(3px, ${(total / scale) * 100}%)`,
                    }}
                  />
                </button>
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

        {/* 범례 */}
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-2.5 rounded-sm bg-expense" />
            쓴 날
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block size-2.5 rounded-sm bg-accent" />
            오늘
          </span>
          {pace > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block w-4 border-t border-dashed border-muted" />
              하루 예산 {formatNumber(pace)}원
            </span>
          )}
        </p>
      </div>
    </section>
  );
}
