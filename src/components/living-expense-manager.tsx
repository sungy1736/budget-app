"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import {
  createLivingExpense,
  deleteLivingExpense,
  updateLivingExpense,
  type LivingAddState,
} from "@/app/living/actions";
import { formatDayLabel, formatMonthLabel } from "@/lib/date";
import { formatAmountInput, formatWon } from "@/lib/format";
import { totalsByDate, type LivingExpense } from "@/lib/living-calc";
import { MAX_MEMO_LENGTH } from "@/lib/transaction-input";

// 폰에서 입력 칸을 눌러도 화면이 확대되지 않도록 글자를 16px(text-base)로 둔다.
const fieldClass =
  "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-base font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent";
const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function FieldLabel({ children }: { children: string }) {
  return <span className="mb-1 block text-xs font-medium text-muted">{children}</span>;
}

/** 쉼표를 넣어 가며 금액을 입력하는 칸 */
function AmountField({
  name = "amount",
  value,
  onChange,
}: {
  name?: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <input
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      required
      placeholder="0"
      aria-label="금액"
      value={value}
      onChange={(event) => onChange(formatAmountInput(event.target.value))}
      className={`${fieldClass} text-right tabular-nums`}
    />
  );
}

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl bg-accent py-3 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {pending ? "저장하는 중…" : "추가"}
    </button>
  );
}

/** 입력 칸 묶음. 저장되면 key가 바뀌어 내용·금액 칸이 비워진다. */
function AddFields({ defaultDate }: { defaultDate: string }) {
  const [amount, setAmount] = useState("");
  return (
    <div className="grid grid-cols-2 gap-3">
      <label>
        <FieldLabel>날짜</FieldLabel>
        <input name="spentOn" type="date" required defaultValue={defaultDate} className={fieldClass} />
      </label>
      <label>
        <FieldLabel>금액</FieldLabel>
        <AmountField value={amount} onChange={setAmount} />
      </label>
      <label className="col-span-2">
        <FieldLabel>내용</FieldLabel>
        <input
          name="memo"
          type="text"
          maxLength={MAX_MEMO_LENGTH}
          autoComplete="off"
          placeholder="예: 마트 장보기"
          className={fieldClass}
        />
      </label>
    </div>
  );
}

function AddForm({ month, today }: { month: string; today: string }) {
  const [state, formAction] = useActionState(createLivingExpense, {
    error: null,
    saveCount: 0,
    lastDate: null,
  } satisfies LivingAddState);
  // 보고 있는 달이 이번 달이면 오늘, 아니면 그 달 1일을 기본 날짜로 한다. 저장한 뒤에는 방금 쓴 날짜를 이어서 쓴다.
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;
  const savedMonth = state.lastDate?.slice(0, 7) ?? null;

  return (
    <form
      action={formAction}
      aria-label="생활비 사용 내역 입력"
      className="mb-6 rounded-2xl border border-border bg-surface/50 p-4"
    >
      <h2 className="mb-3 font-bold">사용 내역 추가</h2>
      <AddFields key={state.saveCount} defaultDate={state.lastDate ?? defaultDate} />
      <div className="mt-4">
        <AddButton />
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-sm font-medium text-expense">
          {state.error}
        </p>
      )}
      {!state.error && savedMonth && savedMonth !== month && (
        <p role="status" className="mt-2 text-sm text-muted">
          {formatMonthLabel(savedMonth)} 내역으로 저장했어요.{" "}
          <Link href={`/living?month=${savedMonth}`} className="font-medium text-accent underline">
            그 달 보기
          </Link>
        </p>
      )}
    </form>
  );
}

/** 사용 내역 한 줄. 보기, 수정, 삭제 확인 세 가지 모양이 있다. */
function ExpenseRow({ item }: { item: LivingExpense }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(item.spentOn);
  const [amount, setAmount] = useState(formatAmountInput(String(item.amount)));
  const [memo, setMemo] = useState(item.memo);

  function open(next: "edit" | "delete") {
    setError(null);
    setDate(item.spentOn);
    setAmount(formatAmountInput(String(item.amount)));
    setMemo(item.memo);
    setMode(next);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateLivingExpense(item.id, date, amount, memo);
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteLivingExpense(item.id);
      // 성공하면 목록이 다시 그려지면서 이 줄이 사라진다.
      if (!result.ok) setError(result.error);
    });
  }

  if (mode === "edit") {
    return (
      <form
        className="flex flex-col gap-3 px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label>
            <FieldLabel>날짜</FieldLabel>
            <input
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label>
            <FieldLabel>금액</FieldLabel>
            <AmountField name="editAmount" value={amount} onChange={setAmount} />
          </label>
          <label className="col-span-2">
            <FieldLabel>내용</FieldLabel>
            <input
              type="text"
              value={memo}
              maxLength={MAX_MEMO_LENGTH}
              onChange={(event) => setMemo(event.target.value)}
              autoComplete="off"
              className={fieldClass}
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-expense">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => setMode("view")}
            className={smallButton}
          >
            취소
          </button>
          <button
            type="submit"
            disabled={pending}
            className="shrink-0 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {pending ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    );
  }

  if (mode === "delete") {
    return (
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-sm font-medium">
          &lsquo;{item.memo || "내용 없음"}&rsquo; {formatWon(item.amount)}을 삭제할까요? 되돌릴 수
          없어요.
        </p>
        {error && (
          <p role="alert" className="text-sm font-medium text-expense">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => setMode("view")}
            className={smallButton}
          >
            취소
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={remove}
            className={`${smallButton} border-expense text-expense`}
          >
            {pending ? "삭제하는 중…" : "삭제"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      <span className={`min-w-0 flex-1 truncate ${item.memo ? "" : "text-muted"}`}>
        {item.memo || "내용 없음"}
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{formatWon(item.amount)}</span>
      <button
        type="button"
        aria-label={`${item.memo || "내용 없음"} 수정`}
        onClick={() => open("edit")}
        className={smallButton}
      >
        수정
      </button>
      <button
        type="button"
        aria-label={`${item.memo || "내용 없음"} 삭제`}
        onClick={() => open("delete")}
        className={`${smallButton} text-expense`}
      >
        삭제
      </button>
    </div>
  );
}

/** 사용 내역 추가 폼. 달이 바뀌면 입력 상태를 새로 시작한다(key). */
export function LivingExpenseForm({ month, today }: { month: string; today: string }) {
  return <AddForm key={month} month={month} today={today} />;
}

/**
 * 사용 내역 목록. 날짜별로 묶어 그날 합계를 보여 주고,
 * 줄마다 그 자리에서 수정하거나 삭제(확인 후)할 수 있다.
 */
export function LivingExpenseList({
  month,
  expenses,
}: {
  month: string;
  /** 보고 있는 달의 사용 내역(최신 날짜순) */
  expenses: LivingExpense[];
}) {
  const days = totalsByDate(expenses);

  return (
    <section aria-label="사용 내역" className="mb-6">
      <h2 className="mb-3 text-lg font-bold">
        {formatMonthLabel(month)} 사용 내역{" "}
        <span className="text-sm font-normal text-muted">{expenses.length}건</span>
      </h2>

      {days.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          이 달에 입력한 사용 내역이 없어요. 위에서 추가해 보세요.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {days.map((day) => (
            <section key={day.date} aria-label={formatDayLabel(day.date)}>
              <h3 className="mb-1.5 flex items-baseline justify-between gap-2 px-1 text-sm font-bold">
                <span>{formatDayLabel(day.date)}</span>
                <span className="font-semibold tabular-nums text-muted">
                  {formatWon(day.total)}
                </span>
              </h3>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                {expenses
                  .filter((item) => item.spentOn === day.date)
                  .map((item) => (
                    <li key={item.id}>
                      <ExpenseRow item={item} />
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
