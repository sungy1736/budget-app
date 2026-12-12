import {
  MAX_ACCOUNT_LENGTH,
  MAX_FUND_ROUTE_LENGTH,
  parseId,
  type TransactionKind,
  type TransactionType,
} from "@/lib/transaction-input";
import type { TransactionRow } from "@/lib/transactions";

/** "none"은 구분을 정하지 않은 거래 */
export type KindFilter = TransactionKind | "none";

/** 내역 화면에서 한 달 안의 거래를 좁히는 조건. 값이 없으면 그 조건은 쓰지 않는다. */
export type HistoryFilters = {
  type: TransactionType | null;
  kind: KindFilter | null;
  categoryId: number | null;
  account: string;
  route: string;
  /** 내용·카테고리·계좌·자금행방에서 찾는 검색어 */
  q: string;
};

export const EMPTY_FILTERS: HistoryFilters = {
  type: null,
  kind: null,
  categoryId: null,
  account: "",
  route: "",
  q: "",
};

export const MAX_SEARCH_LENGTH = 50;

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** 주소의 검색 조건을 읽는다. 알 수 없는 값은 쓰지 않은 것으로 본다. */
export function parseFilters(params: RawParams): HistoryFilters {
  const type = first(params.type);
  const kind = first(params.kind);
  return {
    type: type === "income" || type === "expense" ? type : null,
    kind: kind === "fixed" || kind === "variable" || kind === "none" ? kind : null,
    categoryId: parseId(first(params.category)),
    account: first(params.account).trim().slice(0, MAX_ACCOUNT_LENGTH),
    route: first(params.route).trim().slice(0, MAX_FUND_ROUTE_LENGTH),
    q: first(params.q).trim().slice(0, MAX_SEARCH_LENGTH),
  };
}

/** 켜져 있는 조건의 수 */
export function activeFilterCount(filters: HistoryFilters): number {
  return [
    filters.type !== null,
    filters.kind !== null,
    filters.categoryId !== null,
    filters.account !== "",
    filters.route !== "",
    filters.q !== "",
  ].filter(Boolean).length;
}

export function applyFilters(
  rows: TransactionRow[],
  filters: HistoryFilters,
): TransactionRow[] {
  const query = filters.q.toLocaleLowerCase("ko");
  return rows.filter((row) => {
    if (filters.type && row.type !== filters.type) return false;
    if (filters.kind) {
      if (filters.kind === "none" ? row.kind !== null : row.kind !== filters.kind) {
        return false;
      }
    }
    if (filters.categoryId !== null && row.categoryId !== filters.categoryId) return false;
    if (filters.account && row.account !== filters.account) return false;
    if (filters.route && row.fundRoute !== filters.route) return false;
    if (query) {
      const haystack = [row.memo, row.categoryName, row.account, row.fundRoute]
        .join("\n")
        .toLocaleLowerCase("ko");
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/** 보고 있는 달과 조건을 담은 내역 화면 주소 */
export function historyHref(month: string, filters: HistoryFilters): string {
  const params = new URLSearchParams({ month });
  if (filters.type) params.set("type", filters.type);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.categoryId !== null) params.set("category", String(filters.categoryId));
  if (filters.account) params.set("account", filters.account);
  if (filters.route) params.set("route", filters.route);
  if (filters.q) params.set("q", filters.q);
  return `/history?${params.toString()}`;
}
