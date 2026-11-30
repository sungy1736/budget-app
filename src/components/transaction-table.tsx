import { EditableRow } from "@/components/editable-row";
import {
  TABLE_MIN_WIDTH,
  TableColGroup,
  TableHeaderRow,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import type { RowGroup } from "@/lib/history-view";
import type { Category } from "@/lib/transactions";

/**
 * 큰 화면용 거래 표. 날짜별 묶음마다 제목 줄을 두고, 표 머리글은 한 번만 보여 준다.
 * 줄을 눌러 그 자리에서 고칠 수 있다.
 */
export function TransactionTable({
  groups,
  columns,
  categories,
}: {
  groups: RowGroup[];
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
        {groups.map((group) => (
          <tbody key={group.key} className="divide-y divide-border">
            <tr>
              <th
                scope="colgroup"
                colSpan={columns.length + 1}
                className="border-b border-border bg-surface/60 px-3 py-1.5 text-left font-semibold"
              >
                {group.label}
                {group.meta && (
                  <span className="ml-2 font-normal text-muted">{group.meta}</span>
                )}
              </th>
            </tr>
            {group.rows.map((row) => (
              <EditableRow
                key={row.id}
                row={row}
                columns={columns}
                categories={categories}
              />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
