import { isValidDate } from "@/lib/date";

export type TransactionType = "income" | "expense";

/** 지출·수입의 성격. 월세·구독료처럼 매달 고정이면 fixed, 그 외는 variable. */
export type TransactionKind = "fixed" | "variable";

export const KIND_LABELS: Record<TransactionKind, string> = {
  fixed: "고정",
  variable: "변동",
};

export type TransactionInput = {
  type: TransactionType;
  amount: number;
  categoryId: number;
  occurredOn: string;
  memo: string;
  /** 선택하지 않으면 null */
  kind: TransactionKind | null;
  /** 선택 입력. 없으면 빈 문자열 */
  account: string;
  /** 자금 이동 경로(예: "기업 > 신한"). 없으면 빈 문자열 */
  fundRoute: string;
};

/** 서버 액션이 폼에 돌려주는 상태. error가 있으면 화면에 보여 준다. */
export type FormState = { error: string | null };

/** 양의 정수 id만 허용한다. 그 외(빈 값, 음수, 소수, 배열 등)는 null. */
export function parseId(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}

export type ParseResult =
  | { ok: true; value: TransactionInput }
  | { ok: false; error: string };

// DB의 integer 컬럼 최대값(약 21억)보다 작게 제한한다.
export const MAX_AMOUNT = 2_000_000_000;
export const MAX_MEMO_LENGTH = 200;
export const MAX_ACCOUNT_LENGTH = 30;
export const MAX_FUND_ROUTE_LENGTH = 50;

/**
 * 거래 입력 폼(FormData)을 검증한다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다.
 * (M2에서 Zod 스키마로 바꿀 때 이 함수만 교체하면 된다.)
 */
export function parseTransactionInput(formData: FormData): ParseResult {
  const type = formData.get("type");
  if (type !== "income" && type !== "expense") {
    return { ok: false, error: "수입 또는 지출을 선택해 주세요." };
  }

  const amountText = String(formData.get("amount") ?? "").replace(/[,\s]/g, "");
  if (!/^\d+$/.test(amountText)) {
    return { ok: false, error: "금액을 숫자로 입력해 주세요." };
  }
  const amount = Number(amountText);
  if (amount < 1) {
    return { ok: false, error: "금액은 1원 이상이어야 해요." };
  }
  if (amount > MAX_AMOUNT) {
    return { ok: false, error: "금액이 너무 커요. 20억 원 이하로 입력해 주세요." };
  }

  const categoryId = parseId(String(formData.get("categoryId") ?? ""));
  if (categoryId === null) {
    return { ok: false, error: "카테고리를 선택해 주세요." };
  }

  const occurredOn = formData.get("occurredOn");
  if (!isValidDate(occurredOn)) {
    return { ok: false, error: "날짜를 올바르게 입력해 주세요." };
  }

  const memo = String(formData.get("memo") ?? "").trim();
  if (memo.length > MAX_MEMO_LENGTH) {
    return { ok: false, error: `메모는 ${MAX_MEMO_LENGTH}자까지 입력할 수 있어요.` };
  }

  const kindText = String(formData.get("kind") ?? "");
  if (kindText !== "" && kindText !== "fixed" && kindText !== "variable") {
    return { ok: false, error: "구분을 올바르게 선택해 주세요." };
  }
  const kind: TransactionKind | null = kindText === "" ? null : kindText;

  const account = String(formData.get("account") ?? "").trim();
  if (account.length > MAX_ACCOUNT_LENGTH) {
    return { ok: false, error: `계좌는 ${MAX_ACCOUNT_LENGTH}자까지 입력할 수 있어요.` };
  }

  const fundRoute = String(formData.get("fundRoute") ?? "").trim();
  if (fundRoute.length > MAX_FUND_ROUTE_LENGTH) {
    return {
      ok: false,
      error: `자금행방은 ${MAX_FUND_ROUTE_LENGTH}자까지 입력할 수 있어요.`,
    };
  }

  return {
    ok: true,
    value: { type, amount, categoryId, occurredOn, memo, kind, account, fundRoute },
  };
}
