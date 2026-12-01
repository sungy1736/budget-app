import { addDays, periodDates, type Period } from "@/lib/period";

// 고정지출의 계산. 브라우저와 서버가 함께 쓰는 순수 코드다.

export type FixedMethod = "account" | "card";

export type FixedExpense = {
  id: number;
  name: string;
  amount: number;
  payMethod: FixedMethod;
  categoryId: number | null;
  categoryName: string;
  categoryIcon: string;
  /** 계좌 항목: 내역에 적을 계좌 이름 */
  account: string;
  /** 계좌 항목: 나가는 날(1~31). null이면 기간의 시작일 */
  payDay: number | null;
  /** 카드 항목: 카드사(kb, hyundai 등). 빈 문자열이면 모든 카드사 */
  issuer: string;
  /** 카드 항목: 가맹점 이름에 들어 있는 글자 */
  keyword: string;
};

/**
 * 기간 안에서 payDay(일)에 해당하는 날짜. 짧은 달에는 그 달의 마지막 날로 맞춘다(예: 31일 → 30일).
 * payDay가 없으면 기간의 시작일이다.
 */
export function payDateInPeriod(period: Period, payDay: number | null): string {
  if (payDay === null) return period.start;
  for (const date of periodDates(period)) {
    const day = Number(date.slice(8, 10));
    // 그 달의 마지막 날이 payDay보다 작으면 마지막 날에 맞춘다.
    const nextMonthFirst = addDays(date, 1).slice(8, 10) === "01";
    if (day === payDay || (nextMonthFirst && day < payDay)) return date;
  }
  return period.start;
}

type CardRowLike = { issuer: string; merchant: string };

/** 카드내역 한 줄이 어느 고정지출(카드 항목)에 해당하는지. 먼저 등록한 항목이 우선한다. */
export function matchFixedCard<T extends FixedExpense>(items: T[], row: CardRowLike): T | null {
  const merchant = row.merchant.toLowerCase();
  for (const item of items) {
    if (item.payMethod !== "card" || item.keyword === "") continue;
    if (item.issuer !== "" && item.issuer !== row.issuer) continue;
    if (merchant.includes(item.keyword.toLowerCase())) return item;
  }
  return null;
}

export type FixedItemStatus = {
  item: FixedExpense;
  /** 이 기간에 실제로 잡힌 금액(계좌: 내역에 입력한 금액, 카드: 카드내역에서 알아본 줄의 합계). 없으면 null */
  actual: number | null;
  /** 계좌: 내역에 입력했는지, 카드: 이번 청구분에서 알아봤는지 */
  done: boolean;
  /** 카드: 알아본 줄 수(계좌는 1 또는 0) */
  count: number;
};

export type FixedSummary = {
  items: FixedItemStatus[];
  /** 예상 합계(모든 항목의 금액 합) */
  expectedTotal: number;
  /** 실제로 잡힌 합계 */
  actualTotal: number;
  account: { total: number; done: number };
  card: { total: number; done: number };
  /** 아직 내역에 입력하지 않은 계좌 항목들(버튼으로 한꺼번에 입력할 대상) */
  pendingAccount: FixedExpense[];
};

/** 항목별 현황으로 요약을 만든다. */
export function summarizeFixed(statuses: FixedItemStatus[]): FixedSummary {
  const account = statuses.filter((status) => status.item.payMethod === "account");
  const card = statuses.filter((status) => status.item.payMethod === "card");
  return {
    items: statuses,
    expectedTotal: statuses.reduce((sum, status) => sum + status.item.amount, 0),
    actualTotal: statuses.reduce((sum, status) => sum + (status.actual ?? 0), 0),
    account: { total: account.length, done: account.filter((status) => status.done).length },
    card: { total: card.length, done: card.filter((status) => status.done).length },
    pendingAccount: account.filter((status) => !status.done).map((status) => status.item),
  };
}
