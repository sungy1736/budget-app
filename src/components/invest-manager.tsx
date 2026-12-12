"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  addEntry,
  createInvestment,
  deleteEntry,
  deleteInvestment,
  saveValuation,
  updateEntry,
  updateInvestment,
  type InvestResult,
} from "@/app/invest/actions";
import { Field, FormMessage, fullDate, inputClass, primaryButton, smallButton } from "@/components/form-ui";
import { formatAmountInput, formatNumber, formatWon } from "@/lib/format";
import {
  KIND_NAMES,
  formatPercent,
  formatRateX100,
  formatSigned,
  formatUnits,
  formatUsd,
  totalInvestments,
  type Investment,
  type InvestmentEntry,
  type InvestmentKind,
  type InvestmentSummary,
} from "@/lib/investment-calc";
import { MAX_INVESTMENT_COMPANY_LENGTH, MAX_INVESTMENT_NAME_LENGTH, toScaled } from "@/lib/investment-input";

/** 증권사 앱처럼 이익은 빨강, 손실은 파랑으로 보여 준다. */
function profitClass(profit: number | null): string {
  if (profit === null || profit === 0) return "";
  return profit > 0 ? "text-expense" : "text-income";
}

function digitsOnly(value: string): number {
  return Number(value.replace(/\D/g, "")) || 0;
}

/** 소수 입력 칸: 숫자·점만 남긴다. */
function decimalInput(value: string): string {
  return value.replace(/[^\d.]/g, "");
}

function centsToInput(cents: number | null): string {
  return cents === null ? "" : String(cents / 100);
}

// ---- 항목 추가·수정 ----

type ItemValues = { kind: InvestmentKind; name: string; company: string; trackUnits: boolean; monthlyUsd: string };

function ItemForm({
  initial,
  editing,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ItemValues;
  editing: boolean;
  submitLabel: string;
  onSubmit: (values: ItemValues) => Promise<InvestResult>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (patch: Partial<ItemValues>) => setValues((current) => ({ ...current, ...patch }));
  const isUsd = values.kind === "usd";

  return (
    <form
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setNotice(null);
        startTransition(async () => {
          const result = await onSubmit(values);
          if (!result.ok) setError(result.error);
          else if (!onCancel) {
            setValues(initial);
            setNotice("추가했어요. 카드에서 매수·납입을 기록하고 현재가(환율)를 입력해 주세요.");
          }
        });
      }}
      className="flex flex-col gap-3"
    >
      {!editing && (
        <div role="group" aria-label="종류" className="inline-flex self-start rounded-lg bg-background p-0.5">
          {(["stock", "usd"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={values.kind === kind}
              disabled={pending}
              onClick={() => set({ kind })}
              className={`h-8 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                values.kind === kind ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {kind === "stock" ? "ETF·주식" : "달러 상품(달러보험 등)"}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="이름">
          <input
            type="text"
            required
            maxLength={MAX_INVESTMENT_NAME_LENGTH}
            autoComplete="off"
            placeholder={isUsd ? "예: 달러종신보험" : "예: TIGER 미국S&P500"}
            value={values.name}
            disabled={pending}
            onChange={(event) => set({ name: event.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label={isUsd ? "보험사(비워도 돼요)" : "증권사(비워도 돼요)"}>
          <input
            type="text"
            maxLength={MAX_INVESTMENT_COMPANY_LENGTH}
            autoComplete="off"
            value={values.company}
            disabled={pending}
            onChange={(event) => set({ company: event.target.value })}
            className={inputClass}
          />
        </Field>
        {isUsd && (
          <Field label="매달 내는 달러" className="col-span-2">
            <span className="flex items-center gap-2">
              <span className="text-sm">$</span>
              <input
                type="text"
                inputMode="decimal"
                required
                autoComplete="off"
                placeholder="예: 300"
                value={values.monthlyUsd}
                disabled={pending}
                onChange={(event) => set({ monthlyUsd: decimalInput(event.target.value) })}
                aria-label="매달 내는 달러"
                className={`${inputClass} text-right tabular-nums`}
              />
            </span>
          </Field>
        )}
        {!isUsd && !editing && (
          <label className="col-span-2 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.trackUnits}
              disabled={pending}
              onChange={(event) => set({ trackUnits: event.target.checked })}
              className="mt-1"
            />
            <span>
              수량(주)도 기록하기
              <span className="block text-xs text-muted">
                끄면 금액만 기록하고 평가금액을 직접 입력해요. 이미 있던 주식 계좌를 원금·평가금액만으로 넣을 때 좋아요.
              </span>
            </span>
          </label>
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
      <FormMessage error={error} notice={notice} />
    </form>
  );
}

// ---- 매수·매도·납입 ----

type EntryValues = { side: "buy" | "sell"; tradedOn: string; amount: string; units: string; usd: string };

function entryHint(investment: Investment, values: EntryValues): string | null {
  const amount = digitsOnly(values.amount);
  if (!amount) return null;
  if (investment.kind === "usd") {
    const cents = toScaled(values.usd, 2);
    return typeof cents === "number" && cents > 0 ? `적용 환율 ${formatRateX100(Math.round((amount * 10000) / cents))}` : null;
  }
  if (!investment.trackUnits) return null;
  const units = Number(values.units);
  return units > 0 ? `1주당 ${formatWon(Math.round(amount / units))}` : null;
}

function EntryForm({
  investment,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  investment: Investment;
  initial: EntryValues;
  submitLabel: string;
  onSubmit: (values: EntryValues) => Promise<InvestResult>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<EntryValues>) => setValues((current) => ({ ...current, ...patch }));
  const isUsd = investment.kind === "usd";
  const hint = entryHint(investment, values);

  return (
    <form
      aria-label={submitLabel}
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await onSubmit(values);
          if (!result.ok) setError(result.error);
        });
      }}
      className="flex flex-col gap-2"
    >
      {!isUsd && (
        <div role="group" aria-label="매수·매도" className="inline-flex self-start rounded-lg bg-surface p-0.5">
          {(["buy", "sell"] as const).map((side) => (
            <button
              key={side}
              type="button"
              aria-pressed={values.side === side}
              disabled={pending}
              onClick={() => set({ side })}
              className={`h-8 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                values.side === side ? "bg-background text-foreground shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              {side === "buy" ? "매수" : "매도"}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label={isUsd ? "납입한 날" : "체결일"}>
          <input
            type="date"
            required
            value={values.tradedOn}
            disabled={pending}
            onChange={(event) => set({ tradedOn: event.target.value })}
            className={inputClass}
          />
        </Field>
        {isUsd && (
          <Field label="납입한 달러">
            <span className="flex items-center gap-2">
              <span className="text-sm">$</span>
              <input
                type="text"
                inputMode="decimal"
                required
                autoComplete="off"
                value={values.usd}
                disabled={pending}
                onChange={(event) => set({ usd: decimalInput(event.target.value) })}
                aria-label="납입한 달러"
                className={`${inputClass} text-right tabular-nums`}
              />
            </span>
          </Field>
        )}
        {!isUsd && investment.trackUnits && (
          <Field label="수량(주)">
            <input
              type="text"
              inputMode="decimal"
              required
              autoComplete="off"
              placeholder="예: 10"
              value={values.units}
              disabled={pending}
              onChange={(event) => set({ units: decimalInput(event.target.value) })}
              aria-label="수량"
              className={`${inputClass} text-right tabular-nums`}
            />
          </Field>
        )}
        <Field label={isUsd ? "빠져나간 원화" : values.side === "buy" ? "매수 금액(총액)" : "매도 금액(총액)"}>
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
              aria-label="원화 금액"
              className={`${inputClass} text-right tabular-nums`}
            />
            <span className="text-sm">원</span>
          </span>
        </Field>
      </div>
      <p className="text-xs text-muted">
        {hint ? `${hint} · ` : ""}
        {isUsd || values.side === "buy"
          ? "저장하면 내역에도 지출(저축&투자)로 함께 들어가요."
          : "매도는 내역에 기록하지 않아요. 돌려받은 돈은 원금에서 빠지고 차액은 실현손익으로 보여요."}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "저장 중…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={pending} className={smallButton}>
          취소
        </button>
      </div>
      <FormMessage error={error} />
    </form>
  );
}

function toEntryValues(entry: InvestmentEntry): EntryValues {
  return {
    side: entry.side,
    tradedOn: entry.tradedOn,
    amount: formatNumber(entry.amount),
    units: entry.units === null ? "" : String(entry.units),
    usd: centsToInput(entry.usdCents),
  };
}

function EntryRow({ investment, entry }: { investment: Investment; entry: InvestmentEntry }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (mode === "edit") {
    return (
      <li className="px-3 py-2">
        <EntryForm
          investment={investment}
          initial={toEntryValues(entry)}
          submitLabel="저장"
          onSubmit={async (values) => {
            const result = await updateEntry(entry.id, values);
            if (result.ok) setMode("view");
            return result;
          }}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  const label = investment.kind === "usd" ? "납입" : entry.side === "buy" ? "매수" : "매도";
  const detail =
    investment.kind === "usd"
      ? entry.usdCents !== null && formatUsd(entry.usdCents)
      : entry.units !== null && `${formatUnits(entry.units)}주`;

  return (
    <li className="px-3 py-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span className="text-sm">
          <span className={`mr-2 font-medium ${entry.side === "sell" ? "text-income" : ""}`}>{label}</span>
          {fullDate(entry.tradedOn)}
          {detail && <span className="ml-2 text-muted">{detail}</span>}
        </span>
        <span className="flex items-center gap-2">
          <span className="text-sm font-medium">{formatWon(entry.amount)}</span>
          {mode === "view" ? (
            <>
              <button type="button" onClick={() => setMode("edit")} className={smallButton} aria-label={`${label} 기록 수정`}>
                수정
              </button>
              <button
                type="button"
                onClick={() => setMode("delete")}
                className={`${smallButton} text-expense`}
                aria-label={`${label} 기록 삭제`}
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
                    const result = await deleteEntry(entry.id);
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
          {entry.linked ? "이 기록과 내역에 들어간 지출을 함께 지울까요?" : "이 기록을 지울까요?"}
        </p>
      )}
      <FormMessage error={error} />
    </li>
  );
}

// ---- 현재가·환율 ----

function ValuationForm({
  investment,
  onDone,
}: {
  investment: Investment;
  onDone: () => void;
}) {
  const [price, setPrice] = useState(investment.currentPrice === null ? "" : formatNumber(investment.currentPrice));
  const [value, setValue] = useState(investment.currentValue === null ? "" : formatNumber(investment.currentValue));
  const [rate, setRate] = useState(investment.usdRateX100 === null ? "" : String(investment.usdRateX100 / 100));
  const [surrender, setSurrender] = useState(centsToInput(investment.surrenderCents));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      aria-label="현재가 입력"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await saveValuation(investment.id, {
            currentPrice: price,
            currentValue: value,
            usdRate: rate,
            surrenderUsd: surrender,
          });
          if (!result.ok) setError(result.error);
          else onDone();
        });
      }}
      className="flex flex-col gap-2"
    >
      <div className="grid grid-cols-2 gap-2">
        {investment.kind === "stock" && investment.trackUnits && (
          <Field label="현재가(1주)">
            <span className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                required
                autoComplete="off"
                value={price}
                disabled={pending}
                onChange={(event) => setPrice(formatAmountInput(event.target.value))}
                aria-label="현재가"
                className={`${inputClass} text-right tabular-nums`}
              />
              <span className="text-sm">원</span>
            </span>
          </Field>
        )}
        {investment.kind === "stock" && !investment.trackUnits && (
          <Field label="지금 평가금액(증권사 앱 기준)">
            <span className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                required
                autoComplete="off"
                value={value}
                disabled={pending}
                onChange={(event) => setValue(formatAmountInput(event.target.value))}
                aria-label="평가금액"
                className={`${inputClass} text-right tabular-nums`}
              />
              <span className="text-sm">원</span>
            </span>
          </Field>
        )}
        {investment.kind === "usd" && (
          <>
            <Field label="현재 환율(원/달러)">
              <input
                type="text"
                inputMode="decimal"
                required
                autoComplete="off"
                placeholder="예: 1385.2"
                value={rate}
                disabled={pending}
                onChange={(event) => setRate(decimalInput(event.target.value))}
                aria-label="현재 환율"
                className={`${inputClass} text-right tabular-nums`}
              />
            </Field>
            <Field label="해지환급금(달러, 비워도 돼요)">
              <span className="flex items-center gap-2">
                <span className="text-sm">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={surrender}
                  disabled={pending}
                  onChange={(event) => setSurrender(decimalInput(event.target.value))}
                  aria-label="해지환급금"
                  className={`${inputClass} text-right tabular-nums`}
                />
              </span>
            </Field>
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "저장 중…" : "저장"}
        </button>
        <button type="button" onClick={onDone} disabled={pending} className={smallButton}>
          취소
        </button>
      </div>
      <FormMessage error={error} />
    </form>
  );
}

// ---- 카드 ----

/** "+12,345원 (+5.21%)". 손익을 모르면 null */
function ProfitText({ profit, rate, className = "" }: { profit: number | null; rate: number | null; className?: string }) {
  if (profit === null) return null;
  return (
    <span className={`font-bold tabular-nums ${profitClass(profit)} ${className}`}>
      {formatSigned(profit)}
      {rate !== null && <span className="ml-1 text-sm font-semibold">({formatPercent(rate)})</span>}
    </span>
  );
}

/** "2026-12-12" → "12/12" (입력한 날 짧게) */
function shortDate(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

/** 카드 둘째 줄: 종류별 핵심 숫자만 한 줄로 */
function detailLine(summary: InvestmentSummary): string[] {
  const { investment } = summary;
  const when = investment.valuedOn ? ` (${shortDate(investment.valuedOn)})` : "";
  if (investment.kind === "usd") {
    return [
      `${formatUsd(summary.usdCents)} · ${summary.entries.length}회`,
      summary.averageRate !== null ? `평균 ${formatRateX100(Math.round(summary.averageRate * 100))}` : "",
      investment.usdRateX100 !== null ? `현재 ${formatRateX100(investment.usdRateX100)}${when}` : "",
      investment.surrenderCents !== null ? `해지환급금 ${formatUsd(investment.surrenderCents)}` : "",
    ].filter(Boolean);
  }
  if (investment.trackUnits) {
    return [
      summary.units !== null ? `${formatUnits(summary.units)}주` : "",
      summary.averagePrice !== null ? `평단 ${formatWon(summary.averagePrice)}` : "",
      investment.currentPrice !== null ? `현재가 ${formatWon(investment.currentPrice)}${when}` : "",
    ].filter(Boolean);
  }
  return investment.valuedOn ? [`${shortDate(investment.valuedOn)} 기준`] : [];
}

function InvestmentCard({ summary, today }: { summary: InvestmentSummary; today: string }) {
  const { investment } = summary;
  const [mode, setMode] = useState<"view" | "entry" | "value" | "edit" | "delete">("view");
  const [more, setMore] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const isUsd = investment.kind === "usd";
  const valueLabel = isUsd ? "환율" : investment.trackUnits ? "현재가" : "평가금액";

  if (mode === "edit") {
    return (
      <li className="rounded-2xl border border-accent bg-surface p-4">
        <h3 className="mb-3 font-semibold">{investment.name} 수정</h3>
        <ItemForm
          initial={{
            kind: investment.kind,
            name: investment.name,
            company: investment.company,
            trackUnits: investment.trackUnits,
            monthlyUsd: centsToInput(investment.monthlyCents),
          }}
          editing
          submitLabel="저장"
          onSubmit={async (values) => {
            const result = await updateInvestment(investment.id, values);
            if (result.ok) setMode("view");
            return result;
          }}
          onCancel={() => setMode("view")}
        />
      </li>
    );
  }

  const details = detailLine(summary);
  const textButton =
    "text-sm font-medium text-accent hover:underline disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <li className="rounded-2xl border border-border bg-surface px-4 py-3">
      {/* 1줄: 이름 · 손익 */}
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-bold">
          {investment.name}
          <span className="ml-2 text-xs font-medium text-muted">{KIND_NAMES[investment.kind]}</span>
        </p>
        {summary.profit === null ? (
          <span className="shrink-0 text-sm text-muted">{valueLabel} 입력 전</span>
        ) : (
          <ProfitText profit={summary.profit} rate={summary.profitRate} className="shrink-0 text-base" />
        )}
      </div>
      {/* 2줄: 원금 · 핵심 숫자 */}
      <p className="mt-1 text-sm tabular-nums">
        <span className="text-muted">원금</span> <span className="font-semibold">{formatWon(summary.cost)}</span>
      </p>
      {details.length > 0 && <p className="mt-0.5 text-xs text-muted tabular-nums">{details.join(" · ")}</p>}
      {!isUsd && investment.trackUnits && summary.realized !== 0 && (
        <p className="mt-0.5 text-xs text-muted tabular-nums">
          판 것의 실현손익 <span className={profitClass(summary.realized)}>{formatSigned(summary.realized)}</span>
        </p>
      )}

      {/* 동작: 자주 쓰는 두 가지만 보이고 나머지는 '더보기' */}
      {mode === "view" && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" onClick={() => setMode("entry")} className={textButton}>
            + {isUsd ? "납입" : "매수·매도"}
          </button>
          <button type="button" onClick={() => setMode("value")} className={textButton}>
            {valueLabel} 입력
          </button>
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((value) => !value)}
            className="text-sm font-medium text-muted hover:text-foreground"
          >
            {more ? "접기" : `더보기${summary.entries.length > 0 ? ` (기록 ${summary.entries.length}건)` : ""}`}
          </button>
        </div>
      )}

      {mode === "entry" && (
        <div className="mt-3 rounded-xl border border-border bg-background p-3">
          <EntryForm
            investment={investment}
            initial={{ side: "buy", tradedOn: today, amount: "", units: "", usd: centsToInput(investment.monthlyCents) }}
            submitLabel="저장"
            onSubmit={async (values) => {
              const result = await addEntry(investment.id, values);
              if (result.ok) setMode("view");
              return result;
            }}
            onCancel={() => setMode("view")}
          />
        </div>
      )}
      {mode === "value" && (
        <div className="mt-3 rounded-xl border border-border bg-background p-3">
          <ValuationForm investment={investment} onDone={() => setMode("view")} />
        </div>
      )}

      {more && mode === "view" && (
        <div className="mt-2 flex flex-col gap-2 border-t border-border pt-2">
          {summary.entries.length > 0 ? (
            <ol className="divide-y divide-border rounded-xl border border-border bg-background">
              {[...summary.entries].reverse().map((entry) => (
                <EntryRow
                  key={`${entry.id}|${entry.tradedOn}|${entry.amount}|${entry.side}`}
                  investment={investment}
                  entry={entry}
                />
              ))}
            </ol>
          ) : (
            <p className="text-xs text-muted">아직 기록이 없어요.</p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {investment.company && <span className="text-xs text-muted">{investment.company}</span>}
            <button type="button" onClick={() => setMode("edit")} className={textButton}>
              이름 수정
            </button>
            <button type="button" onClick={() => setMode("delete")} className="text-sm font-medium text-expense hover:underline">
              삭제
            </button>
          </div>
        </div>
      )}

      {mode === "delete" && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
          <span role="alert" className="font-medium">
            &lsquo;{investment.name}&rsquo;과 기록을 지울까요? 내역에 들어간 지출은 그대로 남아요.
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
                const result = await deleteInvestment(investment.id);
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

/** 저축 > 투자: 합계(원금·손익), 항목 카드, 추가 폼 */
export function InvestManager({ list, today, monthly }: { list: InvestmentSummary[]; today: string; monthly?: ReactNode }) {
  const totals = totalInvestments(list);
  const [adding, setAdding] = useState(list.length === 0);

  return (
    <div className="flex flex-col gap-4">
      {list.length > 0 && (
        <section aria-label="투자 현황" className="rounded-2xl border border-border bg-surface px-4 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm">
              <span className="text-muted">원금 합계</span>{" "}
              <span className="text-lg font-bold tabular-nums">{formatWon(totals.cost)}</span>
            </p>
            <ProfitText profit={totals.cost > 0 ? totals.profit : null} rate={totals.profitRate} className="text-lg" />
          </div>
          {totals.unvalued > 0 && (
            <p className="mt-1 text-xs text-muted">현재가·환율을 입력하지 않은 {totals.unvalued}개는 손익에서 빠져 있어요.</p>
          )}
        </section>
      )}

      {list.length > 0 && (
        <ul aria-label="투자 목록" className="flex flex-col gap-2">
          {list.map((summary) => (
            <InvestmentCard
              key={`${summary.investment.id}|${summary.entries.length}|${summary.investment.valuedOn}|${summary.investment.name}`}
              summary={summary}
              today={today}
            />
          ))}
        </ul>
      )}

      {monthly}

      <section aria-label="투자 추가" className="rounded-2xl border border-border bg-surface px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">투자 추가</h2>
          {list.length > 0 && (
            <button type="button" onClick={() => setAdding((value) => !value)} aria-expanded={adding} className={smallButton}>
              {adding ? "닫기" : "열기"}
            </button>
          )}
        </div>
        {list.length === 0 && (
          <p className="mt-1 text-sm text-muted">
            ETF·주식은 매수 금액(과 수량), 달러 상품은 매달 낸 달러와 빠져나간 원화를 기록해요. 현재가·환율을 가끔 입력하면 손익을 보여 줘요.
          </p>
        )}
        {adding && (
          <div className="mt-3">
            <ItemForm
              initial={{ kind: "stock", name: "", company: "", trackUnits: true, monthlyUsd: "" }}
              editing={false}
              submitLabel="추가"
              onSubmit={(values) => createInvestment(values)}
            />
          </div>
        )}
      </section>
    </div>
  );
}
