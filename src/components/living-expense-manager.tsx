"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { createLivingExpenses, deleteLivingExpense, updateLivingExpense } from "@/app/living/actions";
import { CollapsibleGroups } from "@/components/collapsible-groups";
import { selectableCategories } from "@/lib/category-options";
import type { Category } from "@/lib/transactions";
import {
  LIVING_GRID_TEMPLATE,
  LivingHeaderCells,
  LivingTableBody,
  LivingTableHead,
} from "@/components/living-table";
import { formatDayLabel } from "@/lib/date";
import { formatPeriodLabel, getPeriod, inPeriod, type Period, type PeriodSettings } from "@/lib/period";
import { formatAmountInput, formatWon } from "@/lib/format";
import { totalsByDate, type LivingExpense } from "@/lib/living-calc";
import { MAX_LIVING_ROWS } from "@/lib/living-input";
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

/** 입력 중인 한 줄. key는 화면에서 줄을 구별하는 번호다. */
type DraftRow = { key: number; categoryId: string; date: string; amount: string; memo: string };

const START_ROWS = 1;
let draftKey = 0;
function newRow(date: string, categoryId = ""): DraftRow {
  draftKey += 1;
  return { key: draftKey, categoryId, date, amount: "", memo: "" };
}
/** 금액도 내용도 비어 있으면 입력하지 않은 줄로 보고 건너뛴다. */
function isFilled(row: DraftRow): boolean {
  return row.amount !== "" || row.memo.trim() !== "";
}

/**
 * 사용 내역을 여러 줄 입력해 한 번에 등록하는 입력 표.
 * 큰 화면은 내역 화면의 입력 표와 같은 모양(머리글 아이콘, 열 구분선)으로 한 줄에 내용·금액·날짜가 놓이고,
 * 폰은 내용을 위에, 금액·날짜를 아래에 둔 카드 줄이 된다. 같은 상태를 쓰므로 입력 칸은 하나만 그려진다.
 */
function AddForm({
  period,
  settings,
  today,
  categories,
}: {
  /** 지금 보고 있는 기간. 입력 날짜의 기본값은 오늘(기간 안이면) 또는 기간의 첫날이다. */
  period: Period;
  /** 기간 설정. 저장한 날짜가 다른 기간에 속할 때 그 기간 이름을 알려 주는 데 쓴다. */
  settings: PeriodSettings;
  today: string;
  /** 설정 > 카테고리의 카테고리(지출 카테고리 중 숨기지 않은 것만 고를 수 있다) */
  categories: Category[];
}) {
  const choices = selectableCategories(categories, "expense", "");
  // 보고 있는 기간이 오늘을 포함하면 오늘, 아니면 그 기간의 첫날을 기본 날짜로 한다.
  const defaultDate = inPeriod(period, today) ? today : period.start;
  const [rows, setRows] = useState<DraftRow[]>(() =>
    Array.from({ length: START_ROWS }, () => newRow(defaultDate)),
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<{ message: string; key: number | null } | null>(null);
  const [savedMonths, setSavedMonths] = useState<string[] | null>(null);
  // 방금 추가한 줄의 내용 칸으로 이동하기 위한 줄 번호
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const filled = rows.filter(isFilled);
  const total = filled.reduce((sum, row) => sum + (Number(row.amount.replace(/\D/g, "")) || 0), 0);

  function updateRow(key: number, patch: Partial<DraftRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addRow() {
    if (rows.length >= MAX_LIVING_ROWS) return;
    // 새 줄은 바로 윗줄의 날짜와 카테고리를 이어서 쓴다(같은 날·같은 종류를 연달아 입력하기 쉽다).
    const previous = rows[rows.length - 1];
    const row = newRow(previous?.date ?? defaultDate, previous?.categoryId ?? "");
    setRows((current) => [...current, row]);
    setFocusKey(row.key);
  }

  function removeRow(key: number) {
    setRows((current) => {
      const left = current.filter((row) => row.key !== key);
      // 마지막 한 줄은 지우지 않고 비운다.
      return left.length > 0 ? left : [newRow(defaultDate)];
    });
  }

  function focusCell(rowIndex: number, cell: "memo" | "amount") {
    formRef.current
      ?.querySelector<HTMLElement>(`[data-row-index="${rowIndex}"][data-cell="${cell}"]`)
      ?.focus();
  }

  function submit() {
    if (filled.length === 0) {
      setError({ message: "금액을 입력한 줄이 없어요.", key: null });
      return;
    }
    setError(null);
    setSavedMonths(null);
    startTransition(async () => {
      const result = await createLivingExpenses(
        filled.map((row) => ({
          spentOn: row.date,
          amount: row.amount,
          memo: row.memo,
          categoryId: row.categoryId,
        })),
      );
      if (!result.ok) {
        const bad = result.rowIndex === undefined ? null : (filled[result.rowIndex] ?? null);
        const position = bad ? rows.findIndex((row) => row.key === bad.key) + 1 : 0;
        setError({
          message: bad ? `${position}번째 줄: ${result.error}` : result.error,
          key: bad?.key ?? null,
        });
        return;
      }
      // 저장했으면 입력 줄을 비운다. 날짜·카테고리는 마지막으로 쓴 값을 이어서 쓴다.
      const last = filled[filled.length - 1];
      setRows(Array.from({ length: START_ROWS }, () => newRow(last.date, last.categoryId)));
      setSavedMonths(result.months);
    });
  }

  const otherMonths = savedMonths?.filter((saved) => saved !== period.key) ?? [];

  // 큰 화면에서는 칸마다 왼쪽 구분선과 안쪽 여백을 주어 표처럼 보이게 한다.
  const cell = `md:border-l md:border-border md:p-1.5`;
  // 폰은 16px(text-base): 그보다 작으면 아이폰이 입력 칸을 누를 때 화면을 확대한다.
  const input =
    "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-base font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent md:rounded-lg md:px-2 md:py-1 md:text-sm";

  return (
    <form
      ref={formRef}
      aria-label="생활비 사용 내역 입력"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mb-8"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-expense" />
        <h2 className="text-lg font-bold">사용 내역 입력</h2>
        <span className="basis-full text-sm text-muted md:basis-auto">
          여러 건을 입력해 한 번에 등록해요. 비워 둔 줄은 건너뛰어요. 카테고리는{" "}
          <Link href="/settings/categories" className="font-medium text-accent underline">
            설정 &gt; 카테고리
          </Link>
          에서 추가해요.
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface/50">
        {/* 열 이름: 큰 화면에서만 보인다(폰은 칸마다 안내 글자가 있다). */}
        <div
          aria-hidden="true"
          className={`hidden border-b border-border text-sm text-muted md:grid ${LIVING_GRID_TEMPLATE}`}
        >
          <LivingHeaderCells />
        </div>

        <ul className="divide-y divide-border">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-2 p-2.5 md:gap-0 md:p-0 ${LIVING_GRID_TEMPLATE} ${
                error?.key === row.key ? "bg-expense/10" : ""
              }`}
            >
              <div className="md:border-l-0 md:p-1.5">
                <select
                  aria-label={`${index + 1}번째 카테고리`}
                  data-row-index={index}
                  data-cell="category"
                  value={row.categoryId}
                  disabled={pending}
                  onChange={(event) => updateRow(row.key, { categoryId: event.target.value })}
                  className={`${input} ${row.categoryId === "" ? "text-muted" : ""}`}
                >
                  <option value="">카테고리</option>
                  {choices.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon ? `${category.icon} ` : ""}
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 md:col-span-1 md:border-l md:border-border md:p-1.5">
                <input
                  type="text"
                  maxLength={MAX_MEMO_LENGTH}
                  autoComplete="off"
                  placeholder="사용처 (예: 이마트)"
                  aria-label={`${index + 1}번째 사용처`}
                  data-row-index={index}
                  data-cell="memo"
                  autoFocus={row.key === focusKey}
                  value={row.memo}
                  disabled={pending}
                  onChange={(event) => updateRow(row.key, { memo: event.target.value })}
                  onKeyDown={(event) => {
                    // Enter는 저장하지 않고 다음 칸(금액)으로 옮긴다.
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    focusCell(index, "amount");
                  }}
                  className={input}
                />
              </div>
              <div className={cell}>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="금액"
                  aria-label={`${index + 1}번째 금액`}
                  data-row-index={index}
                  data-cell="amount"
                  value={row.amount}
                  disabled={pending}
                  onChange={(event) => updateRow(row.key, { amount: formatAmountInput(event.target.value) })}
                  onKeyDown={(event) => {
                    // 금액 칸에서 Enter: 다음 줄의 내용 칸으로 가고, 마지막 줄이면 새 줄을 열어 이어서 입력한다.
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    if (index === rows.length - 1) addRow();
                    else focusCell(index + 1, "memo");
                  }}
                  className={`${input} text-right tabular-nums`}
                />
              </div>
              <div className={cell}>
                <input
                  type="date"
                  required
                  value={row.date}
                  disabled={pending}
                  onChange={(event) => updateRow(row.key, { date: event.target.value })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.preventDefault();
                  }}
                  aria-label={`${index + 1}번째 날짜`}
                  className={input}
                />
              </div>
              <div className="flex items-center justify-center md:border-l md:border-border md:p-1.5">
                <button
                  type="button"
                  aria-label={`${index + 1}번째 줄 지우기`}
                  title="이 줄 지우기"
                  disabled={pending}
                  onClick={() => removeRow(row.key)}
                  className={`${smallButton} h-10 w-10 px-0 text-base text-muted md:h-8 md:w-8 md:text-sm`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                    className="size-4 [&_*]:[vector-effect:non-scaling-stroke]"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-3 border-t border-border p-3 md:flex-row md:items-center md:justify-between md:py-2">
          <div className="flex items-center justify-between gap-3 md:justify-start">
            <button
              type="button"
              onClick={addRow}
              disabled={pending || rows.length >= MAX_LIVING_ROWS}
              className={smallButton}
            >
              + 줄 추가
            </button>
            <p role="status" className="text-sm text-muted">
              입력한 {filled.length}건 · 합계{" "}
              <span className="font-semibold text-foreground">{formatWon(total)}</span>
            </p>
          </div>
          <button
            type="submit"
            disabled={pending || filled.length === 0}
            className="w-full whitespace-nowrap rounded-xl bg-accent py-3 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:w-auto md:rounded-lg md:px-5 md:py-1.5 md:text-sm"
          >
            {pending ? "저장하는 중…" : `${filled.length}건 등록`}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-expense">
          {error.message}
        </p>
      )}
      {!error && savedMonths && (
        <p role="status" className="mt-2 text-sm text-muted">
          {otherMonths.length === 0 ? "등록했어요." : "등록했어요. 다른 달 내역도 있어요:"}{" "}
          {otherMonths.map((saved) => (
            <Link
              key={saved}
              href={`/living?month=${saved}`}
              className="mr-2 font-medium text-accent underline"
            >
              {formatPeriodLabel(getPeriod(settings, saved))} 보기
            </Link>
          ))}
        </p>
      )}
    </form>
  );
}

/** 사용 내역 한 줄. 보기, 수정, 삭제 확인 세 가지 모양이 있다. */
function ExpenseRow({ item, categories }: { item: LivingExpense; categories: Category[] }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(item.spentOn);
  const [amount, setAmount] = useState(formatAmountInput(String(item.amount)));
  const [memo, setMemo] = useState(item.memo);
  const [categoryId, setCategoryId] = useState(item.categoryId === null ? "" : String(item.categoryId));
  const choices = selectableCategories(categories, "expense", categoryId);
  const label = item.memo || item.categoryName || "사용처 없음";

  function open(next: "edit" | "delete") {
    setError(null);
    setDate(item.spentOn);
    setAmount(formatAmountInput(String(item.amount)));
    setMemo(item.memo);
    setCategoryId(item.categoryId === null ? "" : String(item.categoryId));
    setMode(next);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateLivingExpense(item.id, date, amount, memo, categoryId);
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
            <FieldLabel>카테고리</FieldLabel>
            <select
              required
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={`${fieldClass} ${categoryId === "" ? "text-muted" : ""}`}
            >
              <option value="" disabled>
                선택
              </option>
              {choices.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.icon ? `${category.icon} ` : ""}
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-2">
            <FieldLabel>사용처</FieldLabel>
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
          &lsquo;{label}&rsquo; {formatWon(item.amount)}을 삭제할까요? 되돌릴 수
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
      <div className="min-w-0 flex-1">
        <p className={`truncate ${item.memo ? "" : "text-muted"}`}>{item.memo || "사용처 없음"}</p>
        <p className="truncate text-xs text-muted">
          {item.categoryId === null ? "미분류" : `${item.categoryIcon ? `${item.categoryIcon} ` : ""}${item.categoryName}`}
        </p>
      </div>
      <span className="shrink-0 font-semibold tabular-nums">{formatWon(item.amount)}</span>
      <button
        type="button"
        aria-label={`${label} 수정`}
        onClick={() => open("edit")}
        className={smallButton}
      >
        수정
      </button>
      <button
        type="button"
        aria-label={`${label} 삭제`}
        onClick={() => open("delete")}
        className={`${smallButton} text-expense`}
      >
        삭제
      </button>
    </div>
  );
}

/** 사용 내역 추가 폼. 달이 바뀌면 입력 상태를 새로 시작한다(key). */
export function LivingExpenseForm({
  period,
  settings,
  today,
  categories,
}: {
  period: Period;
  settings: PeriodSettings;
  today: string;
  categories: Category[];
}) {
  return <AddForm key={period.key} period={period} settings={settings} today={today} categories={categories} />;
}

/**
 * 사용 내역 목록. 날짜별로 묶어 그날 합계를 보여 주고(제목을 눌러 접고 펼침), 줄마다 그 자리에서 수정하거나 삭제(확인 후)할 수 있다.
 * 큰 화면은 내역 화면과 같은 표(머리글 한 번, 날짜마다 표), 폰은 카드 줄로 보여 준다.
 */
export function LivingExpenseList({
  periodLabel,
  expenses,
  categories,
}: {
  /** 화면에 보이는 기간 이름 */
  periodLabel: string;
  /** 보고 있는 기간의 사용 내역(최신 날짜순) */
  expenses: LivingExpense[];
  /** 수정할 때 고를 수 있는 카테고리 */
  categories: Category[];
}) {
  const days = totalsByDate(expenses);
  const groups = days.map((day) => {
    const items = expenses.filter((item) => item.spentOn === day.date);
    return { key: day.date, label: formatDayLabel(day.date), meta: formatWon(day.total), items };
  });

  return (
    <section aria-label="사용 내역" className="mb-6">
      <h2 className="mb-3 text-lg font-bold">
        {periodLabel} 사용 내역{" "}
        <span className="text-sm font-normal text-muted">{expenses.length}건</span>
      </h2>

      {days.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          이 달에 입력한 사용 내역이 없어요. 위에서 추가해 보세요.
        </p>
      ) : (
        <>
          <div className="md:hidden">
            <CollapsibleGroups
              variant="cards"
              items={groups.map((group) => ({
                key: group.key,
                label: group.label,
                meta: group.meta,
                body: (
                  <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <ExpenseRow item={item} categories={categories} />
                      </li>
                    ))}
                  </ul>
                ),
              }))}
            />
          </div>
          <div className="hidden md:block">
            <CollapsibleGroups
              variant="table"
              minWidth="min-w-[34rem]"
              before={<LivingTableHead />}
              items={groups.map((group) => ({
                key: group.key,
                label: group.label,
                meta: group.meta,
                body: <LivingTableBody items={group.items} categories={categories} />,
              }))}
            />
          </div>
        </>
      )}
    </section>
  );
}
