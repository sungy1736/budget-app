import { formatWon } from "@/lib/format";
import type { MonthSummary as Summary } from "@/lib/summary";

function Item({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="min-w-0 text-center">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`mt-1 text-sm font-bold tabular-nums md:text-base ${className}`}>
        {value}
      </dd>
    </div>
  );
}

export function MonthSummary({ summary }: { summary: Summary }) {
  return (
    <section
      aria-label="이번 달 요약"
      className="mb-6 rounded-2xl border border-border bg-surface px-2 py-4 md:px-3"
    >
      <dl className="grid grid-cols-3 gap-1 md:gap-2">
        <Item label="수입" value={formatWon(summary.income)} className="text-income" />
        <Item label="지출" value={formatWon(summary.expense)} className="text-expense" />
        <Item label="잔액" value={formatWon(summary.balance)} />
      </dl>
    </section>
  );
}
