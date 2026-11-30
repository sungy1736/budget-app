import { KindBadge } from "@/components/kind-badge";
import {
  CELL_DIVIDER,
  CellIcon,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import { formatMonthDay } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { TransactionRow } from "@/lib/transactions";

export const cellClass = `${CELL_DIVIDER} px-3 py-1.5 font-semibold`;

/** 표의 읽기 전용 셀. 서버·클라이언트 어디서든 쓸 수 있는 순수 컴포넌트다. */
export function ViewCell({ column, row }: { column: ColumnKey; row: TransactionRow }) {
  switch (column) {
    case "category":
      return (
        <td className={`${cellClass} truncate`}>
          {row.categoryIcon && <span className="mr-1.5">{row.categoryIcon}</span>}
          {row.categoryName}
        </td>
      );
    case "kind":
      return (
        <td className={cellClass}>
          <KindBadge kind={row.kind} />
        </td>
      );
    case "memo":
      return (
        <td className={cellClass} title={row.memo}>
          {row.memo && (
            <span className="flex items-center gap-1.5">
              <span className="text-muted">
                <CellIcon kind="memo" />
              </span>
              <span className="truncate">{row.memo}</span>
            </span>
          )}
        </td>
      );
    case "account":
      return (
        <td className={cellClass} title={row.account}>
          {row.account && (
            <span className="flex items-center gap-1.5">
              <span className="text-muted">
                <CellIcon kind="account" />
              </span>
              <span className="truncate">{row.account}</span>
            </span>
          )}
        </td>
      );
    case "amount":
      // 지출은 숫자만, 수입은 파란색 +로 구분한다.
      return (
        <td
          className={`${cellClass} text-right tabular-nums ${
            row.type === "income" ? "text-income" : ""
          }`}
        >
          {row.type === "income" && "+"}
          {formatNumber(row.amount)}
        </td>
      );
    case "date":
      return <td className={cellClass}>{formatMonthDay(row.occurredOn)}</td>;
    case "route":
      return (
        <td className={`${cellClass} truncate`} title={row.fundRoute}>
          {row.fundRoute}
        </td>
      );
  }
}
