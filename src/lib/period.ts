import { formatMonthLabel, shiftMonth } from "@/lib/date";

// 가계부 기간. 매달 1일이 아니라 급여일 같은 날부터 한 달을 센다.
// 기간의 이름(key)은 시작하는 달이다(예: "2026-11" = 11/25 ~ 12/24).
// 날짜는 "YYYY-MM-DD" 문자열로만 다룬다(시간대 때문에 하루가 밀리지 않게). 브라우저와 서버가 함께 쓰는 순수 코드다.

export type PeriodOverride = {
  /** 이 기간의 시작일. null이면 기본 시작일 */
  startDate: string | null;
  /** 이 기간의 한 달 생활비. null이면 기본값 */
  livingBudget: number | null;
};

export type PeriodSettings = {
  /** 매달 시작하는 날(1~28). 1이면 달력 월과 같다. */
  startDay: number;
  /** 기본 한 달 생활비. null이면 내역에 입력한 '생활비' 합계를 쓴다. */
  livingBudget: number | null;
  /** 달별 예외(키: 기간 이름 "YYYY-MM") */
  overrides: Record<string, PeriodOverride>;
};

export const DEFAULT_PERIOD_SETTINGS: PeriodSettings = { startDay: 1, livingBudget: null, overrides: {} };

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtc(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** 날짜에 일 수를 더한다(음수 가능). */
export function addDays(date: string, delta: number): string {
  const result = new Date(toUtc(date) + delta * DAY_MS);
  const month = String(result.getUTCMonth() + 1).padStart(2, "0");
  const day = String(result.getUTCDate()).padStart(2, "0");
  return `${result.getUTCFullYear()}-${month}-${day}`;
}

/** to - from (일). 같은 날이면 0 */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 그 기간이 시작하는 날 */
export function periodStart(settings: PeriodSettings, key: string): string {
  const override = settings.overrides[key]?.startDate;
  if (override) return override;
  return `${key}-${String(settings.startDay).padStart(2, "0")}`;
}

export type Period = {
  key: string;
  /** 시작일(포함) */
  start: string;
  /** 다음 기간의 시작일(미포함) */
  end: string;
  /** 마지막 날(포함) */
  lastDate: string;
  /** 기간의 날짜 수(1 이상) */
  days: number;
  /** 달력 월과 똑같은지(시작이 1일이고 다음 기간도 1일에 시작) */
  calendar: boolean;
};

export function getPeriod(settings: PeriodSettings, key: string): Period {
  const start = periodStart(settings, key);
  const nextKey = shiftMonth(key, 1);
  let end = periodStart(settings, nextKey);
  // 잘못된 설정으로 끝이 시작보다 앞서도 화면이 깨지지 않게 하루는 보장한다(저장할 때는 막는다).
  if (end <= start) end = addDays(start, 1);
  return {
    key,
    start,
    end,
    lastDate: addDays(end, -1),
    days: daysBetween(start, end),
    calendar: start === `${key}-01` && end === `${nextKey}-01`,
  };
}

/** 그 날짜가 속한 기간의 이름. 시작이 앞당겨지는 예외가 있어도 맞게 찾는다. */
export function periodKeyForDate(settings: PeriodSettings, date: string): string {
  const month = date.slice(0, 7);
  for (const key of [shiftMonth(month, 1), month, shiftMonth(month, -1)]) {
    if (periodStart(settings, key) <= date) return key;
  }
  return shiftMonth(month, -2);
}

/** 오늘이 속한 기간의 이름 */
export function currentPeriodKey(settings: PeriodSettings, today: string): string {
  return periodKeyForDate(settings, today);
}

/** 그 기간의 한 달 생활비 설정값(달별 예외 > 기본값). 설정이 없으면 null */
export function periodBudget(settings: PeriodSettings, key: string): number | null {
  const override = settings.overrides[key]?.livingBudget;
  return override ?? settings.livingBudget;
}

function md(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}/${day}`;
}

/** 화면에 쓰는 기간 이름: 달력 월이면 "2026년 11월", 아니면 "11/25 ~ 12/24" */
export function formatPeriodLabel(period: Period): string {
  return period.calendar ? formatMonthLabel(period.key) : `${md(period.start)} ~ ${md(period.lastDate)}`;
}

/** 목록에서 쓰는 짧은 이름: 달력 월이면 "11월", 아니면 "11/25 ~ 12/24" */
export function formatPeriodShort(period: Period): string {
  return period.calendar ? `${Number(period.key.slice(5, 7))}월` : `${md(period.start)} ~ ${md(period.lastDate)}`;
}

/** 달력 월이 아닐 때 기간 이름 아래에 붙이는 설명: "2026년 11월분" */
export function formatPeriodSub(period: Period): string | null {
  return period.calendar ? null : `${formatMonthLabel(period.key)}분`;
}

/** 기간 안의 모든 날짜(시작일부터 마지막 날까지) */
export function periodDates(period: Period): string[] {
  return Array.from({ length: period.days }, (_, index) => addDays(period.start, index));
}

/** 날짜가 이 기간 안에 있는지 */
export function inPeriod(period: Period, date: string): boolean {
  return date >= period.start && date < period.end;
}

/**
 * 달별 예외를 바꿨을 때 기간 순서가 뒤집히지 않는지 확인한다(앞 기간·이 기간·다음 기간의 길이가 모두 1일 이상).
 * 저장하기 전에 새 설정으로 검사한다.
 */
export function isPeriodOrderValid(settings: PeriodSettings, key: string): boolean {
  for (const target of [shiftMonth(key, -1), key, shiftMonth(key, 1)]) {
    const start = periodStart(settings, target);
    const next = periodStart(settings, shiftMonth(target, 1));
    if (next <= start) return false;
  }
  return true;
}
