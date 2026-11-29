"use client";

import { useActionState, useState } from "react";
import { formatAmountInput } from "@/lib/format";
import { selectableCategories } from "@/lib/category-options";
import type { Category, Suggestions } from "@/lib/transactions";
import {
  KIND_LABELS,
  MAX_ACCOUNT_LENGTH,
  MAX_FUND_ROUTE_LENGTH,
  MAX_MEMO_LENGTH,
  type FormState,
  type TransactionKind,
  type TransactionType,
} from "@/lib/transaction-input";

export type TransactionFormValues = {
  type: TransactionType;
  /** 카테고리 id. 아직 고르지 않았으면 빈 문자열 */
  categoryId: string;
  /** 쉼표가 들어간 표시용 금액. 비어 있을 수 있다. */
  amount: string;
  occurredOn: string;
  memo: string;
  /** "fixed" | "variable" | "" (선택 안 함) */
  kind: TransactionKind | "";
  account: string;
  fundRoute: string;
};

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: "expense", label: "지출" },
  { value: "income", label: "수입" },
];

// 글자 크기를 16px 미만으로 줄이면 iOS 사파리가 입력 시 화면을 확대하므로 text-base를 유지한다.
const fieldClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base outline-none transition-colors focus:border-accent";

const labelClass = "mb-1 block text-xs font-medium text-muted";

function SelectChevron() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function TransactionForm({
  categories,
  suggestions,
  initial,
  action,
  submitLabel = "저장",
}: {
  categories: Category[];
  suggestions: Suggestions;
  initial: TransactionFormValues;
  action: (previousState: FormState, formData: FormData) => Promise<FormState>;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });

  // 저장에 실패해도 입력한 값이 사라지지 않도록 모두 상태로 관리한다.
  const [type, setType] = useState<TransactionType>(initial.type);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [amount, setAmount] = useState(initial.amount);
  const [date, setDate] = useState(initial.occurredOn);
  const [memo, setMemo] = useState(initial.memo);
  const [kind, setKind] = useState(initial.kind);
  const [account, setAccount] = useState(initial.account);
  const [fundRoute, setFundRoute] = useState(initial.fundRoute);

  const visibleCategories = selectableCategories(categories, type, initial.categoryId);

  function changeType(next: TransactionType) {
    if (next === type) return;
    setType(next);
    setCategoryId(""); // 수입/지출이 바뀌면 카테고리 목록도 달라지므로 다시 고른다.
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
        <legend className="sr-only">거래 유형</legend>
        {TYPE_OPTIONS.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name="type"
              value={option.value}
              checked={type === option.value}
              onChange={() => changeType(option.value)}
              className="peer sr-only"
            />
            <span className="block rounded-lg py-2 text-center text-sm font-medium text-muted transition-colors peer-checked:bg-background peer-checked:font-semibold peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
              {option.label}
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex items-baseline gap-2 border-b border-border pb-2 focus-within:border-accent">
        <label htmlFor="amount" className="sr-only">
          금액
        </label>
        <input
          id="amount"
          name="amount"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          required
          value={amount}
          onChange={(event) => setAmount(formatAmountInput(event.target.value))}
          className="min-w-0 flex-1 bg-transparent text-right text-3xl font-bold outline-none placeholder:text-muted/50"
        />
        <span className="text-xl font-bold">원</span>
      </div>

      {/* 카테고리와 날짜를 한 줄에 둔다. 날짜 칸은 내용 폭만큼, 나머지는 카테고리가 차지한다. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <div>
          <label htmlFor="categoryId" className={labelClass}>
            카테고리
          </label>
          <div className="relative">
            <select
              id="categoryId"
              name="categoryId"
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={`${fieldClass} appearance-none pr-9 ${
                categoryId === "" ? "text-muted" : ""
              }`}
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
            <SelectChevron />
          </div>
        </div>

        <div>
          <label htmlFor="occurredOn" className={labelClass}>
            날짜
          </label>
          <input
            id="occurredOn"
            name="occurredOn"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="kind" className={labelClass}>
            구분
          </label>
          <div className="relative">
            <select
              id="kind"
              name="kind"
              value={kind}
              onChange={(event) => setKind(event.target.value as TransactionKind | "")}
              className={`${fieldClass} appearance-none pr-9 ${kind === "" ? "text-muted" : ""}`}
            >
              <option value="">없음</option>
              {(Object.keys(KIND_LABELS) as TransactionKind[]).map((value) => (
                <option key={value} value={value}>
                  {KIND_LABELS[value]}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>

        <div>
          <label htmlFor="account" className={labelClass}>
            계좌
          </label>
          <input
            id="account"
            name="account"
            type="text"
            list="form-account-options"
            maxLength={MAX_ACCOUNT_LENGTH}
            autoComplete="off"
            placeholder="예: 기업"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="fundRoute" className={labelClass}>
          자금행방
        </label>
        <input
          id="fundRoute"
          name="fundRoute"
          type="text"
          list="form-route-options"
          maxLength={MAX_FUND_ROUTE_LENGTH}
          autoComplete="off"
          placeholder="예: 기업 > 신한"
          value={fundRoute}
          onChange={(event) => setFundRoute(event.target.value)}
          className={fieldClass}
        />
      </div>

      <div>
        <label htmlFor="memo" className={labelClass}>
          내용
        </label>
        <input
          id="memo"
          name="memo"
          type="text"
          maxLength={MAX_MEMO_LENGTH}
          autoComplete="off"
          placeholder="예: 점심, 교통카드 충전"
          value={memo}
          onChange={(event) => setMemo(event.target.value)}
          className={fieldClass}
        />
      </div>

      <datalist id="form-account-options">
        {suggestions.accounts.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <datalist id="form-route-options">
        {suggestions.fundRoutes.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>

      {state.error && (
        <p role="alert" className="text-sm font-medium text-expense">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-accent py-3 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {pending ? "저장하는 중…" : submitLabel}
      </button>
    </form>
  );
}
