import { ISSUER_KEYS } from "@/lib/card-issuers";
import type { FixedMethod } from "@/lib/fixed-calc";
import { MAX_ACCOUNT_LENGTH, MAX_AMOUNT } from "@/lib/transaction-input";

export const MAX_FIXED_NAME_LENGTH = 40;
export const MAX_FIXED_KEYWORD_LENGTH = 50;
/** 등록할 수 있는 고정지출 개수(화면·요청 크기를 지키기 위한 상한) */
export const MAX_FIXED_ITEMS = 100;

export type FixedInput = {
  name: string;
  amount: number;
  payMethod: FixedMethod;
  categoryId: number | null;
  account: string;
  payDay: number | null;
  issuer: string;
  keyword: string;
};

export type FixedParseResult = { ok: true; value: FixedInput } | { ok: false; error: string };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** 고정지출 입력을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다(카테고리가 지출 카테고리인지는 서버 액션이 DB에서 확인한다). */
export function parseFixedInput(input: unknown): FixedParseResult {
  const value = (input ?? {}) as Record<string, unknown>;
  const name = text(value.name);
  if (name === "") return { ok: false, error: "이름을 입력해 주세요." };
  if (name.length > MAX_FIXED_NAME_LENGTH) {
    return { ok: false, error: `이름은 ${MAX_FIXED_NAME_LENGTH}자 이하로 입력해 주세요.` };
  }

  const digits = text(value.amount).replace(/[,\s]/g, "");
  if (!/^\d+$/.test(digits)) return { ok: false, error: "금액을 숫자로 입력해 주세요." };
  const amount = Number(digits);
  if (amount < 1) return { ok: false, error: "금액은 1원 이상이어야 해요." };
  if (amount > MAX_AMOUNT) return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };

  const payMethod = value.payMethod;
  if (payMethod !== "account" && payMethod !== "card") {
    return { ok: false, error: "계좌 출금인지 카드 결제인지 골라 주세요." };
  }

  if (payMethod === "account") {
    const categoryText = text(value.categoryId);
    const categoryId = /^\d+$/.test(categoryText) ? Number(categoryText) : null;
    if (categoryId === null || categoryId < 1) return { ok: false, error: "카테고리를 선택해 주세요." };
    const account = text(value.account);
    if (account.length > MAX_ACCOUNT_LENGTH) {
      return { ok: false, error: `계좌는 ${MAX_ACCOUNT_LENGTH}자까지 입력할 수 있어요.` };
    }
    const dayText = text(value.payDay);
    let payDay: number | null = null;
    if (dayText !== "") {
      payDay = /^\d+$/.test(dayText) ? Number(dayText) : NaN;
      if (!Number.isInteger(payDay) || payDay < 1 || payDay > 31) {
        return { ok: false, error: "나가는 날은 1일부터 31일 사이로 골라 주세요." };
      }
    }
    return { ok: true, value: { name, amount, payMethod, categoryId, account, payDay, issuer: "", keyword: "" } };
  }

  const keyword = text(value.keyword);
  if (keyword === "") return { ok: false, error: "카드내역의 가맹점 이름에 들어 있는 글자를 입력해 주세요." };
  if (keyword.length > MAX_FIXED_KEYWORD_LENGTH) {
    return { ok: false, error: `가맹점 글자는 ${MAX_FIXED_KEYWORD_LENGTH}자 이하로 입력해 주세요.` };
  }
  const issuer = text(value.issuer);
  if (issuer !== "" && !ISSUER_KEYS.includes(issuer)) return { ok: false, error: "지원하지 않는 카드사예요." };
  return { ok: true, value: { name, amount, payMethod, categoryId: null, account: "", payDay: null, issuer, keyword } };
}
