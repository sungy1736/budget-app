"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import {
  deleteTransactionInline,
  updateTransactionInline,
} from "@/app/edit/actions";
import { RowInputCells } from "@/components/row-input-cells";
import { ViewCell } from "@/components/transaction-cells";
import {
  CELL_DIVIDER,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import { formatNumber, formatWon } from "@/lib/format";
import type { Category, TransactionRow } from "@/lib/transactions";

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // 선 굵기를 화면 크기와 상관없이 항상 2px로 그려, 작은 아이콘이 흐리거나 깨져 보이지 않게 한다.
      className="size-4 [&_*]:[vector-effect:non-scaling-stroke]"
    >
      {children}
    </svg>
  );
}

// shrink-0: 칸이 좁아도 버튼이 찌그러져 타원이 되지 않게 한다. 세 버튼(저장·취소·삭제)이 6.5rem 칸 안에 들어가는 크기다.
const iconButton =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label="저장"
      title="저장 (Enter)"
      className={`${iconButton} bg-accent text-accent-foreground hover:opacity-90`}
    >
      <Svg>
        <path d="m20 6-11 11-5-5" />
      </Svg>
    </button>
  );
}

/**
 * 표의 한 줄. 줄이나 연필 아이콘을 누르면 그 자리에서 입력 칸으로 바뀌고,
 * 저장(Enter)·취소(Esc)·삭제를 줄 안에서 처리한다.
 */
export function EditableRow({
  row,
  columns,
  categories,
}: {
  row: TransactionRow;
  columns: ColumnKey[];
  categories: Category[];
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();
  const formId = useId();
  // 데이터 칸 + 맨 오른쪽 버튼 칸
  const columnCount = columns.length + 1;

  function startEdit() {
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setConfirmingDelete(false);
    setError(null);
  }

  if (!editing) {
    return (
      <tr
        onClick={startEdit}
        className="cursor-pointer transition-colors hover:bg-surface"
      >
        {columns.map((column) => (
          <ViewCell key={column} column={column} row={row} />
        ))}
        <td className={`${CELL_DIVIDER} px-1 py-0.5 text-center`}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              startEdit();
            }}
            aria-label={`${row.categoryName} ${formatWon(row.amount)} 수정`}
            className={`${iconButton} text-muted hover:bg-background hover:text-foreground`}
          >
            <Svg>
              <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
              <path d="m15 5 4 4" />
            </Svg>
          </button>
        </td>
      </tr>
    );
  }

  return (
    <>
      <tr
        onKeyDown={(event) => {
          if (event.key === "Escape") cancel();
        }}
        className="bg-surface/60"
      >
        <RowInputCells
          columns={columns}
          type={row.type}
          categories={categories}
          autoFocus
          formId={formId}
          initial={{
            categoryId: String(row.categoryId),
            kind: row.kind ?? "",
            memo: row.memo,
            account: row.account,
            amount: formatNumber(row.amount),
            occurredOn: row.occurredOn,
            fundRoute: row.fundRoute,
          }}
        />
        <td className={`${CELL_DIVIDER} p-1.5`}>
          {/* <tr> 안에는 form을 둘 수 없어서, 칸들은 form 속성으로 이 폼에 속하게 했다. */}
          <form
            id={formId}
            action={async (formData) => {
              const result = await updateTransactionInline(row.id, formData);
              if (result.error) setError(result.error);
              else cancel();
            }}
            className="flex items-center justify-center gap-0.5"
          >
            <input type="hidden" name="type" value={row.type} />
            <SaveButton />
            <button
              type="button"
              onClick={cancel}
              aria-label="취소"
              title="취소 (Esc)"
              className={`${iconButton} text-muted hover:bg-background hover:text-foreground`}
            >
              <Svg>
                <path d="M18 6 6 18M6 6l12 12" />
              </Svg>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label="삭제"
              title="삭제"
              className={`${iconButton} text-expense hover:bg-background`}
            >
              <Svg>
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </Svg>
            </button>
          </form>
        </td>
      </tr>

      {confirmingDelete && (
        <tr className="bg-surface/60">
          <td colSpan={columnCount} className="px-3 py-2">
            <div className="flex items-center justify-end gap-2 text-sm">
              <span role="alert" className="font-medium">
                이 거래를 삭제할까요? 삭제하면 되돌릴 수 없어요.
              </span>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={deleting}
                className="rounded-lg border border-border px-3 py-1.5 font-medium transition-colors hover:border-accent disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent"
              >
                취소
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() =>
                  startDelete(async () => {
                    const result = await deleteTransactionInline(row.id);
                    if (result.error) {
                      setError(result.error);
                      setConfirmingDelete(false);
                    }
                  })
                }
                className="rounded-lg bg-expense px-3 py-1.5 font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-expense"
              >
                {deleting ? "삭제하는 중…" : "삭제"}
              </button>
            </div>
          </td>
        </tr>
      )}

      {error && (
        <tr className="bg-surface/60">
          <td colSpan={columnCount} className="px-3 pb-2">
            <p role="alert" className="text-sm font-medium text-expense">
              {error}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
