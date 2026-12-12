import { isValidDate } from "@/lib/date";
import type { SavingsTaxType } from "@/lib/savings-calc";
import { MAX_AMOUNT } from "@/lib/transaction-input";

export const MAX_SAVINGS_NAME_LENGTH = 40;
export const MAX_SAVINGS_BANK_LENGTH = 30;
export const MAX_SAVINGS_MONTHS = 120;
/** 등록할 수 있는 적금 개수(화면·요청 크기를 지키기 위한 상한) */
export const MAX_SAVINGS_ITEMS = 50;

export type SavingsInput = {
  name: string;
  bank: string;
  monthlyAmount: number;
  rateBp: number;
  taxType: SavingsTaxType;
  startDate: string;
  months: number;
  priorCount: number;
  closedOn: string | null;
};

export type SavingsParse<T = SavingsInput> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

function toInt(value: unknown): number | null {
  const digits = text(value).replace(/[,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** "4.5" → 450(0.01% 단위). 소수 둘째 자리까지, 0~100%. 올바르지 않으면 null */
export function parseRate(value: unknown): number | null {
  const raw = text(value).replace(/%$/, "").trim();
  if (raw === "") return 0;
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const bp = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return bp <= 10000 ? bp : null;
}

/** 적금 입력을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다. */
export function parseSavingsInput(input: unknown): SavingsParse {
  const value = (input ?? {}) as Record<string, unknown>;

  const name = text(value.name);
  if (name === "") return { ok: false, error: "적금 이름을 입력해 주세요." };
  if (name.length > MAX_SAVINGS_NAME_LENGTH) {
    return { ok: false, error: `이름은 ${MAX_SAVINGS_NAME_LENGTH}자 이하로 입력해 주세요.` };
  }
  const bank = text(value.bank);
  if (bank.length > MAX_SAVINGS_BANK_LENGTH) {
    return { ok: false, error: `은행은 ${MAX_SAVINGS_BANK_LENGTH}자 이하로 입력해 주세요.` };
  }

  const monthlyAmount = toInt(value.monthlyAmount);
  if (monthlyAmount === null) return { ok: false, error: "월 납입액을 숫자로 입력해 주세요." };
  if (monthlyAmount < 1) return { ok: false, error: "월 납입액은 1원 이상이어야 해요." };
  if (monthlyAmount > MAX_AMOUNT) return { ok: false, error: "월 납입액이 너무 커요. 20억 원 이하로 입력해 주세요." };

  const rateBp = parseRate(value.rate);
  if (rateBp === null) return { ok: false, error: "연 이율은 0~100 사이 숫자로 입력해 주세요(예: 4.5)." };

  const taxType = value.taxType;
  if (taxType !== "normal" && taxType !== "preferential" && taxType !== "free") {
    return { ok: false, error: "이자 과세 방식을 골라 주세요." };
  }

  const startDate = text(value.startDate);
  if (!isValidDate(startDate)) return { ok: false, error: "가입일을 올바르게 입력해 주세요." };

  const months = toInt(value.months);
  if (months === null || months < 1 || months > MAX_SAVINGS_MONTHS) {
    return { ok: false, error: `기간은 1~${MAX_SAVINGS_MONTHS}개월로 입력해 주세요.` };
  }

  const priorText = text(value.priorCount);
  const priorCount = priorText === "" ? 0 : toInt(priorText);
  if (priorCount === null) return { ok: false, error: "이미 낸 회차를 숫자로 입력해 주세요(없으면 비워 두세요)." };
  if (priorCount > months) return { ok: false, error: "이미 낸 회차가 기간보다 많아요." };

  const closedText = text(value.closedOn);
  let closedOn: string | null = null;
  if (closedText !== "") {
    if (!isValidDate(closedText)) return { ok: false, error: "끝난 날을 올바르게 입력해 주세요." };
    if (closedText < startDate) return { ok: false, error: "끝난 날이 가입일보다 앞이에요." };
    closedOn = closedText;
  }

  return {
    ok: true,
    value: { name, bank, monthlyAmount, rateBp, taxType, startDate, months, priorCount, closedOn },
  };
}

export type SavingsPaymentInput = { paidOn: string; amount: number };

/** 적금 납입 한 건(날짜·금액)을 검증한다. */
export function parseSavingsPayment(input: unknown): SavingsParse<SavingsPaymentInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const paidOn = text(value.paidOn);
  if (!isValidDate(paidOn)) return { ok: false, error: "납입한 날을 올바르게 입력해 주세요." };
  const amount = toInt(value.amount);
  if (amount === null || amount < 1) return { ok: false, error: "납입 금액을 숫자로 입력해 주세요." };
  if (amount > MAX_AMOUNT) return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  return { ok: true, value: { paidOn, amount } };
}
