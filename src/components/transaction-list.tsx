import Link from "next/link";
import { KindBadge } from "@/components/kind-badge";
import { CollapsibleGroups } from "@/components/collapsible-groups";
import { TransactionTableBody, TransactionTableHead } from "@/components/transaction-table";
import type { ColumnKey } from "@/components/transaction-table-columns";
import { formatMonthDay } from "@/lib/date";
import { formatWon } from "@/lib/format";
import { groupRowsByDate } from "@/lib/history-view";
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
 * 거래 내역. 날짜별로 묶어 최신 날짜부터 보여 주고, 날짜 제목을 눌러 접고 펼 수 있다.
 * 큰 화면은 표(머리글 한 번, 날짜마다 표), 폰은 카드 줄로 보여 준다.
 */
export function HistoryList({
  rows,
  columns,
  categories,
}: {
  rows: TransactionRow[];
  columns: ColumnKey[];
  categories: Category[];
}) {
  const groups = groupRowsByDate(rows);

  return (
    <>
      <div className="md:hidden">
        <CollapsibleGroups
          variant="cards"
          items={groups.map((group) => ({
            key: group.key,
            label: group.label,
            meta: group.meta,
            body: <TransactionCards rows={group.rows} />,
          }))}
        />
      </div>
      <div className="hidden md:block">
        <CollapsibleGroups
          variant="table"
          before={<TransactionTableHead columns={columns} />}
          items={groups.map((group) => ({
            key: group.key,
            label: group.label,
            meta: group.meta,
            body: (
              <TransactionTableBody
                rows={group.rows}
                columns={columns}
                categories={categories}
              />
            ),
          }))}
        />
      </div>
    </>
  );
}
