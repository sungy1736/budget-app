import type { TransactionType } from "@/lib/transaction-input";

export const MAX_CATEGORY_NAME_LENGTH = 20;
// DB의 icon 컬럼 제한(8글자)과 맞춘다. 이모지 하나가 2글자 이상일 수 있어 넉넉히 둔다.
export const MAX_CATEGORY_ICON_LENGTH = 8;

export type CategoryInput = { name: string; icon: string };

export type CategoryParseResult =
  | { ok: true; value: CategoryInput }
  | { ok: false; error: string };

/** 카테고리 이름·아이콘을 검증한다. 아이콘은 비워 둘 수 있다. */
export function parseCategoryInput(name: unknown, icon: unknown): CategoryParseResult {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanIcon = typeof icon === "string" ? icon.trim() : "";

  if (cleanName === "") {
    return { ok: false, error: "카테고리 이름을 입력해 주세요." };
  }
  if (cleanName.length > MAX_CATEGORY_NAME_LENGTH) {
    return { ok: false, error: `이름은 ${MAX_CATEGORY_NAME_LENGTH}자 이하로 입력해 주세요.` };
  }
  if (cleanIcon.length > MAX_CATEGORY_ICON_LENGTH) {
    return { ok: false, error: "아이콘은 이모지 하나만 넣어 주세요." };
  }
  return { ok: true, value: { name: cleanName, icon: cleanIcon } };
}

export function isTransactionType(value: unknown): value is TransactionType {
  return value === "income" || value === "expense";
}
