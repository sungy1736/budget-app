import { issuerName } from "@/lib/card-issuers";
import { NOTE_SPLITS } from "@/lib/card-import";

// 카드내역 목록의 필터·정렬. 한 달(청구월)의 내역은 많아야 수백 건이라 브라우저에서 바로 거른다(순수 코드).

/** 목록에 필요한 거래의 최소 모양(CardTransaction과 호환) */
export type ViewRow = {
  id: number;
  issuer: string;
  /** "YYYY-MM-DD" */
  usedOn: string;
  merchant: string;
  amount: number;
  kind: string;
  /** 분류. 비어 있으면 미분류 */
  label: string;
  /** 비고(카드를 쓴 사람). 비어 있으면 선택없음 */
  note: string;
};

export type SortKey = "date" | "issuer" | "merchant" | "amount" | "label" | "note";
export type SortDirection = "asc" | "desc";
export type Sort = { key: SortKey; direction: SortDirection };

/** 분류 필터에서 '미분류'를 뜻하는 값(실제 분류와 겹치지 않는 값. 선택 상자의 값으로 쓰이므로 NUL 같은 제어 문자는 쓰지 않는다) */
export const NO_LABEL = "__none__";
/** 비고 필터에서 '비고 없음'을 뜻하는 값 */
export const NO_NOTE = NO_LABEL;

export type Filters = {
  /** 카드사 구분. 빈 문자열이면 전체 */
  issuer: string;
  /** 분류. 빈 문자열이면 전체, NO_LABEL이면 분류가 없는 내역 */
  label: string;
  /** 비고(직접 적은 값, 예: 카드를 쓴 사람). 빈 문자열이면 전체, NO_NOTE이면 비고가 없는 내역 */
  note: string;
  /** 이용월 "YYYY-MM". 빈 문자열이면 전체 */
  usedMonth: string;
  /** 사용처·분류·비고·구분에서 찾을 글자 */
  query: string;
};

export const EMPTY_FILTERS: Filters = { issuer: "", label: "", note: "", usedMonth: "", query: "" };
export const DEFAULT_SORT: Sort = { key: "date", direction: "desc" };

export function activeFilterCount(filters: Filters): number {
  return (
    (filters.issuer ? 1 : 0) +
    (filters.label ? 1 : 0) +
    (filters.note ? 1 : 0) +
    (filters.usedMonth ? 1 : 0) +
    (filters.query.trim() ? 1 : 0)
  );
}

export function applyFilters<T extends ViewRow>(rows: T[], filters: Filters): T[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.issuer && row.issuer !== filters.issuer) return false;
    if (filters.label === NO_LABEL) {
      if (row.label !== "") return false;
    } else if (filters.label && row.label !== filters.label) {
      return false;
    }
    if (filters.note === NO_NOTE) {
      if (row.note !== "") return false;
    } else if (filters.note && row.note !== filters.note) {
      return false;
    }
    if (filters.usedMonth && !row.usedOn.startsWith(filters.usedMonth)) return false;
    if (query) {
      const haystack = `${row.merchant} ${row.label} ${row.note} ${row.kind}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

const collator = new Intl.Collator("ko");

/** 같은 값끼리는 항상 최신 이용일, 큰 id 순으로 둬서 정렬이 흔들리지 않게 한다. */
function tieBreak(a: ViewRow, b: ViewRow): number {
  if (a.usedOn !== b.usedOn) return a.usedOn < b.usedOn ? 1 : -1;
  return b.id - a.id;
}

export function sortRows<T extends ViewRow>(rows: T[], sort: Sort): T[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    let result = 0;
    switch (sort.key) {
      case "date":
        result = a.usedOn < b.usedOn ? -1 : a.usedOn > b.usedOn ? 1 : 0;
        break;
      case "issuer":
        result = collator.compare(issuerName(a.issuer), issuerName(b.issuer));
        break;
      case "merchant":
        result = collator.compare(a.merchant, b.merchant);
        break;
      case "amount":
        result = a.amount - b.amount;
        break;
      case "label":
      case "note": {
        // 값이 없는 줄은 오름차순·내림차순 모두 맨 아래로 보낸다.
        const x = a[sort.key];
        const y = b[sort.key];
        if (x === "" || y === "") {
          if (x === y) return tieBreak(a, b);
          return x === "" ? 1 : -1;
        }
        result = collator.compare(x, y);
        break;
      }
    }
    return result !== 0 ? result * sign : tieBreak(a, b);
  });
}

/** 열 제목을 눌렀을 때의 다음 정렬. 같은 열이면 방향을 뒤집고, 다른 열이면 그 열의 기본 방향으로 시작한다. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  // 일자·금액은 큰 것(최신)부터, 나머지는 가나다순부터
  return { key, direction: key === "date" || key === "amount" ? "desc" : "asc" };
}

export type FilterOptions = {
  issuers: string[];
  labels: string[];
  hasNoLabel: boolean;
  notes: string[];
  hasNoNote: boolean;
  usedMonths: string[];
};

/** 필터 선택지: 지금 목록에 실제로 있는 값만 보여 준다. */
export function filterOptions(rows: ViewRow[]): FilterOptions {
  const issuers = new Set<string>();
  const labels = new Set<string>();
  const notes = new Set<string>();
  const months = new Set<string>();
  let hasNoLabel = false;
  let hasNoNote = false;
  for (const row of rows) {
    issuers.add(row.issuer);
    months.add(row.usedOn.slice(0, 7));
    if (row.label) labels.add(row.label);
    else hasNoLabel = true;
    if (row.note) notes.add(row.note);
    else hasNoNote = true;
  }
  return {
    issuers: [...issuers].sort((a, b) => collator.compare(issuerName(a), issuerName(b))),
    labels: [...labels].sort(collator.compare),
    hasNoLabel,
    notes: [...notes].sort(collator.compare),
    hasNoNote,
    usedMonths: [...months].sort().reverse(),
  };
}

function validChoice(value: string, values: string[], hasNone: boolean): string {
  if (value === NO_LABEL) return hasNone ? value : "";
  return values.includes(value) ? value : "";
}

/**
 * 선택한 필터 값이 지금 목록에 더는 없으면(비고를 고쳐서 그 값이 사라진 경우 등) 그 조건을 푼다.
 * 걸려 있는 줄도 모르게 목록이 비어 보이는 일을 막는다.
 */
export function effectiveFilters(filters: Filters, options: FilterOptions): Filters {
  return {
    ...filters,
    issuer: validChoice(filters.issuer, options.issuers, false),
    label: validChoice(filters.label, options.labels, options.hasNoLabel),
    note: validChoice(filters.note, options.notes, options.hasNoNote),
    usedMonth: validChoice(filters.usedMonth, options.usedMonths, false),
  };
}

export type PersonTotal = {
  /** 사람(비고). 비어 있으면 비고를 고르지 않은 내역 */
  person: string;
  total: number;
  /** 이 사람이 포함된 내역 수(나눠 쓴 내역도 한 건으로 센다) */
  count: number;
  /** 그중 여러 사람이 나눠 쓴(반반) 내역 수 */
  sharedCount: number;
};

/** 금액을 n명에게 나눈다. 나누어떨어지지 않는 1원 단위는 앞사람부터 하나씩 가져가서 합이 항상 원래 금액이다. */
export function splitAmount(amount: number, n: number): number[] {
  const base = Math.floor(amount / n);
  const remainder = amount - base * n;
  return Array.from({ length: n }, (_, index) => base + (index < remainder ? 1 : 0));
}

/**
 * 사람별 합계. 비고가 한 사람이면 그 사람에게, 나눠 쓴 비고(NOTE_SPLITS, 예: "나 + 동생")면 반반 나눠 각자에게 더한다.
 * 금액이 큰 순서이고, 비고를 고르지 않은 내역은 맨 아래에 모은다. 모든 사람의 합계를 더하면 전체 금액과 같다.
 */
export function totalsByPerson(rows: Pick<ViewRow, "note" | "amount">[]): PersonTotal[] {
  const map = new Map<string, PersonTotal>();
  const add = (person: string, amount: number, shared: boolean) => {
    const entry = map.get(person) ?? { person, total: 0, count: 0, sharedCount: 0 };
    entry.total += amount;
    entry.count += 1;
    if (shared) entry.sharedCount += 1;
    map.set(person, entry);
  };
  for (const row of rows) {
    const people = NOTE_SPLITS[row.note];
    if (people) {
      const shares = splitAmount(row.amount, people.length);
      people.forEach((person, index) => add(person, shares[index], true));
    } else {
      add(row.note, row.amount, false);
    }
  }
  return [...map.values()].sort((a, b) => {
    if ((a.person === "") !== (b.person === "")) return a.person === "" ? 1 : -1;
    return b.total - a.total || collator.compare(a.person, b.person);
  });
}
