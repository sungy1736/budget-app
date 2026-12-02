import { isValidDate } from "@/lib/date";
import { MAX_AMOUNT } from "@/lib/transaction-input";

export const MAX_RESERVE_MEMO_LENGTH = 60;
/** 기록할 수 있는 입금·출금 개수(화면·요청 크기를 지키기 위한 상한) */
export const MAX_RESERVE_ENTRIES = 5000;

export type ReserveKind = "in" | "out";

export type ReserveEntryInput = {
  kind: ReserveKind;
  amount: number;
  occurredOn: string;
  memo: string;
};

export type ReserveSettingsInput = {
  startAmount: number;
  startDate: string;
  /** 목표 금액. 비우면 null */
  goal: number | null;
};

export type ReserveParse<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

/** 쉼표·공백을 지운 숫자 문자열을 정수로. 올바르지 않으면 null */
function toAmount(value: unknown): number | null {
  const digits = text(value).replace(/[,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** 입금·출금 입력을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다. */
export function parseReserveEntry(input: unknown): ReserveParse<ReserveEntryInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const kind = value.kind;
  if (kind !== "in" && kind !== "out") return { ok: false, error: "입금인지 출금인지 골라 주세요." };
  const amount = toAmount(value.amount);
  if (amount === null) return { ok: false, error: "금액을 숫자로 입력해 주세요." };
  if (amount < 1) return { ok: false, error: "금액은 1원 이상이어야 해요." };
  if (amount > MAX_AMOUNT) return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  const occurredOn = text(value.occurredOn);
  if (!isValidDate(occurredOn)) return { ok: false, error: "날짜를 올바르게 입력해 주세요." };
  const memo = text(value.memo);
  if (memo.length > MAX_RESERVE_MEMO_LENGTH) {
    return { ok: false, error: `내용은 ${MAX_RESERVE_MEMO_LENGTH}자 이하로 입력해 주세요.` };
  }
  return { ok: true, value: { kind, amount, occurredOn, memo } };
}

/** 비상금 설정(시작 금액·시작일·목표) 입력을 검증한다. 시작 금액은 0원도 되고, 목표는 비워 둘 수 있다. */
export function parseReserveSettings(input: unknown): ReserveParse<ReserveSettingsInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const startAmount = text(value.startAmount) === "" ? 0 : toAmount(value.startAmount);
  if (startAmount === null) return { ok: false, error: "시작 금액을 숫자로 입력해 주세요(없으면 비워 두세요)." };
  if (startAmount > MAX_AMOUNT) return { ok: false, error: "시작 금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  const startDate = text(value.startDate);
  if (!isValidDate(startDate)) return { ok: false, error: "시작일을 올바르게 입력해 주세요." };
  let goal: number | null = null;
  if (text(value.goal) !== "") {
    goal = toAmount(value.goal);
    if (goal === null) return { ok: false, error: "목표 금액을 숫자로 입력해 주세요(없으면 비워 두세요)." };
    if (goal < 1) return { ok: false, error: "목표 금액은 1원 이상이어야 해요(없으면 비워 두세요)." };
    if (goal > MAX_AMOUNT) return { ok: false, error: "목표 금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  }
  return { ok: true, value: { startAmount, startDate, goal } };
}
