"use client";

import { useState, useTransition } from "react";
import {
  createFixedExpense,
  deleteFixedExpense,
  updateFixedExpense,
  type FixedResult,
} from "@/app/settings/fixed/actions";
import { PostFixedButton } from "@/components/post-fixed-button";
import { ISSUER_KEYS, issuerName } from "@/lib/card-issuers";
import type { FixedExpense, FixedItemStatus, FixedMethod, FixedSummary } from "@/lib/fixed-calc";
import { formatAmountInput, formatNumber, formatWon } from "@/lib/format";
import { MAX_FIXED_KEYWORD_LENGTH, MAX_FIXED_NAME_LENGTH } from "@/lib/fixed-input";
import { MAX_ACCOUNT_LENGTH } from "@/lib/transaction-input";

export type CategoryChoice = { id: number; name: string; icon: string };

const inputClass =
  "w-full min-w-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-base outline-none focus:border-accent disabled:opacity-60 md:text-sm";
const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primaryButton =
  "shrink-0 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type FormValues = {
  name: string;
  amount: string;
  payMethod: FixedMethod;
  categoryId: string;
  account: string;
  payDay: string;
  issuer: string;
  keyword: string;
};

const EMPTY_FORM: FormValues = {
  name: "",
  amount: "",
  payMethod: "account",
  categoryId: "",
  account: "",
  payDay: "",
  issuer: "",
  keyword: "",
};

function toForm(item: FixedExpense): FormValues {
  return {
    name: item.name,
    amount: formatNumber(item.amount),
    payMethod: item.payMethod,
    categoryId: item.categoryId === null ? "" : String(item.categoryId),
    account: item.account,
    payDay: item.payDay === null ? "" : String(item.payDay),
    issuer: item.issuer,
    keyword: item.keyword,
  };
}

/** 추가·수정에 함께 쓰는 입력 폼. 구분(계좌 출금/카드 결제)에 따라 필요한 칸이 달라진다. */
function FixedForm({
  initial,
  categories,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: FormValues;
  categories: CategoryChoice[];
  submitLabel: string;
  /** 성공하면 ok를 돌려준다. 실패하면 오류 문구를 돌려준다. */
  onSubmit: (values: FormValues) => Promise<FixedResult>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<FormValues>(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      if (!result.ok) setError(result.error);
      else if (!onCancel) setValues(EMPTY_FORM); // 추가 폼은 성공하면 비운다. 수정 폼은 목록이 바뀌며 닫힌다.
    });
  }

  const isAccount = values.payMethod === "account";
  return (
    <form
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-3"
    >
      <div role="group" aria-label="결제 방식" className="inline-flex self-start rounded-lg bg-surface p-0.5">
        {(["account", "card"] as const).map((method) => (
          <button
            key={method}
            type="button"
            aria-pressed={values.payMethod === method}
            disabled={pending}
            onClick={() => set({ payMethod: method })}
            className={`h-8 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              values.payMethod === method ? "bg-background text-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {method === "account" ? "계좌 출금" : "카드 결제"}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">이름</span>
          <input
            type="text"
            required
            maxLength={MAX_FIXED_NAME_LENGTH}
            autoComplete="off"
            placeholder={isAccount ? "예: 청년도약계좌" : "예: 통신비"}
            value={values.name}
            disabled={pending}
            onChange={(event) => set({ name: event.target.value })}
            aria-label="고정지출 이름"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">{isAccount ? "금액" : "예상 금액(보통 나오는 금액)"}</span>
          <span className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              required
              autoComplete="off"
              placeholder="0"
              value={values.amount}
              disabled={pending}
              onChange={(event) => set({ amount: formatAmountInput(event.target.value) })}
              aria-label="고정지출 금액"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">원</span>
          </span>
        </label>

        {isAccount ? (
          <>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">카테고리</span>
              <select
                required
                value={values.categoryId}
                disabled={pending}
                onChange={(event) => set({ categoryId: event.target.value })}
                aria-label="고정지출 카테고리"
                className={`${inputClass} ${values.categoryId === "" ? "text-muted" : ""}`}
              >
                <option value="">선택</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.icon ? `${category.icon} ` : ""}
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">나가는 날</span>
              <select
                value={values.payDay}
                disabled={pending}
                onChange={(event) => set({ payDay: event.target.value })}
                aria-label="나가는 날"
                className={inputClass}
              >
                <option value="">기간 시작일</option>
                {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
                  <option key={day} value={day}>
                    매달 {day}일
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-muted">계좌(내역의 계좌 칸에 적혀요, 비워도 돼요)</span>
              <input
                type="text"
                maxLength={MAX_ACCOUNT_LENGTH}
                autoComplete="off"
                placeholder="예: 국민은행"
                value={values.account}
                disabled={pending}
                onChange={(event) => set({ account: event.target.value })}
                aria-label="고정지출 계좌"
                className={inputClass}
              />
            </label>
          </>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">카드사</span>
              <select
                value={values.issuer}
                disabled={pending}
                onChange={(event) => set({ issuer: event.target.value })}
                aria-label="고정지출 카드사"
                className={inputClass}
              >
                <option value="">모든 카드사</option>
                {ISSUER_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {issuerName(key)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-muted">카드내역 가맹점 이름에 들어 있는 글자</span>
              <input
                type="text"
                required
                maxLength={MAX_FIXED_KEYWORD_LENGTH}
                autoComplete="off"
                placeholder="예: 유플러스"
                value={values.keyword}
                disabled={pending}
                onChange={(event) => set({ keyword: event.target.value })}
                aria-label="가맹점 글자"
                className={inputClass}
              />
            </label>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "저장하는 중…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={pending} className={smallButton}>
            취소
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-expense">
          {error}
        </p>
      )}
    </form>
  );
}

function statusText(status: FixedItemStatus): { text: string; done: boolean } {
  const { item, actual, done, count } = status;
  if (item.payMethod === "account") {
    return done ? { text: `입력됨 ${formatWon(actual ?? 0)}`, done } : { text: "미입력", done };
  }
  return done
    ? { text: `이번 청구분 ${formatWon(actual ?? 0)} (${count}건)`, done }
    : { text: "이번 청구분에 없어요", done };
}

/** 항목 한 줄. 보기, 수정, 삭제 확인 세 가지 모양이 있다. */
function ItemRow({ status, categories }: { status: FixedItemStatus; categories: CategoryChoice[] }) {
  const { item } = status;
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const state = statusText(status);

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteFixedExpense(item.id);
      // 성공하면 목록이 다시 그려지면서 이 줄이 사라진다.
      if (!result.ok) setError(result.error);
    });
  }

  if (mode === "edit") {
    return (
      <li className="bg-surface/50 px-4 py-3">
        <FixedForm
          initial={toForm(item)}
          categories={categories}
          submitLabel="저장"
          onSubmit={async (values) => {
            const result = await updateFixedExpense(item.id, values);
            if (result.ok) setMode("view");
            return result;
          }}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  const detail =
    item.payMethod === "account"
      ? [item.categoryName && `${item.categoryIcon ? `${item.categoryIcon} ` : ""}${item.categoryName}`, item.payDay ? `매달 ${item.payDay}일` : "기간 시작일", item.account]
      : [item.issuer ? issuerName(item.issuer) : "모든 카드사", `'${item.keyword}' 포함`];

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{item.name}</p>
          <p className="truncate text-xs text-muted">{detail.filter(Boolean).join(" · ")}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums">{formatWon(item.amount)}</p>
          <p className={`text-xs font-medium ${state.done ? "text-income" : "text-muted"}`}>{state.text}</p>
        </div>
        {mode === "view" ? (
          <div className="flex shrink-0 gap-1.5">
            <button type="button" onClick={() => setMode("edit")} aria-label={`${item.name} 수정`} className={smallButton}>
              수정
            </button>
            <button
              type="button"
              onClick={() => setMode("delete")}
              aria-label={`${item.name} 삭제`}
              className={`${smallButton} text-expense`}
            >
              삭제
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center gap-2 text-sm">
            <span role="alert" className="font-medium">
              &lsquo;{item.name}&rsquo;을 목록에서 지울까요? 이미 내역에 입력한 지출은 그대로 남아요.
            </span>
            <button type="button" onClick={() => setMode("view")} disabled={pending} className={smallButton}>
              취소
            </button>
            <button type="button" onClick={remove} disabled={pending} className={`${smallButton} border-expense text-expense`}>
              {pending ? "지우는 중…" : "삭제"}
            </button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-expense">
          {error}
        </p>
      )}
    </li>
  );
}

function Section({ title, hint, rows, categories }: { title: string; hint: string; rows: FixedItemStatus[]; categories: CategoryChoice[] }) {
  return (
    <section aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-2 text-sm text-muted">{hint}</p>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted">
          등록한 항목이 없어요. 아래에서 추가해 보세요.
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
          {rows.map((status) => (
            <ItemRow key={`${status.item.id}|${status.item.name}|${status.item.amount}`} status={status} categories={categories} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** 설정 > 고정지출: 이번 기간 현황, 항목 목록(계좌 출금·카드 결제), 추가 폼 */
export function FixedExpenseManager({
  summary,
  categories,
  periodKey,
  periodLabel,
}: {
  summary: FixedSummary;
  categories: CategoryChoice[];
  periodKey: string;
  periodLabel: string;
}) {
  const account = summary.items.filter((status) => status.item.payMethod === "account");
  const card = summary.items.filter((status) => status.item.payMethod === "card");

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="이번 기간 현황" className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="font-semibold">이번 기간 현황 · {periodLabel}</h2>
        {summary.items.length > 0 ? (
          <>
            <p className="mt-2 text-2xl font-bold tabular-nums">
              {formatWon(summary.actualTotal)}
              <span className="ml-2 text-sm font-normal text-muted">/ 예상 {formatWon(summary.expectedTotal)}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              계좌 출금 {summary.account.done}/{summary.account.total}건 입력 · 카드 결제 {summary.card.done}/{summary.card.total}건 확인
            </p>
            <PostFixedButton periodKey={periodKey} pendingCount={summary.pendingAccount.length} />
          </>
        ) : (
          <p className="mt-2 text-sm text-muted">
            아직 등록한 고정지출이 없어요. 아래에서 매달 나가는 돈을 추가하면 이번 기간 입력 여부를 확인할 수 있어요.
          </p>
        )}
      </section>

      <Section
        title="계좌에서 빠지는 돈"
        hint="보험·적금처럼 계좌에서 빠지는 돈이에요. 기간마다 버튼 하나로 내역에 지출(구분: 고정)로 입력해요."
        rows={account}
        categories={categories}
      />
      <Section
        title="카드로 나오는 돈"
        hint="통신비·구독처럼 카드로 나오는 돈이에요. 카드값 합계에 이미 들어 있어서 따로 입력하지 않고, 카드내역에서 알아보기만 해요."
        rows={card}
        categories={categories}
      />

      <section aria-label="고정지출 추가" className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="mb-3 font-semibold">고정지출 추가</h2>
        <FixedForm
          initial={EMPTY_FORM}
          categories={categories}
          submitLabel="추가"
          onSubmit={(values) => createFixedExpense(values)}
        />
      </section>
    </div>
  );
}
