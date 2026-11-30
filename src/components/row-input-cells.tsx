"use client";

import { useState, type ReactNode } from "react";
import {
  CELL_DIVIDER,
  type ColumnKey,
} from "@/components/transaction-table-columns";
import { selectableCategories } from "@/lib/category-options";
import { formatAmountInput } from "@/lib/format";
import type { Category } from "@/lib/transactions";
import {
  KIND_LABELS,
  MAX_ACCOUNT_LENGTH,
  MAX_FUND_ROUTE_LENGTH,
  MAX_MEMO_LENGTH,
  type TransactionKind,
  type TransactionType,
} from "@/lib/transaction-input";

export type RowInputValues = {
  /** 카테고리 id. 비어 있으면 아직 고르지 않은 것 */
  categoryId: string;
  kind: TransactionKind | "";
  memo: string;
  account: string;
  /** 쉼표가 들어간 표시용 금액 */
  amount: string;
  occurredOn: string;
  fundRoute: string;
};

const compactInput =
  "w-full min-w-0 rounded-lg border border-border bg-background px-2 py-1 text-sm font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent";

// 폰용. 글자가 16px보다 작으면 아이폰이 입력 칸을 누를 때 화면을 확대하므로 16px(text-base)로 둔다.
const touchInput =
  "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-base font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent";

// 계좌·자금행방 자동완성 목록(datalist)은 내역 화면에서 한 번만 그린다.
export const ACCOUNT_LIST_ID = "row-account-options";
export const ROUTE_LIST_ID = "row-route-options";

/**
 * 표의 한 줄을 입력 칸으로 그린 셀들. 표 맨 위 입력 행과 줄 바로 수정이 같이 쓴다.
 * formId를 주면 칸들이 표 바깥의 해당 <form>에 속한다(<tr> 안에는 form을 둘 수 없어서).
 */
export function RowInputCells({
  columns,
  type,
  categories,
  initial,
  formId,
  autoFocus = false,
  layout = "cells",
}: {
  columns: ColumnKey[];
  type: TransactionType;
  categories: Category[];
  initial: RowInputValues;
  formId?: string;
  /** 처음 나타날 때 카테고리 칸으로 커서를 옮긴다. */
  autoFocus?: boolean;
  /** cells: 표의 셀(큰 화면). fields: 이름표가 붙은 칸을 세로로 쌓은 폰용 입력 카드 */
  layout?: "cells" | "fields";
}) {
  const cellInput = layout === "fields" ? touchInput : compactInput;
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [kind, setKind] = useState(initial.kind);
  const [amount, setAmount] = useState(initial.amount);

  const visibleCategories = selectableCategories(categories, type, initial.categoryId);
  // 지출↔수입을 바꾸면 이전에 고른 카테고리가 목록에 없으므로 선택을 비운 것으로 본다.
  const selectedCategoryId = visibleCategories.some(
    (category) => String(category.id) === categoryId,
  )
    ? categoryId
    : "";

  const inputs: Record<ColumnKey, ReactNode> = {
    category: (
      <select
        name="categoryId"
        form={formId}
        required
        autoFocus={autoFocus && layout === "cells"}
        value={selectedCategoryId}
        onChange={(event) => setCategoryId(event.target.value)}
        aria-label="카테고리"
        className={`${cellInput} ${selectedCategoryId === "" ? "text-muted" : ""}`}
      >
        <option value="" disabled>
          선택
        </option>
        {visibleCategories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.icon ? `${category.icon} ` : ""}
            {category.name}
          </option>
        ))}
      </select>
    ),
    kind: (
      <select
        name="kind"
        form={formId}
        value={kind}
        onChange={(event) => setKind(event.target.value as TransactionKind | "")}
        aria-label="구분"
        className={`${cellInput} ${kind === "" ? "text-muted" : ""}`}
      >
        <option value="">없음</option>
        {(Object.keys(KIND_LABELS) as TransactionKind[]).map((value) => (
          <option key={value} value={value}>
            {KIND_LABELS[value]}
          </option>
        ))}
      </select>
    ),
    memo: (
      <input
        name="memo"
        form={formId}
        type="text"
        maxLength={MAX_MEMO_LENGTH}
        autoComplete="off"
        placeholder="내용"
        aria-label="내용"
        defaultValue={initial.memo}
        className={cellInput}
      />
    ),
    account: (
      <input
        name="account"
        form={formId}
        type="text"
        list={ACCOUNT_LIST_ID}
        maxLength={MAX_ACCOUNT_LENGTH}
        autoComplete="off"
        placeholder="계좌"
        aria-label="계좌"
        defaultValue={initial.account}
        className={cellInput}
      />
    ),
    amount: (
      <input
        name="amount"
        form={formId}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required
        placeholder="0"
        aria-label="금액"
        value={amount}
        onChange={(event) => setAmount(formatAmountInput(event.target.value))}
        className={`${cellInput} text-right tabular-nums`}
      />
    ),
    date: (
      <input
        name="occurredOn"
        form={formId}
        type="date"
        required
        defaultValue={initial.occurredOn}
        aria-label="날짜"
        className={cellInput}
      />
    ),
    route: (
      <input
        name="fundRoute"
        form={formId}
        type="text"
        list={ROUTE_LIST_ID}
        maxLength={MAX_FUND_ROUTE_LENGTH}
        autoComplete="off"
        placeholder="자금행방"
        aria-label="자금행방"
        defaultValue={initial.fundRoute}
        className={cellInput}
      />
    ),
  };

  if (layout === "fields") {
    const field = (column: ColumnKey, label: string, wide = false) => (
      <label key={column} className={wide ? "col-span-2" : ""}>
        <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
        {inputs[column]}
      </label>
    );
    return (
      <>
        <div className="grid grid-cols-2 gap-3">
          {field("category", "카테고리")}
          {field("amount", "금액")}
          {field("date", "날짜")}
          {field("memo", "내용")}
        </div>
        {/* 자주 쓰지 않는 칸은 접어 두어 카드가 길어지지 않게 한다. */}
        <details className="group mt-3">
          <summary className="cursor-pointer list-none text-sm font-medium text-muted focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span>
            구분·계좌·자금행방 입력
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {field("kind", "구분")}
            {field("account", "계좌")}
            {field("route", "자금행방", true)}
          </div>
        </details>
      </>
    );
  }

  return (
    <>
      {columns.map((column) => (
        <td key={column} className={`${CELL_DIVIDER} p-1.5`}>
          {inputs[column]}
        </td>
      ))}
    </>
  );
}
