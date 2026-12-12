import Link from "next/link";
import { formatWon } from "@/lib/format";
import type { SavingsGlance as Glance } from "@/lib/home";
import { formatPercent, formatSigned } from "@/lib/investment-calc";

function Line({ label, value, href, sub }: { label: string; value: string; href: string; sub?: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded-lg px-1 py-1 text-sm tabular-nums transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span className="text-muted">{label}</span>
      <span className="text-right">
        <span className="font-semibold">{value}</span>
        {sub}
      </span>
    </Link>
  );
}

/** 홈의 저축 요약: 이번 기간에 모은 돈과 지금까지 모은 돈. 줄을 누르면 그 화면으로 간다. */
export function SavingsGlance({ glance }: { glance: Glance }) {
  const { period, assets } = glance;
  const profitClass = assets.investProfit > 0 ? "text-expense" : assets.investProfit < 0 ? "text-income" : "";

  return (
    <div className="mb-3 grid gap-3 md:grid-cols-2">
      <section aria-label="이번 기간 저축" className="rounded-2xl border border-border bg-surface p-3 md:p-4">
        <h2 className="text-xs font-medium text-muted">이번 기간에 모은 돈</h2>
        <p className="mt-1 text-xl font-bold tabular-nums">{formatWon(period.total)}</p>
        <div className="mt-2 flex flex-col">
          <Line label="적금 납입" value={formatWon(period.savings)} href="/savings" />
          <Line label="ETF·주식 매수" value={formatWon(period.stock)} href="/invest" />
          <Line label="달러 상품 납입" value={formatWon(period.usd)} href="/invest" />
        </div>
      </section>
      <section aria-label="지금까지 모은 돈" className="rounded-2xl border border-border bg-surface p-3 md:p-4">
        <h2 className="text-xs font-medium text-muted">지금까지 모은 돈</h2>
        <p className="mt-1 text-xl font-bold tabular-nums">{formatWon(assets.total)}</p>
        <div className="mt-2 flex flex-col">
          <Line label="적금(낸 금액)" value={formatWon(assets.savings)} href="/savings" />
          <Line
            label="투자(평가금액)"
            value={formatWon(assets.investValue)}
            href="/invest"
            sub={
              assets.investCost > 0 && (
                <span className={`ml-1 text-xs ${profitClass}`}>
                  {formatSigned(assets.investProfit)}
                  {assets.investProfitRate !== null && ` ${formatPercent(assets.investProfitRate)}`}
                </span>
              )
            }
          />
          <Line
            label="비상금"
            value={assets.reserve === null ? "시작 전" : formatWon(assets.reserve)}
            href="/reserve"
          />
        </div>
      </section>
    </div>
  );
}
