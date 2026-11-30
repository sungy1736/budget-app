import { EditableRow } from "@/components/editable-row";
import {
  TableColGroup,
  TableHeaderRow,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import type { Category, TransactionRow } from "@/lib/transactions";

// 큰 화면의 거래 표는 머리글 표 하나와 날짜별 본문 표 여러 개로 이루어진다.
// 모든 표가 같은 열 폭(colgroup)과 table-fixed를 쓰므로 세로로 열이 맞는다.
// 날짜별로 표를 나눈 이유는 날짜 묶음을 위아래로 접고 펼치는 애니메이션을 주기 위해서다.

const TABLE_CLASS = "w-full table-fixed border-collapse text-sm";

/** 표 머리글(열 이름)만 있는 표. 맨 위에 한 번만 둔다. */
export function TransactionTableHead({ columns }: { columns: ColumnKey[] }) {
  return (
    <table className={TABLE_CLASS}>
      <TableColGroup columns={columns} />
      <thead>
        <TableHeaderRow columns={columns} />
      </thead>
    </table>
  );
}

/** 한 날짜의 거래 줄들. 줄을 눌러 그 자리에서 고칠 수 있다. */
export function TransactionTableBody({
  rows,
  columns,
  categories,
}: {
  rows: TransactionRow[];
  columns: ColumnKey[];
  categories: Category[];
}) {
  return (
    <table className={TABLE_CLASS}>
      <TableColGroup columns={columns} />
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
  );
}
