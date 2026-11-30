import { isValidDate } from "@/lib/date";
import { MAX_AMOUNT, MAX_MEMO_LENGTH } from "@/lib/transaction-input";

/** 한 번에 등록할 수 있는 최대 줄 수 */
export const MAX_LIVING_ROWS = 50;

export type LivingExpenseInput = {
  spentOn: string;
  amount: number;
  /** 사용처 */
  memo: string;
  /** 설정 > 카테고리의 지출 카테고리 id */
  categoryId: number;
};

export type LivingParseResult =
  | { ok: true; value: LivingExpenseInput }
  | { ok: false; error: string };

/** 카테고리 id(숫자 또는 숫자 글자). 비었거나 올바르지 않으면 null */
export function parseCategoryId(value: unknown): number | null {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+$/.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) && id >= 1 ? id : null;
}

/**
 * 생활비 사용 내역 입력(카테고리·사용처·금액·날짜)을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다.
 * 카테고리가 실제로 있는 지출 카테고리인지는 DB에서 따로 확인한다(서버 액션).
 */
export function parseLivingExpenseInput(
  spentOn: unknown,
  amountText: unknown,
  memo: unknown,
  categoryInput: unknown,
): LivingParseResult {
  const categoryId = parseCategoryId(categoryInput);
  if (categoryId === null) {
    return { ok: false, error: "카테고리를 선택해 주세요." };
  }
  if (!isValidDate(spentOn)) {
    return { ok: false, error: "날짜를 올바르게 입력해 주세요." };
  }

  const digits = String(amountText ?? "").replace(/[,\s]/g, "");
  if (!/^\d+$/.test(digits)) {
    return { ok: false, error: "금액을 숫자로 입력해 주세요." };
  }
  const amount = Number(digits);
  if (amount < 1) return { ok: false, error: "금액은 1원 이상이어야 해요." };
  if (amount > MAX_AMOUNT) {
    return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  }

  const cleanMemo = typeof memo === "string" ? memo.trim() : "";
  if (cleanMemo.length > MAX_MEMO_LENGTH) {
    return { ok: false, error: `사용처는 ${MAX_MEMO_LENGTH}자 이하로 입력해 주세요.` };
  }

  return { ok: true, value: { spentOn, amount, memo: cleanMemo, categoryId } };
}
