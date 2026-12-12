"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  addSavingsPayment,
  createSavings,
  deleteSavings,
  deleteSavingsPayment,
  updateSavings,
  updateSavingsPayment,
  type SavingsResult,
} from "@/app/savings/actions";
import { Field, FormMessage, fullDate, inputClass, primaryButton, smallButton } from "@/components/form-ui";
import { formatAmountInput, formatNumber, formatWon } from "@/lib/format";
import {
  TAX_LABELS,
  addMonthsToDate,
  formatRate,
  savingsInterest,
  savingsTax,
  totalSavings,
  type SavingsPayment,
  type SavingsSummary,
  type SavingsTaxType,
} from "@/lib/savings-calc";
import { MAX_SAVINGS_BANK_LENGTH, MAX_SAVINGS_MONTHS, MAX_SAVINGS_NAME_LENGTH, parseRate } from "@/lib/savings-input";

const MONTH_PRESETS = [6, 12, 24, 36, 60];

type FormValues = {
  name: string;
  bank: string;
  monthlyAmount: string;
  rate: string;
  taxType: SavingsTaxType;
  startDate: string;
  months: string;
  priorCount: string;
  closedOn: string;
};

function emptyForm(today: string): FormValues {
  return {
    name: "",
    bank: "",
    monthlyAmount: "",
    rate: "",
    taxType: "normal",
    startDate: today,
    months: "12",
    priorCount: "",
    closedOn: "",
  };
}

function toForm(summary: SavingsSummary): FormValues {
  const { savings } = summary;
  return {
    name: savings.name,
    bank: savings.bank,
    monthlyAmount: formatNumber(savings.monthlyAmount),
    rate: savings.rateBp === 0 ? "" : String(savings.rateBp / 100),
    taxType: savings.taxType,
    startDate: savings.startDate,
    months: String(savings.months),
    priorCount: savings.priorCount === 0 ? "" : String(savings.priorCount),
    closedOn: savings.closedOn ?? "",
  };
}

/** 입력 중인 값으로 만기일·예상 수령액을 미리 보여 준다. 값이 덜 채워졌으면 null */
function preview(values: FormValues): string | null {
  const monthly = Number(values.monthlyAmount.replace(/\D/g, ""));
  const months = Number(values.months);
  const rateBp = parseRate(values.rate);
  if (!monthly || !Number.isInteger(months) || months < 1 || months > MAX_SAVINGS_MONTHS || rateBp === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.startDate)) return null;
  const interest = savingsInterest(monthly, rateBp, months);
  const tax = savingsTax(interest, values.taxType);
  return `만기 ${fullDate(addMonthsToDate(values.startDate, months))} · 원금 ${formatWon(monthly * months)} + 세후 이자 ${formatWon(interest - tax)} = 예상 수령액 ${formatWon(monthly * months + interest - tax)}`;
}

/** 적금 추가·수정 폼 */
function SavingsForm({
  initial,
  editing,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: FormValues;
  editing: boolean;
  submitLabel: string;
  onSubmit: (values: FormValues) => Promise<SavingsResult>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<FormValues>(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (patch: Partial<FormValues>) => setValues((current) => ({ ...current, ...patch }));

  function submit() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await onSubmit(values);
      if (!result.ok) setError(result.error);
      else if (!onCancel) {
        setValues(initial); // 추가 폼은 성공하면 비운다. 수정 폼은 목록이 바뀌며 닫힌다.
        setNotice("적금을 추가했어요. 카드의 '납입'으로 매달 낸 돈을 기록해 주세요.");
      }
    });
  }

  const previewText = preview(values);
  return (
    <form
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="이름">
          <input
            type="text"
            required
            maxLength={MAX_SAVINGS_NAME_LENGTH}
            autoComplete="off"
            placeholder="예: 청년도약계좌"
            value={values.name}
            disabled={pending}
            onChange={(event) => set({ name: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="은행(비워도 돼요)">
          <input
            type="text"
            maxLength={MAX_SAVINGS_BANK_LENGTH}
            autoComplete="off"
            placeholder="예: 국민은행"
            value={values.bank}
            disabled={pending}
            onChange={(event) => set({ bank: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="월 납입액">
          <span className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              required
              autoComplete="off"
              placeholder="0"
              value={values.monthlyAmount}
              disabled={pending}
              onChange={(event) => set({ monthlyAmount: formatAmountInput(event.target.value) })}
              aria-label="월 납입액"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">원</span>
          </span>
        </Field>
        <Field label="연 이율">
          <span className="flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="예: 4.5"
              value={values.rate}
              disabled={pending}
              onChange={(event) => set({ rate: event.target.value.replace(/[^\d.]/g, "") })}
              aria-label="연 이율"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">%</span>
          </span>
        </Field>
        <Field label="가입일">
          <input
            type="date"
            required
            value={values.startDate}
            disabled={pending}
            onChange={(event) => set({ startDate: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="기간">
          <span className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={MAX_SAVINGS_MONTHS}
              list="savings-month-presets"
              value={values.months}
              disabled={pending}
              onChange={(event) => set({ months: event.target.value })}
              aria-label="기간(개월)"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">개월</span>
          </span>
          <datalist id="savings-month-presets">
            {MONTH_PRESETS.map((months) => (
              <option key={months} value={months} />
            ))}
          </datalist>
        </Field>
        <Field label="이자 과세">
          <select
            value={values.taxType}
            disabled={pending}
            onChange={(event) => set({ taxType: event.target.value as SavingsTaxType })}
            className={inputClass}
          >
            {(Object.keys(TAX_LABELS) as SavingsTaxType[]).map((type) => (
              <option key={type} value={type}>
                {TAX_LABELS[type]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="앱 기록 전에 이미 낸 회차">
          <span className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={Number(values.months) || MAX_SAVINGS_MONTHS}
              placeholder="0"
              value={values.priorCount}
              disabled={pending}
              onChange={(event) => set({ priorCount: event.target.value })}
              aria-label="이미 낸 회차"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">회</span>
          </span>
        </Field>
        {editing && (
          <Field label="끝난 날(만기 수령·해지했으면 적어 주세요)" className="col-span-2">
            <input
              type="date"
              value={values.closedOn}
              disabled={pending}
              onChange={(event) => set({ closedOn: event.target.value })}
              className={inputClass}
            />
          </Field>
        )}
      </div>

      {previewText && <p className="text-sm text-muted tabular-nums">{previewText}</p>}
      <p className="text-xs text-muted">
        예상 수령액은 단리, 매달 같은 날 낸다고 보고 계산한 값이라 은행 금액과 조금 다를 수 있어요.
      </p>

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
      <FormMessage error={error} notice={notice} />
    </form>
  );
}

/** 납입 한 건 입력(새 납입·수정 함께 씀). 날짜와 금액만 받는다. */
function PaymentForm({
  initialDate,
  initialAmount,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initialDate: string;
  initialAmount: number;
  submitLabel: string;
  onSubmit: (values: { paidOn: string; amount: string }) => Promise<SavingsResult>;
  onCancel: () => void;
}) {
  const [paidOn, setPaidOn] = useState(initialDate);
  const [amount, setAmount] = useState(formatNumber(initialAmount));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await onSubmit({ paidOn, amount });
          if (!result.ok) setError(result.error);
        });
      }}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-end gap-2">
        <Field label="납입한 날" className="min-w-36 flex-1">
          <input
            type="date"
            required
            value={paidOn}
            disabled={pending}
            onChange={(event) => setPaidOn(event.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="금액" className="min-w-36 flex-1">
          <span className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              required
              autoComplete="off"
              value={amount}
              disabled={pending}
              onChange={(event) => setAmount(formatAmountInput(event.target.value))}
              aria-label="납입 금액"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">원</span>
          </span>
        </Field>
        <div className="flex gap-1.5">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "저장 중…" : submitLabel}
          </button>
          <button type="button" onClick={onCancel} disabled={pending} className={smallButton}>
            취소
          </button>
        </div>
      </div>
      <FormMessage error={error} />
    </form>
  );
}

/** 납입 기록 한 줄. 눌러서 수정·삭제한다. */
function PaymentRow({ payment, round }: { payment: SavingsPayment; round: number }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (mode === "edit") {
    return (
      <li className="px-3 py-2">
        <PaymentForm
          initialDate={payment.paidOn}
          initialAmount={payment.amount}
          submitLabel="저장"
          onSubmit={async (values) => {
            const result = await updateSavingsPayment(payment.transactionId, values);
            if (result.ok) setMode("view");
            return result;
          }}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  return (
    <li className="px-3 py-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span className="text-sm">
          <span className="mr-2 text-muted">{round}회</span>
          {fullDate(payment.paidOn)}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-sm font-medium">{formatWon(payment.amount)}</span>
          {mode === "view" ? (
            <>
              <button type="button" onClick={() => setMode("edit")} className={smallButton} aria-label={`${round}회 납입 수정`}>
                수정
              </button>
              <button
                type="button"
                onClick={() => setMode("delete")}
                className={`${smallButton} text-expense`}
                aria-label={`${round}회 납입 삭제`}
              >
                삭제
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setMode("view")} disabled={pending} className={smallButton}>
                취소
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const result = await deleteSavingsPayment(payment.transactionId);
                    if (!result.ok) setError(result.error);
                  });
                }}
                className={`${smallButton} border-expense text-expense`}
              >
                {pending ? "지우는 중…" : "삭제"}
              </button>
            </>
          )}
        </span>
      </div>
      {mode === "delete" && (
        <p role="alert" className="mt-1 text-xs font-medium">
          이 납입과 내역에 들어간 지출을 함께 지울까요?
        </p>
      )}
      <FormMessage error={error} />
    </li>
  );
}

const STATUS_BADGE: Record<SavingsSummary["status"], { label: string; className: string }> = {
  active: { label: "진행 중", className: "bg-accent/10 text-accent" },
  matured: { label: "만기", className: "bg-income/10 text-income" },
  closed: { label: "끝남", className: "bg-border text-muted" },
};

function dDay(days: number): string {
  if (days > 0) return `D-${days}`;
  if (days === 0) return "D-day";
  return `D+${-days}`;
}

/** 적금 한 개. 보기, 수정, 삭제 확인, 납입 입력 모양이 있다. */
function SavingsCard({ summary, today }: { summary: SavingsSummary; today: string }) {
  const { savings } = summary;
  const [mode, setMode] = useState<"view" | "edit" | "delete" | "pay">("view");
  const [showPayments, setShowPayments] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const badge = STATUS_BADGE[summary.status];
  const closed = summary.status === "closed";
  // 이번 달(오늘이 속한 달)에 이미 낸 기록이 있으면 버튼 옆에 알려 준다.
  const paidThisMonth = summary.payments.some((payment) => payment.paidOn.slice(0, 7) === today.slice(0, 7));

  if (mode === "edit") {
    return (
      <li className="rounded-2xl border border-accent bg-surface p-4">
        <h3 className="mb-3 font-semibold">{savings.name} 수정</h3>
        <SavingsForm
          initial={toForm(summary)}
          editing
          submitLabel="저장"
          onSubmit={async (values) => {
            const result = await updateSavings(savings.id, values);
            if (result.ok) setMode("view");
            return result;
          }}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  const detail = [
    savings.bank,
    `월 ${formatWon(savings.monthlyAmount)}`,
    `연 ${formatRate(savings.rateBp)}`,
    TAX_LABELS[savings.taxType],
  ].filter(Boolean);

  return (
    <li className={`rounded-2xl border border-border p-4 ${closed ? "bg-background opacity-80" : "bg-surface"}`}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{savings.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.label}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">{detail.join(" · ")}</p>
        </div>
        {mode === "view" && (
          <div className="flex shrink-0 flex-wrap gap-1.5">
            {!closed && (
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  setMode("pay");
                }}
                aria-label={`${savings.name} 납입 기록`}
                className={primaryButton}
              >
                납입
              </button>
            )}
            <button type="button" onClick={() => setMode("edit")} aria-label={`${savings.name} 수정`} className={smallButton}>
              수정
            </button>
            <button
              type="button"
              onClick={() => setMode("delete")}
              aria-label={`${savings.name} 삭제`}
              className={`${smallButton} text-expense`}
            >
              삭제
            </button>
          </div>
        )}
      </div>

      {mode === "pay" && (
        <div className="mt-3 rounded-xl border border-border bg-background p-3">
          {paidThisMonth && (
            <p className="mb-2 text-xs font-medium text-muted">이번 달에 이미 낸 기록이 있어요. 한 번 더 낸 거라면 그대로 저장하세요.</p>
          )}
          <PaymentForm
            initialDate={today}
            initialAmount={savings.monthlyAmount}
            submitLabel="납입 저장"
            onSubmit={async (values) => {
              const result = await addSavingsPayment(savings.id, values);
              if (result.ok) {
                setMode("view");
                setNotice("납입을 기록했어요. 내역에도 지출(저축&투자)로 들어갔어요.");
              }
              return result;
            }}
            onCancel={() => setMode("view")}
          />
        </div>
      )}

      <div
        role="progressbar"
        aria-label={`${savings.name} 납입 회차 비율`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.percent}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-border"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${summary.percent}%` }} />
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
        <span>
          <span className="font-semibold">{summary.paidCount}</span>/{savings.months}회 냄
          {summary.remainingCount > 0 && <span className="text-muted"> · {summary.remainingCount}회 남음</span>}
        </span>
        <span>
          <span className="font-semibold">{formatWon(summary.paidAmount)}</span>
          <span className="text-muted"> / {formatWon(summary.principal)}</span>
        </span>
      </p>
      <p className="mt-1 text-sm tabular-nums text-muted">
        만기 {fullDate(summary.maturityDate)}
        {!closed && ` (${dDay(summary.daysToMaturity)})`} · 예상 수령액{" "}
        <span className="font-semibold text-foreground">{formatWon(summary.maturityAmount)}</span> (세후 이자 +
        {formatWon(summary.interest - summary.tax)})
      </p>
      {closed && savings.closedOn && <p className="mt-1 text-sm text-muted">{fullDate(savings.closedOn)}에 끝냈어요.</p>}
      {savings.priorCount > 0 && <p className="mt-1 text-xs text-muted">앱 기록 전에 낸 {savings.priorCount}회를 포함했어요.</p>}
      {summary.paidCount > savings.months && (
        <p className="mt-1 text-sm font-medium text-expense">
          기간({savings.months}회)보다 많이 기록됐어요. 납입 기록이나 이미 낸 회차를 확인해 주세요.
        </p>
      )}
      {summary.status === "matured" && (
        <p className="mt-1 text-sm font-medium text-income">만기가 됐어요. 받았으면 수정에서 끝난 날을 적어 주세요.</p>
      )}
      <div className="mt-1">
        <FormMessage notice={notice} />
      </div>

      {summary.payments.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={showPayments}
            onClick={() => setShowPayments((value) => !value)}
            className="text-sm font-medium text-accent underline"
          >
            납입 기록 {summary.payments.length}건 {showPayments ? "접기" : "보기"}
          </button>
          {showPayments && (
            <ol className="mt-2 divide-y divide-border rounded-xl border border-border bg-background">
              {[...summary.payments].reverse().map((payment, index) => (
                <PaymentRow
                  key={`${payment.transactionId}|${payment.paidOn}|${payment.amount}`}
                  payment={payment}
                  round={savings.priorCount + summary.payments.length - index}
                />
              ))}
            </ol>
          )}
        </div>
      )}

      {mode === "delete" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
          <span role="alert" className="font-medium">
            &lsquo;{savings.name}&rsquo;과 납입 기록을 지울까요? 내역에 들어간 지출은 그대로 남아요.
          </span>
          <button type="button" onClick={() => setMode("view")} disabled={pending} className={smallButton}>
            취소
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await deleteSavings(savings.id);
                // 성공하면 목록이 다시 그려지면서 이 카드가 사라진다.
                if (!result.ok) setError(result.error);
              });
            }}
            className={`${smallButton} border-expense text-expense`}
          >
            {pending ? "지우는 중…" : "삭제"}
          </button>
        </div>
      )}
      <FormMessage error={error} />
    </li>
  );
}

/** 저축 > 적금: 합계, 적금 목록, 추가 폼 */
export function SavingsManager({ list, today, monthly }: { list: SavingsSummary[]; today: string; monthly?: ReactNode }) {
  const totals = totalSavings(list);
  const [adding, setAdding] = useState(list.length === 0);

  return (
    <div className="flex flex-col gap-6">
      {list.length > 0 && (
        <section aria-label="적금 현황" className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-bold">적금</h2>
          <p className="mt-3 text-2xl font-bold tabular-nums">{formatWon(totals.paidTotal)}</p>
          <p className="mt-1 text-sm text-muted">지금까지 낸 금액(끝난 적금 제외)</p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span>
              진행 중 <span className="font-semibold">{totals.activeCount}개</span>
            </span>
            <span>
              매달 <span className="font-semibold">{formatWon(totals.monthlyTotal)}</span>
            </span>
            <span>
              만기 예상 수령액 <span className="font-semibold">{formatWon(totals.maturityTotal)}</span>
            </span>
          </p>
        </section>
      )}

      {list.length > 0 && (
        <ul aria-label="적금 목록" className="flex flex-col gap-3">
          {list.map((summary) => (
            <SavingsCard
              key={`${summary.savings.id}|${summary.paidCount}|${summary.savings.name}`}
              summary={summary}
              today={today}
            />
          ))}
        </ul>
      )}

      {monthly}

      <section aria-label="적금 추가" className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">적금 추가</h2>
          {list.length > 0 && (
            <button type="button" onClick={() => setAdding((value) => !value)} aria-expanded={adding} className={smallButton}>
              {adding ? "닫기" : "열기"}
            </button>
          )}
        </div>
        {list.length === 0 && (
          <p className="mt-1 text-sm text-muted">
            적금을 등록하고 매달 &lsquo;납입&rsquo;을 누르면 낸 회차·금액과 만기 예상 수령액을 보여 줘요. 납입은 내역에도 지출로 함께 들어가요.
          </p>
        )}
        {adding && (
          <div className="mt-3">
            <SavingsForm
              initial={emptyForm(today)}
              editing={false}
              submitLabel="추가"
              onSubmit={(values) => createSavings(values)}
            />
          </div>
        )}
      </section>
    </div>
  );
}
