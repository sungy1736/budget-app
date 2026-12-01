"use client";

import { useState, useTransition } from "react";
import { resetPeriodOverride, savePeriodDefaults, savePeriodOverride } from "@/app/settings/period/actions";
import { formatAmountInput, formatNumber } from "@/lib/format";

const inputClass =
  "rounded-lg border border-border bg-background px-2.5 py-1.5 text-base outline-none focus:border-accent disabled:opacity-60 md:text-sm";
const buttonClass =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primaryClass =
  "shrink-0 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** 화면에 보이는 기간 한 줄(서버에서 계산해 넘긴다). */
export type PeriodRowData = {
  key: string;
  /** "11/25 ~ 12/24" 또는 "2026년 11월" */
  label: string;
  /** "2026년 11월분". 달력 월이면 빈 문자열 */
  sub: string;
  start: string;
  /** 마지막 날(포함) */
  lastDate: string;
  /** 이 기간에 적용되는 한 달 생활비(예외 > 기본값). 설정이 없으면 null */
  budget: number | null;
  /** 이 기간에 따로 정한 예외가 있는지 */
  overridden: boolean;
  /** 지금 진행 중인 기간인지 */
  current: boolean;
};

function Message({ result }: { result: { ok: boolean; text: string } | null }) {
  if (!result) return null;
  return (
    <p
      role={result.ok ? "status" : "alert"}
      className={`mt-2 text-sm font-medium ${result.ok ? "text-income" : "text-expense"}`}
    >
      {result.text}
    </p>
  );
}

/** 기본값: 월 시작일과 한 달 생활비 */
function DefaultsForm({ startDay, budget }: { startDay: number; budget: number | null }) {
  const [day, setDay] = useState(String(startDay));
  const [amount, setAmount] = useState(budget === null ? "" : formatNumber(budget));
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function save() {
    setResult(null);
    startTransition(async () => {
      const response = await savePeriodDefaults(day, amount);
      setResult(response.ok ? { ok: true, text: "저장했어요." } : { ok: false, text: response.error });
    });
  }

  return (
    <form
      aria-label="기간 기본값"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      className="rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="font-semibold">기본값</h2>
      <p className="mt-1 text-sm text-muted">
        모든 달에 자동으로 적용돼요. 종료일은 다음 시작일 하루 전이에요. 월 시작일이 25일이면 11/25 ~ 12/24(종료일 매달 24일)가
        &lsquo;11월분&rsquo;이 돼요.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">월 시작일(1~28일, 보통 급여일)</span>
          <span className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={28}
              required
              value={day}
              disabled={pending}
              onChange={(event) => setDay(event.target.value)}
              aria-label="월 시작일"
              className={`${inputClass} w-24 text-right tabular-nums`}
            />
            <span className="text-sm">일</span>
          </span>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-muted">한 달 생활비(비우면 내역의 &lsquo;생활비&rsquo; 합계)</span>
          <span className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="예: 400,000"
              value={amount}
              disabled={pending}
              onChange={(event) => setAmount(formatAmountInput(event.target.value))}
              aria-label="한 달 생활비 기본값"
              className={`${inputClass} w-40 text-right tabular-nums`}
            />
            <span className="text-sm">원</span>
          </span>
        </label>
      </div>
      <div className="mt-3">
        <button type="submit" disabled={pending} className={primaryClass}>
          {pending ? "저장하는 중…" : "저장"}
        </button>
      </div>
      <Message result={result} />
    </form>
  );
}

/** 기간 한 줄: 보기와 수정(시작일·생활비) */
function PeriodRow({ row, defaultBudget }: { row: PeriodRowData; defaultBudget: number | null }) {
  const [editing, setEditing] = useState(false);
  const [start, setStart] = useState(row.start);
  const [end, setEnd] = useState(row.lastDate);
  const [amount, setAmount] = useState(row.budget === null ? "" : formatNumber(row.budget));
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function open() {
    setStart(row.start);
    setEnd(row.lastDate);
    setAmount(row.budget === null ? "" : formatNumber(row.budget));
    setResult(null);
    setEditing(true);
  }

  function save() {
    setResult(null);
    startTransition(async () => {
      const response = await savePeriodOverride(row.key, start, end, amount);
      if (response.ok) setEditing(false);
      else setResult({ ok: false, text: response.error });
    });
  }

  function reset() {
    setResult(null);
    startTransition(async () => {
      const response = await resetPeriodOverride(row.key);
      if (response.ok) setEditing(false);
      else setResult({ ok: false, text: response.error });
    });
  }

  return (
    <li className={`px-4 py-3 ${row.current ? "bg-accent/5" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {row.label}
            {row.current && <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">지금</span>}
            {row.overridden && <span className="ml-2 rounded-full bg-border px-2 py-0.5 text-xs font-medium">직접 수정</span>}
          </p>
          {row.sub && <p className="text-xs text-muted">{row.sub}</p>}
        </div>
        <p className="shrink-0 text-sm tabular-nums">
          {row.budget === null ? <span className="text-muted">생활비 미설정</span> : `${formatNumber(row.budget)}원`}
        </p>
        {!editing && (
          <button type="button" onClick={open} aria-label={`${row.label} 수정`} className={buttonClass}>
            수정
          </button>
        )}
      </div>

      {editing && (
        <form
          aria-label={`${row.label} 수정`}
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
          className="mt-3 flex flex-wrap items-end gap-3"
        >
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">시작일</span>
            <input
              type="date"
              required
              value={start}
              disabled={pending}
              onChange={(event) => setStart(event.target.value)}
              aria-label="이 기간의 시작일"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">종료일(이 날까지)</span>
            <input
              type="date"
              required
              value={end}
              disabled={pending}
              onChange={(event) => setEnd(event.target.value)}
              aria-label="이 기간의 종료일"
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted">
              한 달 생활비{defaultBudget !== null ? ` (기본 ${formatNumber(defaultBudget)}원)` : ""}
            </span>
            <span className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={amount}
                disabled={pending}
                onChange={(event) => setAmount(formatAmountInput(event.target.value))}
                aria-label="이 기간의 한 달 생활비"
                className={`${inputClass} w-36 text-right tabular-nums`}
              />
              <span className="text-sm">원</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={primaryClass}>
              {pending ? "저장 중…" : "저장"}
            </button>
            {row.overridden && (
              <button type="button" onClick={reset} disabled={pending} className={buttonClass}>
                기본값으로 되돌리기
              </button>
            )}
            <button type="button" onClick={() => setEditing(false)} disabled={pending} className={buttonClass}>
              취소
            </button>
          </div>
        </form>
      )}
      <Message result={result} />
    </li>
  );
}

/** 설정 > 생활비 기간: 기본값과 기간별 확인·수정 */
export function PeriodSettingsForm({
  startDay,
  budget,
  rows,
}: {
  startDay: number;
  budget: number | null;
  rows: PeriodRowData[];
}) {
  return (
    <div className="flex flex-col gap-6">
      {/* key: 저장해서 서버 값이 바뀌면 입력 칸을 새 값으로 다시 시작한다. */}
      <DefaultsForm key={`${startDay}|${budget}`} startDay={startDay} budget={budget} />
      <section aria-label="기간별 설정">
        <h2 className="mb-1 font-semibold">기간별 확인·수정</h2>
        <p className="mb-3 text-sm text-muted">
          기본값으로 만들어진 기간이에요. 급여가 당겨지는 달처럼 예외인 달만 수정하세요. 기간은 빈 날 없이 이어져서,
          시작일을 바꾸면 앞 기간의 종료일이, 종료일을 바꾸면 다음 기간의 시작일이 자동으로 맞춰져요.
        </p>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
          {rows.map((row) => (
            <PeriodRow key={`${row.key}|${row.start}|${row.budget}|${row.overridden}`} row={row} defaultBudget={budget} />
          ))}
        </ul>
      </section>
    </div>
  );
}
