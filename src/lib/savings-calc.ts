import { daysBetween } from "@/lib/period";

// 적금 계산(순수 함수). 브라우저와 서버가 함께 쓰고, DB를 건드리지 않아 그대로 시험할 수 있다.

export type SavingsTaxType = "normal" | "preferential" | "free";

export const TAX_LABELS: Record<SavingsTaxType, string> = {
  normal: "일반과세 15.4%",
  preferential: "세금우대 9.5%",
  free: "비과세",
};

/** 이자에 매기는 세율(소득세 + 지방소득세) */
const TAX_RATES: Record<SavingsTaxType, number> = {
  normal: 0.154,
  preferential: 0.095,
  free: 0,
};

export type Savings = {
  id: number;
  name: string;
  bank: string;
  monthlyAmount: number;
  /** 연 이율(0.01% 단위, 4.5% = 450) */
  rateBp: number;
  taxType: SavingsTaxType;
  /** 가입일 "YYYY-MM-DD" */
  startDate: string;
  months: number;
  /** 앱에서 기록하기 전에 이미 낸 회차 */
  priorCount: number;
  /** 끝난 날(만기 수령·해지). 진행 중이면 null */
  closedOn: string | null;
};

export type SavingsPayment = {
  transactionId: number;
  /** "YYYY-MM-DD" */
  paidOn: string;
  amount: number;
};

export type SavingsStatus = "active" | "matured" | "closed";

export type SavingsSummary = {
  savings: Savings;
  /** 앱에 기록된 납입(날짜 순) */
  payments: SavingsPayment[];
  maturityDate: string;
  status: SavingsStatus;
  /** 오늘부터 만기일까지 남은 날(지났으면 음수) */
  daysToMaturity: number;
  /** 낸 회차 = 이미 낸 회차 + 기록된 납입 수 */
  paidCount: number;
  /** 낸 금액 = 이미 낸 회차 × 월 납입액 + 기록된 납입 금액 합계 */
  paidAmount: number;
  remainingCount: number;
  /** 낸 회차 비율(0~100) */
  percent: number;
  /** 만기까지 모두 냈을 때의 원금 */
  principal: number;
  /** 세전 이자(단리, 매달 같은 날 납입 기준) */
  interest: number;
  tax: number;
  /** 만기 예상 수령액(원금 + 세후 이자) */
  maturityAmount: number;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 날짜에 개월 수를 더한다. 그 달에 같은 날이 없으면 말일로 맞춘다(1/31 + 1개월 = 2/28). */
export function addMonthsToDate(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const total = year * 12 + (month - 1) + months;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  return `${nextYear}-${pad(nextMonth)}-${pad(Math.min(day, lastDay))}`;
}

/**
 * 정기적금 만기 이자(세전, 단리). 1회차는 months개월, 마지막 회차는 1개월 동안 이자가 붙는다.
 * 이자 = 월 납입액 × 연 이율 × (n(n+1)/2) / 12. 원 단위 미만은 버린다.
 */
export function savingsInterest(monthlyAmount: number, rateBp: number, months: number): number {
  return Math.floor((monthlyAmount * rateBp * months * (months + 1)) / 2 / 12 / 10000);
}

/** 이자에 붙는 세금. 은행처럼 10원 미만은 버린다. */
export function savingsTax(interest: number, taxType: SavingsTaxType): number {
  return Math.floor((interest * TAX_RATES[taxType]) / 10) * 10;
}

/** "4.5%" 같은 표시용 이율 */
export function formatRate(rateBp: number): string {
  return `${(rateBp / 100).toFixed(2).replace(/\.?0+$/, "")}%`;
}

export function summarizeSavings(savings: Savings, payments: SavingsPayment[], today: string): SavingsSummary {
  const maturityDate = addMonthsToDate(savings.startDate, savings.months);
  const status: SavingsStatus = savings.closedOn ? "closed" : today >= maturityDate ? "matured" : "active";
  const paidCount = savings.priorCount + payments.length;
  const paidAmount =
    savings.priorCount * savings.monthlyAmount + payments.reduce((sum, payment) => sum + payment.amount, 0);
  const principal = savings.monthlyAmount * savings.months;
  const interest = savingsInterest(savings.monthlyAmount, savings.rateBp, savings.months);
  const tax = savingsTax(interest, savings.taxType);
  return {
    savings,
    payments,
    maturityDate,
    status,
    daysToMaturity: daysBetween(today, maturityDate),
    paidCount,
    paidAmount,
    remainingCount: Math.max(0, savings.months - paidCount),
    percent: Math.min(100, Math.floor((paidCount / savings.months) * 100)),
    principal,
    interest,
    tax,
    maturityAmount: principal + interest - tax,
  };
}

export type SavingsTotals = {
  activeCount: number;
  /** 진행 중인 적금의 월 납입액 합계 */
  monthlyTotal: number;
  /** 진행 중·만기인 적금에 지금까지 낸 금액 합계(끝난 적금 제외) */
  paidTotal: number;
  /** 진행 중·만기인 적금의 만기 예상 수령액 합계 */
  maturityTotal: number;
};

export function totalSavings(list: SavingsSummary[]): SavingsTotals {
  const open = list.filter((item) => item.status !== "closed");
  return {
    activeCount: list.filter((item) => item.status === "active").length,
    monthlyTotal: list
      .filter((item) => item.status === "active")
      .reduce((sum, item) => sum + item.savings.monthlyAmount, 0),
    paidTotal: open.reduce((sum, item) => sum + item.paidAmount, 0),
    maturityTotal: open.reduce((sum, item) => sum + item.maturityAmount, 0),
  };
}
