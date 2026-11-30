import Link from "next/link";
import { issuerName } from "@/lib/card-issuers";
import { formatWon } from "@/lib/format";
import type { MonthGlance } from "@/lib/glance";

const cardClass =
  "flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-3 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:p-4";

function Title({ children }: { children: string }) {
  return (
    <span className="flex items-center justify-between text-xs font-medium text-muted">
      {children}
      <span aria-hidden="true">→</span>
    </span>
  );
}

/**
 * 내역 화면 위의 "한눈에 보기". 그 달의 남은 생활비와 카드값을 보여 주고, 누르면 해당 화면으로 간다.
 * 수입·지출·잔액은 바로 위의 월 요약이 보여 준다.
 */
export function HomeGlance({ month, glance }: { month: string; glance: MonthGlance }) {
  const { living, cards } = glance;
  const status = living?.status ?? null;
  const hasBudget = status !== null && status.budget > 0;
  const barPercent = status ? Math.min(status.percent, 100) : 0;

  return (
    <section aria-label="한눈에 보기" className="mb-6 grid grid-cols-2 gap-3">
      <Link href={`/living?month=${month}`} className={cardClass}>
        <Title>생활비</Title>
        {status && hasBudget ? (
          <>
            <span
              className={`mt-2 text-lg font-bold tabular-nums md:text-xl ${status.over ? "text-expense" : ""}`}
            >
              {status.over ? `${formatWon(-status.remaining)} 초과` : `${formatWon(status.remaining)} 남음`}
            </span>
            <span
              role="progressbar"
              aria-label="생활비 사용 비율"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={barPercent}
              className="mt-2 block h-2 overflow-hidden rounded-full bg-border"
            >
              <span
                className={`block h-full rounded-full ${status.over ? "bg-expense" : "bg-accent"}`}
                style={{ width: `${barPercent}%` }}
              />
            </span>
            <span className="mt-2 text-xs text-muted tabular-nums">
              {formatWon(status.spent)} / {formatWon(status.budget)}
            </span>
          </>
        ) : (
          <span className="mt-2 text-sm text-muted">
            {living
              ? `내역에 '${living.categoryName}' 카테고리로 입력하면 한 달 생활비가 계산돼요.`
              : "지출 카테고리를 먼저 추가해 주세요."}
          </span>
        )}
      </Link>

      <Link href={`/cards?month=${month}`} className={cardClass}>
        <Title>카드값</Title>
        {cards.count > 0 ? (
          <>
            <span className="mt-2 text-lg font-bold tabular-nums md:text-xl">{formatWon(cards.total)}</span>
            <span className="mt-2 flex flex-col gap-0.5 text-xs text-muted tabular-nums">
              {cards.byIssuer.map((item) => (
                <span key={item.issuer} className="flex justify-between gap-2">
                  <span>
                    {issuerName(item.issuer)} {item.count}건
                  </span>
                  <span>{formatWon(item.total)}</span>
                </span>
              ))}
            </span>
          </>
        ) : (
          <span className="mt-2 text-sm text-muted">이 달 카드내역이 없어요. 카드 엑셀을 올려 보세요.</span>
        )}
      </Link>
    </section>
  );
}
