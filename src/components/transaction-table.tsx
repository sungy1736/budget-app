import { EditableRow } from "@/components/editable-row";
import {
  TABLE_MIN_WIDTH,
  TableColGroup,
  TableHeaderRow,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import type { Category, TransactionRow } from "@/lib/transactions";

/** 큰 화면용 거래 표. 열 순서는 보기마다 다르고, 줄을 눌러 그 자리에서 고칠 수 있다. */
export function TransactionTable({
  rows,
  columns,
  categories,
}: {
  rows: TransactionRow[];
  columns: ColumnKey[];
  categories: Category[];
}) {
  return (
    // relative: 표 안의 sr-only(절대 위치) 요소가 스크롤 영역 밖으로 나가 페이지 폭을 늘리지 않게 한다.
    <div className="relative overflow-x-auto">
      <table className={`w-full table-fixed border-collapse text-sm ${TABLE_MIN_WIDTH}`}>
        <TableColGroup columns={columns} />
        <thead>
          <TableHeaderRow columns={columns} />
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <EditableRow
              key={row.id}
              row={row}
              columns={columns}
              categories={categories}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
