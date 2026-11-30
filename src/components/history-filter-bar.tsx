"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  EMPTY_FILTERS,
  MAX_SEARCH_LENGTH,
  activeFilterCount,
  historyHref,
  type HistoryFilters,
  type KindFilter,
} from "@/lib/history-filter";
import type { Category } from "@/lib/transactions";
import type { TransactionType } from "@/lib/transaction-input";

const TYPE_OPTIONS: { value: TransactionType | null; label: string }[] = [
  { value: null, label: "전체" },
  { value: "expense", label: "지출" },
  { value: "income", label: "수입" },
];

const KIND_OPTIONS: { value: KindFilter; label: string }[] = [
  { value: "fixed", label: "고정" },
  { value: "variable", label: "변동" },
  { value: "none", label: "구분 없음" },
];

const SEARCH_DELAY_MS = 350;

const controlBase =
  "h-9 rounded-lg border bg-background px-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** 값이 정해져 있으면 테두리를 강조해, 어떤 조건이 걸려 있는지 한눈에 보이게 한다. */
function controlClass(active: boolean) {
  return `${controlBase} ${active ? "border-accent font-semibold" : "border-border text-muted"}`;
}

/**
 * 한 달 안의 거래를 좁히는 필터 줄. 조건을 바꾸면 주소(검색 조건)를 바꿔 목록을 다시 불러온다.
 * 큰 화면에서는 한 줄에 펼쳐 보이고, 폰에서는 종류·검색만 보이고 나머지는 '필터' 버튼으로 연다.
 */
export function HistoryFilterBar({
  month,
  filters,
  categories,
  accounts,
  routes,
  resultText,
}: {
  month: string;
  filters: HistoryFilters;
  categories: Category[];
  accounts: string[];
  routes: string[];
  /** 예: "이 달 거래 12건" 또는 "조건에 맞는 거래 3건 · 지출 45,000원" */
  resultText: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [panelOpen, setPanelOpen] = useState(false);
  const [query, setQuery] = useState(filters.q);

  // 입력 중에 보낸 값과 주소의 값을 구분하기 위해 마지막으로 보낸 검색어를 기억한다.
  const lastSentQuery = useRef(filters.q);
  const latestFilters = useRef(filters);
  useEffect(() => {
    latestFilters.current = filters;
  });

  function navigate(next: HistoryFilters) {
    startTransition(() => {
      router.replace(historyHref(month, next), { scroll: false });
    });
  }

  // 검색어는 입력이 멈추면 반영한다.
  useEffect(() => {
    if (query === lastSentQuery.current) return;
    const timer = setTimeout(() => {
      lastSentQuery.current = query;
      const trimmed = query.trim();
      if (trimmed !== latestFilters.current.q) {
        startTransition(() => {
          router.replace(historyHref(month, { ...latestFilters.current, q: trimmed }), {
            scroll: false,
          });
        });
      }
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query, month, router]);

  const activeCount = activeFilterCount(filters);
  // 폰에서 '필터' 버튼 옆 숫자는 검색·종류를 뺀, 펼침 영역 안의 조건 수다.
  const panelCount =
    (filters.kind ? 1 : 0) +
    (filters.categoryId !== null ? 1 : 0) +
    (filters.account ? 1 : 0) +
    (filters.route ? 1 : 0);

  const visibleCategories = categories.filter(
    (category) =>
      !filters.type || category.type === filters.type || category.id === filters.categoryId,
  );
  const withCurrent = (list: string[], current: string) =>
    current && !list.includes(current) ? [current, ...list] : list;

  function changeType(type: TransactionType | null) {
    const selected = categories.find((category) => category.id === filters.categoryId);
    // 종류를 바꾸면 반대 종류의 카테고리 조건은 의미가 없으므로 해제한다.
    const keepCategory = !selected || !type || selected.type === type;
    navigate({ ...filters, type, categoryId: keepCategory ? filters.categoryId : null });
  }

  function reset() {
    lastSentQuery.current = "";
    setQuery("");
    navigate(EMPTY_FILTERS);
  }

  return (
    <section
      aria-label="내역 필터"
      aria-busy={pending}
      className="mb-4 flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="수입·지출 종류"
          className="inline-flex rounded-lg bg-surface p-0.5"
        >
          {TYPE_OPTIONS.map((option) => {
            const selected = filters.type === option.value;
            return (
              <button
                key={option.label}
                type="button"
                aria-pressed={selected}
                onClick={() => changeType(option.value)}
                className={`h-8 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  selected
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls="history-filter-panel"
          onClick={() => setPanelOpen((open) => !open)}
          className={`${controlClass(panelCount > 0)} ml-auto whitespace-nowrap md:hidden`}
        >
          필터{panelCount > 0 ? ` ${panelCount}` : ""}
        </button>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={MAX_SEARCH_LENGTH}
          placeholder="내용·카테고리 검색"
          aria-label="거래 검색"
          className={`${controlBase} ${
            filters.q !== "" ? "border-accent font-semibold" : "border-border"
          } basis-full text-foreground placeholder:font-normal placeholder:text-muted md:w-56 md:basis-auto`}
        />

        <div
          id="history-filter-panel"
          className={`${panelOpen ? "grid" : "hidden"} w-full grid-cols-2 gap-2 md:flex md:w-auto md:flex-wrap md:items-center`}
        >
          <select
            value={filters.kind ?? ""}
            onChange={(event) =>
              navigate({ ...filters, kind: (event.target.value || null) as KindFilter | null })
            }
            aria-label="구분 필터"
            className={`${controlClass(filters.kind !== null)} min-w-0`}
          >
            <option value="">구분 전체</option>
            {KIND_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={filters.categoryId === null ? "" : String(filters.categoryId)}
            onChange={(event) =>
              navigate({
                ...filters,
                categoryId: event.target.value ? Number(event.target.value) : null,
              })
            }
            aria-label="카테고리 필터"
            className={`${controlClass(filters.categoryId !== null)} min-w-0`}
          >
            <option value="">카테고리 전체</option>
            {(["expense", "income"] as const).map((type) => {
              const list = visibleCategories.filter((category) => category.type === type);
              if (list.length === 0) return null;
              return (
                <optgroup key={type} label={type === "expense" ? "지출" : "수입"}>
                  {list.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon ? `${category.icon} ` : ""}
                      {category.name}
                      {category.archived ? " (숨김)" : ""}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>

          <select
            value={filters.account}
            onChange={(event) => navigate({ ...filters, account: event.target.value })}
            aria-label="계좌 필터"
            className={`${controlClass(filters.account !== "")} min-w-0`}
          >
            <option value="">계좌 전체</option>
            {withCurrent(accounts, filters.account).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>

          <select
            value={filters.route}
            onChange={(event) => navigate({ ...filters, route: event.target.value })}
            aria-label="자금행방 필터"
            className={`${controlClass(filters.route !== "")} min-w-0`}
          >
            <option value="">자금행방 전체</option>
            {withCurrent(routes, filters.route).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
        <p role="status" className="min-w-0 truncate text-muted">
          {pending ? "불러오는 중…" : resultText}
        </p>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={reset}
            className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 font-medium text-accent transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
          >
            필터 초기화
          </button>
        )}
      </div>
    </section>
  );
}
