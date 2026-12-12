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
import { formatPeriodLabel, getPeriod, periodKeyForDate, type PeriodSettings } from "@/lib/period";
import type { Category } from "@/lib/transactions";
import type { TransactionType } from "@/lib/transaction-input";

function AddButton({ large = false }: { large?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        large
          ? "w-full rounded-xl bg-accent py-3 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          : "w-full whitespace-nowrap rounded-lg bg-accent px-2 py-1 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      }
    >
      {pending ? (large ? "저장하는 중…" : "…") : large ? "저장" : "추가"}
    </button>
  );
}

/** 제목과 지출·수입 전환 버튼. 큰 화면의 입력 행과 폰의 입력 카드가 함께 쓴다. */
function InputHeader({
  isExpense,
  onToggle,
}: {
  isExpense: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span
        aria-hidden="true"
        className={`h-0.5 w-4 rounded-full ${isExpense ? "bg-expense" : "bg-income"}`}
      />
      <h2 className="text-lg font-bold">{isExpense ? "지출 입력" : "수입 입력"}</h2>
      <button
        type="button"
        onClick={onToggle}
        className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
      >
        {isExpense ? "수입으로 전환" : "지출로 전환"}
      </button>
    </div>
  );
}

/**
 * 내역 화면 위의 거래 입력.
 * 큰 화면(768px~)은 표 맨 위의 한 줄이고 Enter로 추가한다.
 * 폰은 이름표가 붙은 입력 카드이고, 자주 쓰지 않는 칸(구분·계좌·자금행방)은 접어 둔다.
 * 두 모양은 같은 저장 동작과 상태를 쓰고, 화면 폭에 따라 하나만 보인다.
 */
export function QuickAddRow({
  categories,
  today,
  month,
  settings,
}: {
  categories: Category[];
  today: string;
  /** 지금 내역 화면에 보이는 기간 이름(시작하는 달 YYYY-MM) */
  month: string;
  /** 기간 설정. 저장한 거래가 다른 기간에 속할 때 그 기간으로 가는 링크를 만드는 데 쓴다. */
  settings: PeriodSettings;
}) {
  const [state, formAction] = useActionState(quickAddTransaction, {
    error: null,
    saveCount: 0,
    lastDate: null,
  });
  const [type, setType] = useState<TransactionType>("expense");
  // 방금 저장한 거래가 속한 기간(설정한 시작일 기준)
  const savedMonth = state.lastDate ? periodKeyForDate(settings, state.lastDate) : null;
  const isExpense = type === "expense";
  const toggleType = () => setType(isExpense ? "income" : "expense");

  const initial = {
    categoryId: "",
    kind: "" as const,
    memo: "",
    account: "",
    amount: "",
    occurredOn: state.lastDate ?? today,
    fundRoute: "",
  };

  const messages = (
    <>
      {state.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-expense">
          {state.error}
        </p>
      )}
      {!state.error && savedMonth && savedMonth !== month && (
        <p role="status" className="mt-2 text-sm text-muted">
          {formatPeriodLabel(getPeriod(settings, savedMonth))} 거래로 저장했어요.{" "}
          <Link
            href={`/history?month=${savedMonth}`}
            className="font-medium text-accent underline"
          >
            그 달 보기
          </Link>
        </p>
      )}
    </>
  );

  return (
    <>
      <form action={formAction} className="mb-8 hidden md:block" aria-label="거래 빠른 입력">
        <input type="hidden" name="type" value={type} />
        <InputHeader isExpense={isExpense} onToggle={toggleType} />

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
                  initial={initial}
                />
                <td className={`${CELL_DIVIDER} p-1.5`}>
                  <AddButton />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        {messages}
      </form>

      <form action={formAction} className="mb-6 md:hidden" aria-label="거래 입력">
        <input type="hidden" name="type" value={type} />
        <InputHeader isExpense={isExpense} onToggle={toggleType} />

        <div className="rounded-2xl border border-border bg-surface/50 p-4">
          {/* key가 바뀌면(저장될 때마다) 새로 만들어져 모든 칸이 비워진다. */}
          <div key={state.saveCount}>
            <RowInputCells
              columns={INPUT_COLUMNS}
              type={type}
              categories={categories}
              initial={initial}
              layout="fields"
            />
          </div>
          <div className="mt-4">
            <AddButton large />
          </div>
        </div>
        {messages}
      </form>
    </>
  );
}
