import Link from "next/link";
import { KindBadge } from "@/components/kind-badge";
import { TransactionTable } from "@/components/transaction-table";
import type { ColumnKey } from "@/components/transaction-table-columns";
import { formatMonthDay } from "@/lib/date";
import { formatWon } from "@/lib/format";
import { groupRows, type GroupBy } from "@/lib/history-view";
import type { Category, TransactionRow } from "@/lib/transactions";

/** 폰용 카드 줄. 큰 화면에서는 TransactionTable을 쓴다. */
function TransactionCards({ rows }: { rows: TransactionRow[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border md:hidden">
      {rows.map((row) => {
        const meta = [formatMonthDay(row.occurredOn), row.account, row.fundRoute]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={row.id}>
            <Link
              href={`/edit?id=${row.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-semibold">
                  <span className="truncate">
                    {row.categoryIcon && <span className="mr-1">{row.categoryIcon}</span>}
                    {row.categoryName}
                  </span>
                  <KindBadge kind={row.kind} />
                </p>
                {row.memo && <p className="truncate text-sm">{row.memo}</p>}
                <p className="truncate text-xs text-muted">{meta}</p>
              </div>
              <p
                className={`shrink-0 font-semibold tabular-nums ${
                  row.type === "income" ? "text-income" : "text-expense"
                }`}
              >
                {row.type === "income" ? "+" : "-"}
                {formatWon(row.amount)}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * 거래 내역. groupBy에 따라 묶고, 묶음 제목을 눌러 접고 펼 수 있다.
 * 큰 화면은 표, 폰은 카드 줄로 보여 준다.
 */
export function HistoryGroups({
  rows,
  groupBy,
  columns,
  categories,
}: {
  rows: TransactionRow[];
  groupBy: GroupBy;
  columns: ColumnKey[];
  categories: Category[];
}) {
  if (groupBy === "none") {
    return (
      <>
        <TransactionCards rows={rows} />
        <div className="hidden md:block">
          <TransactionTable rows={rows} columns={columns} categories={categories} />
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {groupRows(rows, groupBy).map((group) => (
        <details key={group.key} open className="group">
          <summary className="mb-2 flex cursor-pointer list-none items-center gap-2 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="size-3.5 -rotate-90 text-muted transition-transform group-open:rotate-0"
            >
              <path d="M3 7h18l-9 11z" />
            </svg>
            <h2 className="font-bold">
              {group.icon && <span className="mr-1.5">{group.icon}</span>}
              {group.label}
            </h2>
            {group.meta && <span className="text-sm text-muted">{group.meta}</span>}
          </summary>
          <TransactionCards rows={group.rows} />
          <div className="hidden md:block">
            <TransactionTable
              rows={group.rows}
              columns={columns}
              categories={categories}
            />
          </div>
        </details>
      ))}
    </div>
  );
}
