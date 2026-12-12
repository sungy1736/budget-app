"use client";

import { useState, useTransition } from "react";
import { deleteCardTransaction, updateCardLabel, updateCardNote, updateCardNotes } from "@/app/cards/actions";
import { MAX_LABEL_LENGTH, NO_NOTE_LABEL } from "@/lib/card-import";
import type { CardTransaction } from "@/lib/cards";
import { issuerName } from "@/lib/card-issuers";
import {
  activeFilterCount,
  applyFilters,
  DEFAULT_SORT,
  EMPTY_FILTERS,
  effectiveFilters,
  filterOptions,
  nextSort,
  NO_LABEL,
  NO_NOTE,
  sortRows,
  type Filters,
  type Sort,
  type SortKey,
} from "@/lib/card-list-view";
import { formatMonthLabel } from "@/lib/date";
import { formatWon } from "@/lib/format";

const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

// 넓은 화면의 한 줄 칸 구성: (선택) | 일자 | 카드사 | 사용처 | 금액 | 분류 | 비고 | 삭제
// 사용처는 남는 폭을 쓰되 넘치는 글자는 말줄임(…)으로 줄인다(전체 이름은 마우스를 올리면 보인다).
const ROW_GRID =
  "md:grid md:grid-cols-[1.25rem_3rem_2.75rem_minmax(0,1fr)_6rem_6.5rem_6.5rem_3.5rem] md:gap-3";

const inputClass =
  "min-w-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent disabled:opacity-60";

/**
 * 카드 내역 한 줄. 분류(자동으로 채워지는 값, 입력칸)와 비고(카드를 쓴 사람, 선택 상자)를 바로 고치고
 * (분류는 입력을 마치면, 비고는 고르는 즉시 저장), 삭제는 확인 후 한다.
 */
function CardRow({
  item,
  fixedName,
  noteOptions,
  selected,
  onSelect,
}: {
  item: CardTransaction;
  /** 설정 > 카드 비고에서 정한 선택지 */
  noteOptions: string[];
  /** 고정지출(카드 결제)로 알아본 줄이면 그 이름 */
  fixedName?: string;
  /** 여러 줄 비고 바꾸기를 위해 골라 둔 줄인지 */
  selected: boolean;
  onSelect: (checked: boolean) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [label, setLabel] = useState(item.label);
  const [note, setNote] = useState(item.note);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  function saveLabel() {
    const next = label.trim();
    if (next === item.label) return;
    setError(null);
    startTransition(async () => {
      const result = await updateCardLabel(item.id, next);
      if (!result.ok) {
        setError(result.error);
        setLabel(item.label);
      }
    });
  }

  function changeNote(next: string) {
    setNote(next);
    if (next === item.note) return;
    setError(null);
    startTransition(async () => {
      const result = await updateCardNote(item.id, next);
      if (!result.ok) {
        setError(result.error);
        setNote(item.note);
      }
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCardTransaction(item.id);
      // 성공하면 목록이 다시 그려지면서 이 줄이 사라진다.
      if (!result.ok) {
        setError(result.error);
        setConfirming(false);
      }
    });
  }

  if (confirming) {
    return (
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="text-sm font-medium">
          {shortDate(item.usedOn)} {issuerName(item.issuer)} &lsquo;{item.merchant}&rsquo; {formatWon(item.amount)}을
          삭제할까요? 되돌릴 수 없어요.
        </p>
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={smallButton}>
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
    <div className="px-4 py-2.5">
      {/* 폰: 위 줄(일자·카드사·사용처·금액)과 아래 줄(분류·비고·삭제). 넓은 화면: 한 줄(ROW_GRID). */}
      <div className={`flex flex-col gap-1.5 ${ROW_GRID} md:items-center`}>
        <div className="flex items-center gap-2 md:contents">
          <input
            type="checkbox"
            checked={selected}
            onChange={(event) => onSelect(event.target.checked)}
            aria-label={`${shortDate(item.usedOn)} ${item.merchant} 선택`}
            className="size-4 shrink-0 md:justify-self-center"
          />
          <span className="w-11 shrink-0 text-sm tabular-nums text-muted md:w-auto">{shortDate(item.usedOn)}</span>
          <span
            className={`shrink-0 rounded-md px-1.5 py-0.5 text-center text-xs font-semibold md:justify-self-start ${
              item.issuer === "kb" ? "bg-border text-foreground" : "bg-accent/10 text-accent"
            }`}
          >
            {issuerName(item.issuer)}
          </span>
          <span className="min-w-0 flex-1" title={item.kind && item.kind !== "일시불" ? `${item.merchant} (${item.kind})` : item.merchant}>
            <span className="block truncate text-sm">
              {item.merchant}
              {fixedName && (
                <span
                  title={`고정지출: ${fixedName}`}
                  className="ml-1.5 rounded bg-accent/10 px-1 py-0.5 align-middle text-[0.65rem] font-semibold text-accent"
                >
                  고정
                </span>
              )}
            </span>
            {item.kind && item.kind !== "일시불" && (
              <span className="block truncate text-xs text-muted">{item.kind}</span>
            )}
          </span>
          <span
            className={`shrink-0 text-right text-sm font-semibold tabular-nums ${item.amount < 0 ? "text-income" : ""}`}
          >
            {formatWon(item.amount)}
          </span>
        </div>
        <div className="flex items-center gap-2 md:contents">
          <input
            type="text"
            value={label}
            maxLength={MAX_LABEL_LENGTH}
            autoComplete="off"
            placeholder="분류"
            aria-label={`${item.merchant} 분류`}
            disabled={pending}
            onChange={(event) => setLabel(event.target.value)}
            onBlur={saveLabel}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            className={`${inputClass} w-[32%] md:w-auto`}
          />
          <select
            value={note}
            aria-label={`${item.merchant} 비고`}
            disabled={pending}
            onChange={(event) => changeNote(event.target.value)}
            className={`${inputClass} flex-1 md:flex-none ${note === "" ? "text-muted" : ""}`}
          >
            <option value="">{NO_NOTE_LABEL}</option>
            {noteOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
            {/* 선택지에 없는 예전 값은 그대로 보여 준다(다른 값으로 바꾸면 사라진다). */}
            {note !== "" && !noteOptions.includes(note) && (
              <option value={note}>{note}</option>
            )}
          </select>
          <button
            type="button"
            aria-label={`${item.merchant} 삭제`}
            disabled={pending}
            onClick={() => setConfirming(true)}
            className={`${smallButton} text-expense`}
          >
            삭제
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium text-expense">
          {error}
        </p>
      )}
    </div>
  );
}

/** "2026-11-13" → "11/13" */
function shortDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}/${day}`;
}

const controlBase =
  "h-9 rounded-lg border bg-background px-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** 값이 정해져 있으면 테두리를 강조해, 어떤 조건이 걸려 있는지 한눈에 보이게 한다. */
function controlClass(active: boolean) {
  return `${controlBase} ${active ? "border-accent font-semibold" : "border-border text-muted"}`;
}

const SORT_LABELS: Record<SortKey, string> = {
  date: "일자",
  issuer: "카드사",
  merchant: "사용처",
  amount: "금액",
  label: "분류",
  note: "비고",
};

/** 넓은 화면의 열 제목. 누르면 그 열로 정렬하고, 다시 누르면 방향이 바뀐다. */
function SortHeader({
  sortKey,
  sort,
  onSort,
  className = "",
}: {
  sortKey: SortKey;
  sort: Sort;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === sortKey;
  const name = SORT_LABELS[sortKey];
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      aria-label={
        active
          ? `${name} 정렬, 현재 ${sort.direction === "asc" ? "오름차순" : "내림차순"}. 누르면 방향이 바뀌어요`
          : `${name}순으로 정렬`
      }
      className={`flex items-center gap-1 rounded-md py-0.5 text-sm font-medium transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent ${
        active ? "text-foreground" : "text-muted"
      } ${className}`}
    >
      {name}
      <span aria-hidden="true" className={`text-[0.7rem] ${active ? "" : "opacity-0"}`}>
        {active && sort.direction === "asc" ? "▲" : "▼"}
      </span>
    </button>
  );
}

/**
 * 그 달(청구월)의 카드 내역 목록. 한 줄마다 일자·카드사·사용처·금액·비고를 보여 준다.
 * 열 제목을 눌러 정렬하고(폰은 정렬 선택), 카드사·비고·이용월·검색어로 좁힌다. 모두 브라우저에서 바로 처리한다.
 */
export function CardList({
  month,
  transactions,
  fixedNames = {},
  noteOptions,
}: {
  month: string;
  transactions: CardTransaction[];
  /** 설정 > 카드 비고에서 정한 선택지 */
  noteOptions: string[];
  /** 고정지출(카드 결제)로 알아본 줄 id → 고정지출 이름 */
  fixedNames?: Record<number, string>;
}) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [panelOpen, setPanelOpen] = useState(false);
  // 여러 줄 비고 바꾸기용 선택. 필터로 가려진 줄은 바뀌지 않도록 아래에서 보이는 줄만 센다.
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [bulkNote, setBulkNote] = useState<string | null>(null);
  const [bulkPending, startBulk] = useTransition();
  const [bulkMessage, setBulkMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // 한 달 내역은 많아야 수백 건이라 렌더링마다 바로 거르고 정렬해도 충분히 빠르다.
  const options = filterOptions(transactions);

  // 목록이 바뀌어(비고를 고치는 등) 선택한 값이 더는 없으면 그 조건은 푼다.
  const effective = effectiveFilters(filters, options);
  const shown = sortRows(applyFilters(transactions, effective), sort);
  const activeCount = activeFilterCount(effective);
  // 폰에서 '필터' 버튼 옆 숫자는 검색을 뺀, 펼침 영역 안의 조건 수다.
  const panelCount =
    (effective.issuer ? 1 : 0) + (effective.label ? 1 : 0) + (effective.note ? 1 : 0) + (effective.usedMonth ? 1 : 0);
  const shownTotal = shown.reduce((sum, item) => sum + item.amount, 0);
  const selectedIds = shown.filter((item) => selected.has(item.id)).map((item) => item.id);
  const allSelected = shown.length > 0 && selectedIds.length === shown.length;

  function toggleOne(id: number, checked: boolean) {
    setBulkMessage(null);
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function toggleAll(checked: boolean) {
    setBulkMessage(null);
    setSelected((current) => {
      const next = new Set(current);
      for (const item of shown) {
        if (checked) next.add(item.id);
        else next.delete(item.id);
      }
      return next;
    });
  }

  function applyBulkNote() {
    if (bulkNote === null || selectedIds.length === 0) return;
    const note = bulkNote;
    setBulkMessage(null);
    startBulk(async () => {
      const result = await updateCardNotes(selectedIds, note);
      if (!result.ok) {
        setBulkMessage({ kind: "error", text: result.error });
        return;
      }
      setBulkMessage({
        kind: "ok",
        text: `${result.count}건의 비고를 '${note || NO_NOTE_LABEL}'(으)로 바꿨어요.`,
      });
      setSelected(new Set());
      setBulkNote(null);
    });
  }

  function update(patch: Partial<Filters>) {
    setFilters({ ...effective, ...patch });
  }

  return (
    <section aria-label="카드 내역 목록" className="mb-6">
      <h2 className="mb-3 text-lg font-bold">
        {formatMonthLabel(month)} 카드 내역{" "}
        <span className="text-sm font-normal text-muted">{transactions.length}건</span>
      </h2>
      {transactions.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
          이 달에 저장된 카드 내역이 없어요. 위에서 카드사 엑셀을 올려 보세요.
        </p>
      ) : (
        <>
          <div role="search" aria-label="카드 내역 필터" className="mb-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={effective.query}
                onChange={(event) => update({ query: event.target.value })}
                maxLength={50}
                placeholder="사용처·분류·비고 검색"
                aria-label="카드 내역 검색"
                className={`${controlBase} ${
                  effective.query.trim() ? "border-accent font-semibold" : "border-border"
                } min-w-0 flex-1 text-foreground placeholder:font-normal placeholder:text-muted md:w-56 md:flex-none`}
              />
              <button
                type="button"
                aria-expanded={panelOpen}
                aria-controls="card-filter-panel"
                onClick={() => setPanelOpen((open) => !open)}
                className={`${controlClass(panelCount > 0)} whitespace-nowrap md:hidden`}
              >
                필터{panelCount > 0 ? ` ${panelCount}` : ""}
              </button>

              <div
                id="card-filter-panel"
                className={`${panelOpen ? "grid" : "hidden"} w-full grid-cols-2 gap-2 md:flex md:w-auto md:flex-wrap md:items-center`}
              >
                <select
                  value={effective.issuer}
                  onChange={(event) => update({ issuer: event.target.value })}
                  aria-label="카드사 필터"
                  className={`${controlClass(effective.issuer !== "")} min-w-0`}
                >
                  <option value="">카드사 전체</option>
                  {options.issuers.map((issuer) => (
                    <option key={issuer} value={issuer}>
                      {issuerName(issuer)}
                    </option>
                  ))}
                </select>
                <select
                  value={effective.label}
                  onChange={(event) => update({ label: event.target.value })}
                  aria-label="분류 필터"
                  className={`${controlClass(effective.label !== "")} min-w-0`}
                >
                  <option value="">분류 전체</option>
                  {options.hasNoLabel && <option value={NO_LABEL}>미분류</option>}
                  {options.labels.map((label) => (
                    <option key={label} value={label}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  value={effective.note}
                  onChange={(event) => update({ note: event.target.value })}
                  aria-label="비고 필터"
                  className={`${controlClass(effective.note !== "")} min-w-0`}
                >
                  <option value="">비고 전체</option>
                  {options.hasNoNote && <option value={NO_NOTE}>{NO_NOTE_LABEL}</option>}
                  {options.notes.map((note) => (
                    <option key={note} value={note}>
                      {note}
                    </option>
                  ))}
                </select>
                <select
                  value={effective.usedMonth}
                  onChange={(event) => update({ usedMonth: event.target.value })}
                  aria-label="이용월 필터"
                  className={`${controlClass(effective.usedMonth !== "")} min-w-0`}
                >
                  <option value="">이용월 전체</option>
                  {options.usedMonths.map((value) => (
                    <option key={value} value={value}>
                      {formatMonthLabel(value)} 이용
                    </option>
                  ))}
                </select>

                {/* 폰에는 열 제목이 없어서 정렬을 여기서 고른다. */}
                <div className="col-span-2 flex gap-2 md:hidden">
                  <select
                    value={sort.key}
                    onChange={(event) => setSort({ key: event.target.value as SortKey, direction: sort.direction })}
                    aria-label="정렬 기준"
                    className={`${controlClass(false)} min-w-0 flex-1`}
                  >
                    {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                      <option key={key} value={key}>
                        {SORT_LABELS[key]}순
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSort({ key: sort.key, direction: sort.direction === "asc" ? "desc" : "asc" })}
                    aria-label={`정렬 방향: ${sort.direction === "asc" ? "오름차순" : "내림차순"}. 누르면 바뀌어요`}
                    className={`${controlClass(false)} whitespace-nowrap`}
                  >
                    {sort.direction === "asc" ? "▲ 오름차순" : "▼ 내림차순"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
              <label className="flex shrink-0 items-center gap-2 text-muted md:hidden">
                <input
                  type="checkbox"
                  checked={allSelected}
                  disabled={shown.length === 0}
                  onChange={(event) => toggleAll(event.target.checked)}
                  aria-label="보이는 내역 전체 선택(폰)"
                  className="size-4"
                />
                전체
              </label>
              <p role="status" className="min-w-0 truncate text-muted">
                {activeCount > 0
                  ? `조건에 맞는 내역 ${shown.length}건 · 합계 ${formatWon(shownTotal)}`
                  : `이 달 내역 ${transactions.length}건`}
              </p>
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilters(EMPTY_FILTERS)}
                  className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 font-medium text-accent transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
                >
                  필터 초기화
                </button>
              )}
            </div>
          </div>

          {/* 고른 줄이 있으면 나타나는 일괄 변경 줄. 스크롤해도 위에 붙어 있어서 아래쪽 줄을 골라도 바로 쓸 수 있다. */}
          {(selectedIds.length > 0 || bulkMessage) && (
            <div
              role="region"
              aria-label="선택한 내역 한꺼번에 바꾸기"
              className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent bg-background p-2.5 text-sm shadow-sm"
            >
              {selectedIds.length > 0 ? (
                <>
                  <span className="font-semibold">{selectedIds.length}건 선택</span>
                  <select
                    value={bulkNote ?? "-"}
                    onChange={(event) => setBulkNote(event.target.value)}
                    disabled={bulkPending}
                    aria-label="한꺼번에 바꿀 비고"
                    className={`${inputClass} ${bulkNote === null ? "text-muted" : ""}`}
                  >
                    <option value="-" disabled>
                      비고 고르기
                    </option>
                    <option value="">{NO_NOTE_LABEL}</option>
                    {noteOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={applyBulkNote}
                    disabled={bulkPending || bulkNote === null}
                    className="shrink-0 whitespace-nowrap rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {bulkPending ? "바꾸는 중…" : "비고 바꾸기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(new Set());
                      setBulkMessage(null);
                    }}
                    disabled={bulkPending}
                    className={smallButton}
                  >
                    선택 해제
                  </button>
                </>
              ) : null}
              {bulkMessage && (
                <span
                  role={bulkMessage.kind === "error" ? "alert" : "status"}
                  className={`font-medium ${bulkMessage.kind === "error" ? "text-expense" : "text-income"}`}
                >
                  {bulkMessage.text}
                </span>
              )}
            </div>
          )}

          {shown.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
              조건에 맞는 내역이 없어요.
            </p>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border">
              {/* 넓은 화면의 열 제목(폰에서는 줄이 두 줄로 쌓여서 숨기고, 정렬은 위의 필터 영역에서 고른다) */}
              <div
                className={`hidden border-b border-border bg-surface px-4 py-1.5 md:items-center ${ROW_GRID}`}
              >
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(event) => toggleAll(event.target.checked)}
                  aria-label="보이는 내역 전체 선택"
                  className="size-4 justify-self-center"
                />
                <SortHeader sortKey="date" sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                <SortHeader sortKey="issuer" sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                <SortHeader sortKey="merchant" sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                <SortHeader
                  sortKey="amount"
                  sort={sort}
                  onSort={(key) => setSort(nextSort(sort, key))}
                  className="justify-end"
                />
                <SortHeader sortKey="label" sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                <SortHeader sortKey="note" sort={sort} onSort={(key) => setSort(nextSort(sort, key))} />
                <span />
              </div>
              <ul className="divide-y divide-border">
                {shown.map((item) => (
                  // 분류·비고가 서버에서 바뀌면(일괄 변경 등) 줄을 새로 만들어 입력 칸이 새 값을 보이게 한다.
                  <li key={`${item.id}|${item.label}|${item.note}`} className={selected.has(item.id) ? "bg-accent/5" : ""}>
                    <CardRow
                      item={item}
                      fixedName={fixedNames[item.id]}
                      noteOptions={noteOptions}
                      selected={selected.has(item.id)}
                      onSelect={(checked) => toggleOne(item.id, checked)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
