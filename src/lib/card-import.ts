import { isValidDate } from "@/lib/date";
import { MAX_AMOUNT } from "@/lib/transaction-input";

// 카드내역 가져오기의 순수 코드(브라우저와 서버가 함께 쓴다). 서버는 브라우저가 보낸 값을 믿지 않고
// parseImportRows로 다시 검증한다.

/** 한 번에 가져올 수 있는 최대 줄 수. 한 달 카드 사용량보다 훨씬 크게 잡되, 요청 크기를 제한한다. */
export const MAX_IMPORT_ROWS = 1000;
export const MAX_MERCHANT_LENGTH = 100;
export const MAX_KIND_LENGTH = 30;
export const MAX_LABEL_LENGTH = 20;
/**
 * 비고는 카드를 쓴 사람을 고르는 값이다. 선택지는 사용자마다 설정 > 카드 비고에서 정하고(card_note_options),
 * 고르지 않으면 빈 문자열("선택없음")이다. 선택지에서 지운 값도 이미 저장된 줄에는 그대로 보인다.
 */
export const MAX_NOTE_OPTIONS = 20;
export const MAX_NOTE_OPTION_LENGTH = 20;
/** 이 글자가 들어간 비고(예: "A + B")는 여러 사람이 나눠 쓴 것으로 본다. */
export const NOTE_SPLIT_SEPARATOR = " + ";

/**
 * 나눠 쓴 비고면 사람 목록을, 아니면 null. 비고별 합계에서는 금액을 이 사람들에게 똑같이 나눠 더한다.
 * 나누어떨어지지 않는 1원 단위는 앞에 적은 사람이 가져가서, 나눈 금액의 합이 원래 금액과 항상 같다.
 */
export function splitNote(note: string): string[] | null {
  if (!note.includes(NOTE_SPLIT_SEPARATOR)) return null;
  const people = note.split(NOTE_SPLIT_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  return people.length >= 2 ? people : null;
}

/** 설정에서 추가하는 비고 선택지 이름 검증 */
export function parseNoteOption(input: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const name = typeof input === "string" ? input.trim().replace(/\s+/g, " ") : "";
  if (name === "") return { ok: false, error: "이름을 입력해 주세요." };
  if (name.length > MAX_NOTE_OPTION_LENGTH) return { ok: false, error: `${MAX_NOTE_OPTION_LENGTH}자까지 쓸 수 있어요.` };
  if (name === NO_NOTE_LABEL) return { ok: false, error: `'${NO_NOTE_LABEL}'은 이미 있는 선택지예요.` };
  return { ok: true, value: name };
}
/** 비고가 비어 있을 때 화면에 보이는 이름 */
export const NO_NOTE_LABEL = "선택없음";
export const MAX_NOTE_LENGTH = 100;

/** 카드사 파일의 한 줄(분류를 붙이기 전) */
export type CardRow = {
  /** "YYYY-MM-DD" */
  usedOn: string;
  merchant: string;
  /** 사용 금액. 취소·환불은 음수일 수 있다. */
  amount: number;
  /** 카드사 파일의 구분(일시불, 할부, 연회비 등) */
  kind: string;
};

/** 카드사 파일을 읽은 결과 */
export type ParsedStatement = {
  /** 카드사 구분(예: kb) */
  issuer: string;
  rows: CardRow[];
  /** 파일 맨 아래 합계 줄에 적힌 건수와 금액. 없으면 null */
  expectedCount: number | null;
  expectedTotal: number | null;
  /** 읽은 줄들의 "이번 달 결제 금액" 합계(파일 합계와 맞는지 확인하는 데 쓴다) */
  billedTotal: number;
  /** 파일에 적힌 청구월("YYYY-MM"). 파일에 없으면 null(이 경우 defaultBillingMonth로 추측한다) */
  billingMonth: string | null;
  /** 사용자에게 알려야 할 주의 사항 */
  warnings: string[];
  /** 문제는 아니지만 알려 주면 좋은 안내(예: 청구 금액이 0원이라 제외한 줄) */
  notes: string[];
};

/** 저장할 한 줄(사용자가 정한 분류 포함) */
export type ImportRow = CardRow & { label: string };

/**
 * 명세서가 청구되는 달의 추측값. 파일에 청구월이 적혀 있으면 그것을 쓰고, 없으면 가장 늦은 이용일의 달로 본다
 * (카드사 명세서는 이용 마감일이 속한 달에 청구되는 경우가 많다. 예: 이용 10/12~11/11 → 11월 청구).
 * 추측일 뿐이라 미리보기에서 사용자가 고칠 수 있다.
 */
export function defaultBillingMonth(statement: Pick<ParsedStatement, "billingMonth" | "rows">): string {
  if (statement.billingMonth) return statement.billingMonth;
  const last = statement.rows.reduce((max, row) => (row.usedOn > max ? row.usedOn : max), "");
  return last.slice(0, 7);
}

/**
 * 같은 거래인지 판단하는 키. 카드사 파일에는 승인번호가 없어서 날짜·가맹점·금액·구분으로 본다.
 * 구분을 넣은 이유: 할부는 달마다 같은 이용일·가맹점·금액으로 나오지만 구분("할부 3개월 2회차")이 달라서
 * 다음 달 청구분이 "이미 등록됨"으로 잘못 걸러지지 않는다.
 * 같은 날 같은 가맹점에서 같은 금액을 두 번 쓴 경우도 있으므로, 키가 같은 줄의 개수를 비교한다(markNewRows).
 */
export function cardKey(
  issuer: string,
  row: Pick<CardRow, "usedOn" | "merchant" | "amount" | "kind">,
): string {
  return `${issuer}|${row.usedOn}|${row.merchant}|${row.amount}|${row.kind}`;
}

/**
 * 파일의 각 줄이 새 내역인지 판단한다. 키가 같은 줄이 파일에 n개, 이미 저장된 것이 e개라면
 * 앞의 e개는 "이미 등록됨", 나머지(n-e개)가 새 내역이다. 같은 파일을 다시 올려도 이중으로 들어가지 않고,
 * 같은 날 같은 금액을 두 번 쓴 정상적인 거래도 살아남는다.
 */
export function markNewRows(
  issuer: string,
  rows: Pick<CardRow, "usedOn" | "merchant" | "amount" | "kind">[],
  existingCounts: ReadonlyMap<string, number>,
): boolean[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const key = cardKey(issuer, row);
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    return index >= (existingCounts.get(key) ?? 0);
  });
}

export type ImportParseResult =
  | { ok: true; rows: ImportRow[] }
  | { ok: false; error: string };

/** 브라우저가 보낸 줄 목록을 검증하고 다듬는다. 클라이언트 검증은 편의용이고, 신뢰 기준은 이 검증이다. */
export function parseImportRows(input: unknown): ImportParseResult {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: "가져올 내역이 없어요." };
  }
  if (input.length > MAX_IMPORT_ROWS) {
    return { ok: false, error: `한 번에 ${MAX_IMPORT_ROWS}건까지 가져올 수 있어요.` };
  }

  const rows: ImportRow[] = [];
  for (const item of input) {
    const value = (item ?? {}) as Record<string, unknown>;
    const merchant = typeof value.merchant === "string" ? value.merchant.trim() : "";
    const kind = typeof value.kind === "string" ? value.kind.trim() : "";
    const label = typeof value.label === "string" ? value.label.trim() : "";
    const amount = value.amount;

    if (!isValidDate(value.usedOn)) return { ok: false, error: "날짜가 올바르지 않은 줄이 있어요." };
    if (merchant === "" || merchant.length > MAX_MERCHANT_LENGTH) {
      return { ok: false, error: "가맹점 이름이 비었거나 너무 긴 줄이 있어요." };
    }
    if (
      typeof amount !== "number" ||
      !Number.isInteger(amount) ||
      amount === 0 ||
      Math.abs(amount) > MAX_AMOUNT
    ) {
      return { ok: false, error: "금액이 올바르지 않은 줄이 있어요." };
    }
    if (kind.length > MAX_KIND_LENGTH) return { ok: false, error: "구분이 너무 긴 줄이 있어요." };
    if (label.length > MAX_LABEL_LENGTH) {
      return { ok: false, error: `분류는 ${MAX_LABEL_LENGTH}자 이하로 입력해 주세요.` };
    }
    rows.push({ usedOn: value.usedOn, merchant, amount, kind, label });
  }
  return { ok: true, rows };
}
