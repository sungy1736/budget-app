import { isValidDate } from "@/lib/date";
import type { InvestmentKind } from "@/lib/investment-calc";
import { MAX_AMOUNT } from "@/lib/transaction-input";

export const MAX_INVESTMENT_NAME_LENGTH = 40;
export const MAX_INVESTMENT_COMPANY_LENGTH = 30;
/** 등록할 수 있는 투자 항목 수 */
export const MAX_INVESTMENTS = 50;
/** 투자 항목 하나에 남길 수 있는 매수·매도 기록 수 */
export const MAX_INVESTMENT_ENTRIES = 2000;
/** 평가금액 상한(원). 한 건 금액 상한보다 크게 둔다. */
const MAX_VALUE = 1_000_000_000_000;

export type Parse<T> = { ok: true; value: T } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}

/** 쉼표·공백을 지운 정수. 올바르지 않으면 null */
function toInt(value: unknown): number | null {
  const digits = text(value).replace(/[,\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/**
 * 소수를 정해진 자리수의 정수로 바꾼다("1,234.5", 2 → 123450). 자리수를 넘거나 숫자가 아니면 null.
 * 빈 값은 undefined.
 */
export function toScaled(value: unknown, digits: number): number | null | undefined {
  const raw = text(value).replace(/[,\s$원]/g, "");
  if (raw === "") return undefined;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match || (match[2] ?? "").length > digits) return null;
  const scaled = Number(match[1]) * 10 ** digits + Number((match[2] ?? "").padEnd(digits, "0") || "0");
  return Number.isSafeInteger(scaled) ? scaled : null;
}

export type InvestmentInput = {
  kind: InvestmentKind;
  name: string;
  company: string;
  trackUnits: boolean;
  monthlyCents: number | null;
};

/** 투자 항목(이름·종류 등) 입력을 검증한다. 종류와 수량 기록 여부는 처음 만들 때만 정하고 바꾸지 않는다. */
export function parseInvestmentInput(input: unknown): Parse<InvestmentInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const kind = value.kind;
  if (kind !== "stock" && kind !== "usd") return { ok: false, error: "종류를 골라 주세요." };
  const name = text(value.name);
  if (name === "") return { ok: false, error: "이름을 입력해 주세요." };
  if (name.length > MAX_INVESTMENT_NAME_LENGTH) {
    return { ok: false, error: `이름은 ${MAX_INVESTMENT_NAME_LENGTH}자 이하로 입력해 주세요.` };
  }
  const company = text(value.company);
  if (company.length > MAX_INVESTMENT_COMPANY_LENGTH) {
    return { ok: false, error: `증권사·보험사는 ${MAX_INVESTMENT_COMPANY_LENGTH}자 이하로 입력해 주세요.` };
  }
  let monthlyCents: number | null = null;
  if (kind === "usd") {
    const monthly = toScaled(value.monthlyUsd, 2);
    if (monthly === null || monthly === 0) return { ok: false, error: "매달 내는 달러를 숫자로 입력해 주세요(예: 300 또는 300.50)." };
    monthlyCents = monthly ?? null;
  }
  return {
    ok: true,
    value: { kind, name, company, trackUnits: kind === "stock" ? value.trackUnits !== false : false, monthlyCents },
  };
}

export type EntryInput = {
  side: "buy" | "sell";
  tradedOn: string;
  amount: number;
  /** 수량을 DB에 넘길 문자열(소수 6자리까지). 없으면 null */
  units: string | null;
  usdCents: number | null;
};

/** 매수·매도·납입 한 건을 검증한다. 어떤 칸이 필요한지는 항목의 종류(kind)와 수량 기록 여부로 정한다. */
export function parseEntryInput(kind: InvestmentKind, trackUnits: boolean, input: unknown): Parse<EntryInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const side = kind === "usd" ? "buy" : value.side;
  if (side !== "buy" && side !== "sell") return { ok: false, error: "매수인지 매도인지 골라 주세요." };
  const tradedOn = text(value.tradedOn);
  if (!isValidDate(tradedOn)) return { ok: false, error: "날짜를 올바르게 입력해 주세요." };
  const amount = toInt(value.amount);
  if (amount === null || amount < 1) {
    return { ok: false, error: kind === "usd" ? "빠져나간 원화 금액을 입력해 주세요." : "금액을 숫자로 입력해 주세요." };
  }
  if (amount > MAX_AMOUNT) return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };

  let units: string | null = null;
  if (kind === "stock" && trackUnits) {
    const scaled = toScaled(value.units, 6);
    if (scaled === undefined || scaled === null || scaled === 0) {
      return { ok: false, error: "수량을 숫자로 입력해 주세요(소수는 6자리까지)." };
    }
    units = (scaled / 1e6).toFixed(6);
  }
  let usdCents: number | null = null;
  if (kind === "usd") {
    const cents = toScaled(value.usd, 2);
    if (cents === undefined || cents === null || cents === 0) {
      return { ok: false, error: "납입한 달러를 숫자로 입력해 주세요(예: 300 또는 300.50)." };
    }
    usdCents = cents;
  }
  return { ok: true, value: { side, tradedOn, amount, units, usdCents } };
}

export type ValuationInput = {
  currentPrice: number | null;
  currentValue: number | null;
  usdRateX100: number | null;
  surrenderCents: number | null;
};

/** 현재가(수량 기록)·평가금액(금액만 기록)·환율과 해지환급금(달러 상품) 입력을 검증한다. */
export function parseValuationInput(kind: InvestmentKind, trackUnits: boolean, input: unknown): Parse<ValuationInput> {
  const value = (input ?? {}) as Record<string, unknown>;
  const result: ValuationInput = { currentPrice: null, currentValue: null, usdRateX100: null, surrenderCents: null };
  if (kind === "stock" && trackUnits) {
    const price = toInt(value.currentPrice);
    if (price === null || price < 1 || price > MAX_VALUE) return { ok: false, error: "현재가를 원 단위 숫자로 입력해 주세요." };
    result.currentPrice = price;
  } else if (kind === "stock") {
    const current = toInt(value.currentValue);
    if (current === null || current > MAX_VALUE) return { ok: false, error: "평가금액을 원 단위 숫자로 입력해 주세요." };
    result.currentValue = current;
  } else {
    const rate = toScaled(value.usdRate, 2);
    if (rate === undefined || rate === null || rate < 10000 || rate > 1000000) {
      return { ok: false, error: "환율을 원/달러로 입력해 주세요(예: 1385.2)." };
    }
    result.usdRateX100 = rate;
    const surrender = toScaled(value.surrenderUsd, 2);
    if (surrender === null) return { ok: false, error: "해지환급금을 달러 숫자로 입력해 주세요(없으면 비워 두세요)." };
    result.surrenderCents = surrender ?? null;
  }
  return { ok: true, value: result };
}
