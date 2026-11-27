import { formatMonthLabel } from "@/lib/date";
import { formatNumber } from "@/lib/format";
import type { TransactionRow } from "@/lib/transactions";

// ---- 보기(탭) ----

export const HISTORY_VIEWS = ["input", "month", "category", "all", "fixed"] as const;
export type HistoryView = (typeof HISTORY_VIEWS)[number];

export const VIEW_LABELS: Record<HistoryView, string> = {
  input: "입력",
  month: "월별 지출",
  category: "카테고리별",
  all: "전체 기간 지출",
  fixed: "고정지출",
};

/** 알 수 없는 값이면 기본 보기(입력)로 돌린다. */
export function parseView(value: unknown): HistoryView {
  return HISTORY_VIEWS.find((view) => view === value) ?? "input";
}

/** 한 달을 기준으로 보여 주는 보기. 이 보기에서만 월 이동·월 요약이 의미가 있다. */
export function isMonthScoped(view: HistoryView): boolean {
  return view === "input" || view === "category";
}

// ---- 묶음 ----

export type GroupBy = "route" | "month" | "category" | "none";

export type RowGroup = {
  key: string;
  label: string;
  /** 카테고리 묶음일 때의 이모지 */
  icon: string;
  /** 제목 옆에 흐리게 보여 주는 보조 정보(건수, 합계 등) */
  meta: string;
  rows: TransactionRow[];
};

const NO_ROUTE_LABEL = "자금행방 없음";

function totals(rows: TransactionRow[]) {
  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.type === "income") income += row.amount;
    else expense += row.amount;
  }
  return { income, expense };
}

/**
 * 거래를 기준에 따라 묶는다. rows는 이미 날짜 내림차순이어야 하며,
 * 묶음 안의 순서는 그대로 유지된다.
 */
export function groupRows(rows: TransactionRow[], by: GroupBy): RowGroup[] {
  if (by === "none") {
    return [{ key: "all", label: "", icon: "", meta: "", rows }];
  }

  const keyOf = (row: TransactionRow) =>
    by === "route"
      ? row.fundRoute
      : by === "month"
        ? row.occurredOn.slice(0, 7)
        : `${row.type}:${row.categoryName}`;

  const map = new Map<string, TransactionRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const bucket = map.get(key);
    if (bucket) bucket.push(row);
    else map.set(key, [row]);
  }

  let entries = [...map.entries()];
  if (by === "route") {
    // 이름순. 자금행방이 비어 있는 거래는 맨 뒤로 보낸다.
    entries = entries.sort(([a], [b]) => {
      if (a === "" && b !== "") return 1;
      if (b === "" && a !== "") return -1;
      return a.localeCompare(b, "ko");
    });
  } else if (by === "category") {
    entries = entries.sort(([a], [b]) => a.localeCompare(b, "ko"));
  }
  // month는 rows가 최신순이라 등장 순서가 곧 최신 달 순서다.

  return entries.map(([key, groupRows]) => {
    if (by === "month") {
      const { income, expense } = totals(groupRows);
      const parts = [formatNumber(expense)];
      if (income > 0) parts.push(`+${formatNumber(income)}`);
      return {
        key,
        label: formatMonthLabel(key),
        icon: "",
        meta: parts.join(" · "),
        rows: groupRows,
      };
    }
    if (by === "category") {
      const first = groupRows[0];
      return {
        key,
        label: first.categoryName + (first.type === "income" ? " (수입)" : ""),
        icon: first.categoryIcon,
        meta: `${groupRows.length}건`,
        rows: groupRows,
      };
    }
    return {
      key,
      label: key === "" ? NO_ROUTE_LABEL : key,
      icon: "",
      meta: `${groupRows.length}건`,
      rows: groupRows,
    };
  });
}
