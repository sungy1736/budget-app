import { isValidDate } from "@/lib/date";
import { MAX_AMOUNT, MAX_MEMO_LENGTH } from "@/lib/transaction-input";

export type LivingExpenseInput = {
  spentOn: string;
  amount: number;
  memo: string;
};

export type LivingParseResult =
  | { ok: true; value: LivingExpenseInput }
  | { ok: false; error: string };

/** 생활비 사용 내역 입력(날짜·금액·내용)을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다. */
export function parseLivingExpenseInput(
  spentOn: unknown,
  amountText: unknown,
  memo: unknown,
): LivingParseResult {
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
    return { ok: false, error: `내용은 ${MAX_MEMO_LENGTH}자 이하로 입력해 주세요.` };
  }

  return { ok: true, value: { spentOn, amount, memo: cleanMemo } };
}
