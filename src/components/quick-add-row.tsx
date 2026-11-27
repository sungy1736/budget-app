"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { quickAddTransaction } from "@/app/new/actions";
import { RowInputCells } from "@/components/row-input-cells";
import {
  CELL_DIVIDER,
  INPUT_COLUMNS,
  TABLE_MIN_WIDTH,
  TableColGroup,
  TableHeaderRow,
} from "@/components/transaction-table-columns";
import { formatMonthLabel } from "@/lib/date";
import type { Category } from "@/lib/transactions";
import type { TransactionType } from "@/lib/transaction-input";

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full whitespace-nowrap rounded-lg bg-accent px-2 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {pending ? "…" : "추가"}
    </button>
  );
}

/**
 * 큰 화면에서 표 맨 위에 놓이는 입력 행. 열마다 바로 입력하고 Enter로 추가한다.
 * 제목 옆 버튼으로 지출 입력과 수입 입력을 전환한다.
 * 폰에서는 숨기고, 하단 + 버튼의 등록 화면을 쓴다.
 */
export function QuickAddRow({
  categories,
  today,
  month,
}: {
  categories: Category[];
  today: string;
  /** 지금 내역 화면에 보이는 달(YYYY-MM) */
  month: string;
}) {
  const [state, formAction] = useActionState(quickAddTransaction, {
    error: null,
    saveCount: 0,
    lastDate: null,
  });
  const [type, setType] = useState<TransactionType>("expense");
  const savedMonth = state.lastDate?.slice(0, 7) ?? null;
  const isExpense = type === "expense";

  return (
    <form action={formAction} className="mb-8 hidden md:block" aria-label="거래 빠른 입력">
      <input type="hidden" name="type" value={type} />

      <div className="mb-3 flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`h-0.5 w-4 rounded-full ${isExpense ? "bg-expense" : "bg-income"}`}
        />
        <h2 className="text-lg font-bold">{isExpense ? "지출 입력" : "수입 입력"}</h2>
        <button
          type="button"
          onClick={() => setType(isExpense ? "income" : "expense")}
          className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {isExpense ? "수입으로 전환" : "지출로 전환"}
        </button>
      </div>

      <div className="relative overflow-x-auto rounded-2xl border border-border bg-surface/50">
        <table className={`w-full table-fixed border-collapse ${TABLE_MIN_WIDTH}`}>
          <TableColGroup columns={INPUT_COLUMNS} />
          <thead>
            <TableHeaderRow columns={INPUT_COLUMNS} />
          </thead>
          <tbody>
            {/* key가 바뀌면(저장될 때마다) 새로 만들어져 모든 칸이 비워진다. */}
            <tr key={state.saveCount}>
              <RowInputCells
                columns={INPUT_COLUMNS}
                type={type}
                categories={categories}
                // 저장 직후에는 바로 다음 거래를 입력할 수 있게 카테고리 칸으로 커서를 옮긴다.
                autoFocus={state.saveCount > 0}
                initial={{
                  categoryId: "",
                  kind: "",
                  memo: "",
                  account: "",
                  amount: "",
                  occurredOn: state.lastDate ?? today,
                  fundRoute: "",
                }}
              />
              <td className={`${CELL_DIVIDER} p-1.5`}>
                <AddButton />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {state.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-expense">
          {state.error}
        </p>
      )}
      {!state.error && savedMonth && savedMonth !== month && (
        <p role="status" className="mt-2 text-sm text-muted">
          {formatMonthLabel(savedMonth)} 거래로 저장했어요.{" "}
          <Link
            href={`/?view=input&month=${savedMonth}`}
            className="font-medium text-accent underline"
          >
            그 달 보기
          </Link>
        </p>
      )}
    </form>
  );
}
