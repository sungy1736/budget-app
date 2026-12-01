import { daysBetween } from "@/lib/period";

// 생활비 화면의 계산. 날짜는 "YYYY-MM-DD"·"YYYY-MM" 문자열로만 다룬다(시간대 문제를 피하기 위해).

/** 그 달의 날짜 수 */
export function daysInMonth(month: string): number {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

export type MonthPhase = "past" | "current" | "future";

/** 보고 있는 달이 지난 달인지, 이번 달인지, 앞으로 올 달인지 */
export function monthPhase(month: string, today: string): MonthPhase {
  const thisMonth = today.slice(0, 7);
  if (month < thisMonth) return "past";
  if (month > thisMonth) return "future";
  return "current";
}

export type BudgetStatus = {
  /** 한 달 생활비: 그 달 내역에 입력한 생활비의 합계 */
  budget: number;
  /** 생활비 탭에 입력한, 그 달에 실제로 쓴 금액의 합계 */
  spent: number;
  /** 한 달 생활비 - 사용. 초과하면 음수 */
  remaining: number;
  /** 사용 비율(%). 예산이 없으면 0 */
  percent: number;
  over: boolean;
  phase: MonthPhase;
  /** 이번 달일 때 오늘을 포함한 남은 날짜 수. 그 외에는 0 */
  daysLeft: number;
  /** 이번 달에 남은 금액을 남은 날짜로 나눈 하루 사용 가능 금액(원 단위 내림) */
  perDay: number;
  /** 하루 평균 사용액. 지난 달은 그 달 전체, 이번 달은 오늘까지 기준 */
  dailyAverage: number;
};

/** 기간(시작일 포함, 끝 미포함)을 기준으로 남은 금액·하루 사용 가능 금액 등을 계산한다. 달력 월도 같은 모양이다. */
export function budgetStatus(input: {
  budget: number;
  spent: number;
  period: { start: string; end: string; days: number };
  today: string;
}): BudgetStatus {
  const { budget, spent, period, today } = input;
  const phase: MonthPhase = today < period.start ? "future" : today >= period.end ? "past" : "current";
  const totalDays = period.days;
  // 오늘이 이 기간의 며칠째인지(첫날이 1)
  const todayDay = phase === "current" ? daysBetween(period.start, today) + 1 : 0;

  const daysLeft = phase === "current" ? totalDays - todayDay + 1 : 0;
  const elapsedDays = phase === "past" ? totalDays : phase === "current" ? todayDay : 0;
  const remaining = budget - spent;

  return {
    budget,
    spent,
    remaining,
    percent: budget > 0 ? Math.round((spent / budget) * 100) : 0,
    over: budget > 0 && spent > budget,
    phase,
    daysLeft,
    perDay: budget > 0 && remaining > 0 && daysLeft > 0 ? Math.floor(remaining / daysLeft) : 0,
    dailyAverage: elapsedDays > 0 ? Math.round(spent / elapsedDays) : 0,
  };
}

export type LivingExpense = {
  id: number;
  /** "YYYY-MM-DD" */
  spentOn: string;
  amount: number;
  /** 사용처(내용) */
  memo: string;
  /** 카테고리. 카테고리를 붙이기 전에 입력한 내역은 null */
  categoryId: number | null;
  /** 카테고리 이름·아이콘. 카테고리가 없으면 빈 문자열 */
  categoryName: string;
  categoryIcon: string;
};

export type DailyTotal = {
  date: string;
  total: number;
  /** 그날 입력한 사용 내역 수 */
  count: number;
};

/** 사용 내역을 날짜별 합계로 묶는다(입력 순서를 유지하므로, 최신 날짜순으로 받으면 최신 날짜가 위). */
export function totalsByDate(expenses: LivingExpense[]): DailyTotal[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const item of expenses) {
    const entry = map.get(item.spentOn) ?? { total: 0, count: 0 };
    entry.total += item.amount;
    entry.count += 1;
    map.set(item.spentOn, entry);
  }
  return [...map.entries()].map(([date, { total, count }]) => ({ date, total, count }));
}
