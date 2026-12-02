import type { ReserveKind } from "@/lib/reserve-input";

// 비상금 계산(순수 함수). DB를 건드리지 않아 그대로 시험할 수 있다.

export type ReserveSettings = {
  startAmount: number;
  /** "YYYY-MM-DD" */
  startDate: string;
  goal: number | null;
};

export type ReserveEntry = {
  id: number;
  kind: ReserveKind;
  amount: number;
  /** "YYYY-MM-DD" */
  occurredOn: string;
  memo: string;
  /** 이 기록까지 반영한 잔액(날짜·입력 순서대로 쌓은 값) */
  balanceAfter: number;
};

export type ReserveSummary = {
  startAmount: number;
  totalIn: number;
  totalOut: number;
  balance: number;
  goal: number | null;
  /** 목표 대비 달성률(0 이상, 100을 넘을 수 있음). 목표가 없으면 null */
  percent: number | null;
  /** 목표까지 남은 금액. 목표를 넘었으면 0, 목표가 없으면 null */
  remaining: number | null;
};

/** 시작 금액과 입금·출금 합계로 현재 잔액과 목표 진행 상황을 만든다. */
export function summarizeReserve(settings: ReserveSettings, totalIn: number, totalOut: number): ReserveSummary {
  const balance = settings.startAmount + totalIn - totalOut;
  const goal = settings.goal;
  return {
    startAmount: settings.startAmount,
    totalIn,
    totalOut,
    balance,
    goal,
    percent: goal === null ? null : Math.max(0, Math.floor((balance / goal) * 100)),
    remaining: goal === null ? null : Math.max(0, goal - balance),
  };
}
