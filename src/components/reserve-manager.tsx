"use client";

import { useRef, useState, useTransition } from "react";
import {
  addReserveEntry,
  deleteReserveEntry,
  saveReserveSettings,
  updateReserveEntry,
} from "@/app/reserve/actions";
import { CollapsibleGroups } from "@/components/collapsible-groups";
import {
  KIND_LABEL,
  KindPill,
  RESERVE_GRID_TEMPLATE,
  RESERVE_TABLE_MIN_WIDTH,
  ReserveHeaderCells,
  ReserveTableBody,
  ReserveTableHead,
} from "@/components/reserve-table";
import { formatDayLabel } from "@/lib/date";
import { formatAmountInput, formatNumber, formatWon } from "@/lib/format";
import type { ReserveEntry, ReserveSettings, ReserveSummary } from "@/lib/reserve-calc";
import { MAX_RESERVE_MEMO_LENGTH, type ReserveKind } from "@/lib/reserve-input";

// 폰에서 입력 칸을 눌러도 화면이 확대되지 않도록 글자를 16px(text-base)로 둔다.
const fieldClass =
  "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-base font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent";
const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primaryButton =
  "shrink-0 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function FieldLabel({ children }: { children: string }) {
  return <span className="mb-1 block text-xs font-medium text-muted">{children}</span>;
}

/** "2026-12-02" → "2026년 12월 2일 (수)". 해가 바뀌어도 알아볼 수 있게 연도를 붙인다. */
function fullDate(date: string): string {
  return `${date.slice(0, 4)}년 ${formatDayLabel(date)}`;
}

/** 시작 금액·시작일·목표를 입력하는 폼. 처음 시작할 때와 나중에 고칠 때 함께 쓴다. */
function SettingsForm({
  initial,
  today,
  submitLabel,
  onDone,
}: {
  initial: ReserveSettings | null;
  today: string;
  submitLabel: string;
  /** 저장에 성공했을 때(수정 폼을 닫는 데 쓴다) */
  onDone?: () => void;
}) {
  const [startAmount, setStartAmount] = useState(initial ? formatNumber(initial.startAmount) : "");
  const [startDate, setStartDate] = useState(initial?.startDate ?? today);
  const [goal, setGoal] = useState(initial?.goal != null ? formatNumber(initial.goal) : "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await saveReserveSettings({ startAmount, startDate, goal });
      if (!result.ok) setError(result.error);
      else onDone?.();
    });
  }

  return (
    <form
      aria-label="비상금 시작 설정"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-3"
    >
      <div className="grid grid-cols-2 gap-3">
        <label>
          <FieldLabel>시작 금액(지금 있는 비상금)</FieldLabel>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={startAmount}
            disabled={pending}
            onChange={(event) => setStartAmount(formatAmountInput(event.target.value))}
            aria-label="시작 금액"
            className={`${fieldClass} text-right tabular-nums`}
          />
        </label>
        <label>
          <FieldLabel>시작한 날</FieldLabel>
          <input
            type="date"
            required
            value={startDate}
            disabled={pending}
            onChange={(event) => setStartDate(event.target.value)}
            aria-label="시작한 날"
            className={fieldClass}
          />
        </label>
        <label className="col-span-2">
          <FieldLabel>목표 금액(정하지 않아도 돼요)</FieldLabel>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="예: 10,000,000"
            value={goal}
            disabled={pending}
            onChange={(event) => setGoal(formatAmountInput(event.target.value))}
            aria-label="목표 금액"
            className={`${fieldClass} text-right tabular-nums`}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-expense">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onDone && (
          <button type="button" disabled={pending} onClick={onDone} className={smallButton}>
            취소
          </button>
        )}
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "저장 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

/** 현재 잔액, 목표 진행(진행 막대), 입금·출금 합계. 생활비 화면의 카드와 같은 모양이다. */
function SummaryCard({ settings, summary, today }: { settings: ReserveSettings; summary: ReserveSummary; today: string }) {
  const [editing, setEditing] = useState(false);
  const negative = summary.balance < 0;
  const barPercent = Math.min(summary.percent ?? 0, 100);

  return (
    <section aria-label="비상금 현황" className="mb-6 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-bold">비상금</h2>
      <p className={`mt-3 text-2xl font-bold tabular-nums ${negative ? "text-expense" : ""}`}>{formatWon(summary.balance)}</p>
      {negative && (
        <p className="mt-1 text-sm font-medium text-expense">출금이 시작 금액과 입금보다 많아요. 기록을 확인해 주세요.</p>
      )}

      {summary.goal !== null && summary.percent !== null && summary.remaining !== null && (
        <>
          <div
            role="progressbar"
            aria-label="비상금 목표 달성 비율"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={barPercent}
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-border"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${barPercent}%` }} />
          </div>
          <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm tabular-nums text-muted">
            <span>달성 {summary.percent}%</span>
            <span>목표 {formatWon(summary.goal)}</span>
          </p>
          <p className="mt-2 text-sm">
            {summary.remaining > 0 ? `목표까지 ${formatWon(summary.remaining)} 남았어요.` : "목표를 이뤘어요."}
          </p>
        </>
      )}

      <p className="mt-3 text-sm text-muted">
        입금 <span className="font-medium text-income">+{formatWon(summary.totalIn)}</span> · 출금{" "}
        <span className="font-medium text-expense">-{formatWon(summary.totalOut)}</span>
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span>
          {fullDate(settings.startDate)}에 {formatWon(summary.startAmount)}으로 시작
        </span>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="font-medium text-accent underline">
            시작 금액·목표 수정
          </button>
        )}
      </p>
      {editing && (
        <div className="mt-3 border-t border-border pt-3">
          <SettingsForm initial={settings} today={today} submitLabel="저장" onDone={() => setEditing(false)} />
        </div>
      )}
    </section>
  );
}

/**
 * 입금·출금 한 건을 입력하는 입력 표 줄. 큰 화면은 내역·생활비 화면과 같은 모양(머리글 아이콘, 열 구분선)으로
 * 한 줄에 구분·내용·금액·잔액·날짜가 놓이고, 폰은 구분·내용을 위에, 금액·날짜·추가 버튼을 아래에 둔 카드 줄이 된다.
 * 잔액 칸에는 지금 입력한 금액을 반영했을 때의 잔액을 미리 보여 준다.
 */
function AddForm({ summary, today }: { summary: ReserveSummary; today: string }) {
  const [kind, setKind] = useState<ReserveKind>("in");
  const [memo, setMemo] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const memoRef = useRef<HTMLInputElement>(null);

  const entered = Number(amount.replace(/\D/g, "")) || 0;
  const preview = summary.balance + (kind === "in" ? entered : -entered);

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await addReserveEntry({ kind, amount, occurredOn: date, memo });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // 저장했으면 금액·내용만 비우고, 구분·날짜는 이어서 쓴다(같은 날 여러 건을 입력하기 쉽다).
      setAmount("");
      setMemo("");
      memoRef.current?.focus();
    });
  }

  const cell = "md:border-l md:border-border md:p-1.5";
  // 폰은 16px(text-base): 그보다 작으면 아이폰이 입력 칸을 누를 때 화면을 확대한다.
  const input =
    "w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-base font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent md:rounded-lg md:px-2 md:py-1 md:text-sm";

  return (
    <form
      aria-label="입금 출금 입력"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mb-8"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-accent" />
        <h2 className="text-lg font-bold">입금·출금 입력</h2>
        <span className="basis-full text-sm text-muted md:basis-auto">
          {kind === "out" ? "어디에 썼는지" : "어떤 돈인지"} 내용에 적어 두면 나중에 알기 쉬워요. 내역·생활비 합계에는 섞이지 않아요.
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface/50">
        {/* 열 이름: 큰 화면에서만 보인다(폰은 칸마다 안내 글자가 있다). */}
        <div
          aria-hidden="true"
          className={`hidden border-b border-border text-sm text-muted md:grid ${RESERVE_GRID_TEMPLATE}`}
        >
          <ReserveHeaderCells />
        </div>

        <div
          className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-2 p-2.5 md:gap-0 md:p-0 ${RESERVE_GRID_TEMPLATE}`}
        >
          <div className="md:p-1.5">
            <select
              aria-label="구분"
              value={kind}
              disabled={pending}
              onChange={(event) => setKind(event.target.value as ReserveKind)}
              className={`${input} ${kind === "in" ? "text-income" : "text-expense"}`}
            >
              <option value="in">입금</option>
              <option value="out">출금</option>
            </select>
          </div>
          <div className={`col-span-2 md:col-span-1 ${cell}`}>
            <input
              ref={memoRef}
              type="text"
              maxLength={MAX_RESERVE_MEMO_LENGTH}
              autoComplete="off"
              placeholder={kind === "out" ? "내용 (예: 병원비)" : "내용 (예: 12월 저축)"}
              aria-label="내용"
              value={memo}
              disabled={pending}
              onChange={(event) => setMemo(event.target.value)}
              className={input}
            />
          </div>
          <div className={cell}>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              placeholder="금액"
              aria-label="금액"
              value={amount}
              disabled={pending}
              onChange={(event) => setAmount(formatAmountInput(event.target.value))}
              className={`${input} text-right tabular-nums`}
            />
          </div>
          {/* 잔액 미리보기. 폰에서는 맨 아래 줄 전체를 쓴다. */}
          <div
            className={`order-last col-span-3 text-sm tabular-nums text-muted md:order-none md:col-span-1 md:px-3 md:text-right ${
              "md:border-l md:border-border"
            }`}
          >
            <span aria-live="polite">
              {entered > 0 ? (
                <>
                  <span className="md:hidden">추가하면 잔액 </span>
                  <span className={preview < 0 ? "font-semibold text-expense" : "font-semibold text-foreground"}>
                    {formatNumber(preview)}
                  </span>
                </>
              ) : (
                <>
                  <span className="md:hidden">현재 잔액 </span>
                  {formatNumber(summary.balance)}
                </>
              )}
            </span>
          </div>
          <div className={cell}>
            <input
              type="date"
              required
              value={date}
              disabled={pending}
              onChange={(event) => setDate(event.target.value)}
              aria-label="날짜"
              className={input}
            />
          </div>
          <div className="flex items-center justify-center md:border-l md:border-border md:p-1.5">
            <button
              type="submit"
              disabled={pending}
              className="h-10 whitespace-nowrap rounded-xl bg-accent px-4 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:h-8 md:w-full md:rounded-lg md:px-0 md:text-sm"
            >
              {pending ? "저장 중…" : "추가"}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-expense">
          {error}
        </p>
      )}
    </form>
  );
}

/** 폰용 기록 한 줄. 보기, 수정, 삭제 확인 세 가지 모양이 있다. */
function EntryCardRow({ item }: { item: ReserveEntry }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<ReserveKind>(item.kind);
  const [date, setDate] = useState(item.occurredOn);
  const [amount, setAmount] = useState(formatAmountInput(String(item.amount)));
  const [memo, setMemo] = useState(item.memo);
  const label = `${item.memo || "내용 없음"} ${KIND_LABEL[item.kind]} ${formatWon(item.amount)}`;
  const isIn = item.kind === "in";

  function open(next: "edit" | "delete") {
    setError(null);
    setKind(item.kind);
    setDate(item.occurredOn);
    setAmount(formatAmountInput(String(item.amount)));
    setMemo(item.memo);
    setMode(next);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateReserveEntry(item.id, { kind, amount, occurredOn: date, memo });
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteReserveEntry(item.id);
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
            <FieldLabel>구분</FieldLabel>
            <select value={kind} onChange={(event) => setKind(event.target.value as ReserveKind)} className={fieldClass}>
              <option value="in">입금</option>
              <option value="out">출금</option>
            </select>
          </label>
          <label>
            <FieldLabel>금액</FieldLabel>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(formatAmountInput(event.target.value))}
              aria-label="금액"
              className={`${fieldClass} text-right tabular-nums`}
            />
          </label>
          <label className="col-span-2">
            <FieldLabel>날짜</FieldLabel>
            <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} />
          </label>
          <label className="col-span-2">
            <FieldLabel>내용</FieldLabel>
            <input
              type="text"
              value={memo}
              maxLength={MAX_RESERVE_MEMO_LENGTH}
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
          <button type="button" disabled={pending} onClick={() => setMode("view")} className={smallButton}>
            취소
          </button>
          <button type="submit" disabled={pending} className={primaryButton}>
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
          &lsquo;{item.memo || "내용 없음"}&rsquo; {KIND_LABEL[item.kind]} {formatWon(item.amount)}을 삭제할까요? 잔액도 함께 바뀌고 되돌릴 수 없어요.
        </p>
        {error && (
          <p role="alert" className="text-sm font-medium text-expense">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => setMode("view")} className={smallButton}>
            취소
          </button>
          <button type="button" disabled={pending} onClick={remove} className={`${smallButton} border-expense text-expense`}>
            {pending ? "삭제하는 중…" : "삭제"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className={`truncate ${item.memo ? "" : "text-muted"}`}>{item.memo || "내용 없음"}</p>
        <p className="flex items-center gap-2 text-xs text-muted">
          <KindPill kind={item.kind} />
          <span className={`truncate tabular-nums ${item.balanceAfter < 0 ? "text-expense" : ""}`}>
            잔액 {formatWon(item.balanceAfter)}
          </span>
        </p>
      </div>
      <span className={`shrink-0 font-semibold tabular-nums ${isIn ? "text-income" : "text-expense"}`}>
        {isIn ? "+" : "-"}
        {formatWon(item.amount)}
      </span>
      <button type="button" aria-label={`${label} 수정`} onClick={() => open("edit")} className={smallButton}>
        수정
      </button>
      <button type="button" aria-label={`${label} 삭제`} onClick={() => open("delete")} className={`${smallButton} text-expense`}>
        삭제
      </button>
    </div>
  );
}

/** 날짜별 합계(입금은 +, 출금은 -)를 "+300,000원" 꼴로 */
function signedTotal(items: ReserveEntry[]): string {
  const net = items.reduce((sum, item) => sum + (item.kind === "in" ? item.amount : -item.amount), 0);
  return `${net >= 0 ? "+" : "-"}${formatWon(Math.abs(net))}`;
}

/**
 * 기록 목록. 날짜별로 묶어 그날 합계를 보여 주고(제목을 눌러 접고 펼침), 줄마다 그 자리에서 수정하거나 삭제(확인 후)할 수 있다.
 * 큰 화면은 내역·생활비 화면과 같은 표(머리글 한 번, 날짜마다 표), 폰은 카드 줄로 보여 준다.
 */
function EntryList({ entries, entryCount, today }: { entries: ReserveEntry[]; entryCount: number; today: string }) {
  const dates = [...new Set(entries.map((entry) => entry.occurredOn))];
  const groups = dates.map((date) => {
    const items = entries.filter((entry) => entry.occurredOn === date);
    // 올해가 아닌 날짜는 연도를 붙여 알아보기 쉽게 한다.
    const label = date.slice(0, 4) === today.slice(0, 4) ? formatDayLabel(date) : fullDate(date);
    return { key: date, label, meta: signedTotal(items), items };
  });

  return (
    <section aria-label="비상금 기록" className="mb-6">
      <h2 className="mb-3 text-lg font-bold">
        기록 <span className="text-sm font-normal text-muted">{entryCount}건</span>
      </h2>

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          아직 입금·출금 기록이 없어요. 위에서 추가해 보세요.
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
                      <li key={`${item.id}|${item.kind}|${item.amount}|${item.occurredOn}|${item.memo}`}>
                        <EntryCardRow item={item} />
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
              minWidth={RESERVE_TABLE_MIN_WIDTH}
              before={<ReserveTableHead />}
              items={groups.map((group) => ({
                key: group.key,
                label: group.label,
                meta: group.meta,
                body: <ReserveTableBody items={group.items} />,
              }))}
            />
          </div>
          {entryCount > entries.length && (
            <p className="mt-2 text-xs text-muted">
              최근 {entries.length}건만 보여요(전체 {entryCount}건). 잔액에는 전체가 반영돼요.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** 비상금 화면: 시작 설정(처음 한 번), 현재 잔액·목표 카드, 입금·출금 입력 표, 날짜별 기록 */
export function ReserveManager({
  settings,
  summary,
  entries,
  entryCount,
  today,
}: {
  /** 아직 시작 금액을 정하지 않았으면 null */
  settings: ReserveSettings | null;
  summary: ReserveSummary | null;
  entries: ReserveEntry[];
  entryCount: number;
  today: string;
}) {
  if (settings === null || summary === null) {
    return (
      <section aria-label="비상금 시작" className="mb-6 rounded-2xl border border-border bg-surface p-4">
        <h2 className="font-bold">비상금을 시작해요</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          지금 비상금이 얼마인지 적으면 거기서부터 입금·출금을 기록하고 잔액을 계산해요. 내역·생활비 합계에는 섞이지 않아요.
        </p>
        <SettingsForm initial={null} today={today} submitLabel="시작하기" />
      </section>
    );
  }

  return (
    <>
      <SummaryCard settings={settings} summary={summary} today={today} />
      <AddForm summary={summary} today={today} />
      <EntryList entries={entries} entryCount={entryCount} today={today} />
    </>
  );
}
