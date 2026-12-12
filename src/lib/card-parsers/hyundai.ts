import { isValidDate } from "@/lib/date";
import type { CardRow, ParsedStatement } from "@/lib/card-import";
import { columnIndex, dateCell, squash, text, toNumber } from "@/lib/card-parsers/shared";

// 현대카드 '이용대금명세서' 파일을 읽는다. 확장자는 .xls지만 실제로는 HTML 표라서,
// 호출하는 쪽이 표를 2차원 배열로 바꿔 주고, 이 파일은 그 배열의 의미를 해석하는 순수 코드다.
//
// 파일 모양(실제 파일 기준)
//   1~2행: "YYYY년 M월 이용대금명세서", "결제 상세내역"
//   3행: 이용일 | 이용카드 | 이용가맹점 | 이용금액 | 할부/회차 | 적립/할인율(%) | 예상적립/할인 | 결제원금 | 결제후잔액 | 수수료(이자)
//   4행~: 2026년 1월 5일 | 본인 … 현대카드 | 예시가맹점 | 5,000 | | 1.0% | 50 | 5,000 | 0 | 0 (값은 설명용 예시)
//   구역마다 끝에 소계 줄("일 시 불 소계 N 건", "해 외 이 용 소계 N 건", "할 부 소계 N 건", "청 구 할 인 소계 N 건"),
//   맨 끝에 "총 합계 N 건" 줄이 있다.
//
// 금액 규칙: 이번 달에 실제로 청구되는 금액(결제원금 + 수수료(이자))을 쓴다.
//   - 청구할인(예: 5%)과 취소는 같은 가맹점 줄의 결제원금에 이미 빼서 반영돼 있고, 따로 나오는 할인·취소 줄은
//     청구 금액이 0원이다. 이런 줄은 제외한다(건수·합계가 파일의 합계 줄과 맞는다).
//   - 할부는 이번 회차에 청구되는 금액만 들어온다. 구분은 "할부 3개월 2회차"처럼 적는다.

export type HyundaiParseResult =
  | { ok: true; statement: ParsedStatement }
  | { ok: false; error: string; /** 이 카드사 파일이 아니라서(머리글을 못 찾아서) 읽지 못한 경우 */ unrecognized?: boolean };

// "2026년 11월 13일". 구분 기호가 . - / 인 형태도 받아 준다.
const DATE_PATTERNS = [/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일$/, /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/];

function parseDate(value: string): string | null {
  for (const pattern of DATE_PATTERNS) {
    const match = pattern.exec(value);
    if (match) {
      const date = `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
      return isValidDate(date) ? date : null;
    }
  }
  return null;
}

/** "3/2"(할부 개월 수/회차) → "할부 3개월 2회차". 비어 있으면 null */
function installmentKind(value: string): string | null {
  const cleaned = value.trim();
  if (cleaned === "") return null;
  const match = /^(\d+)\s*\/\s*(\d+)$/.exec(cleaned);
  return match ? `할부 ${Number(match[1])}개월 ${Number(match[2])}회차` : `할부 ${cleaned}`.slice(0, 30);
}

/** 머리글 위의 제목("2026년 11월 이용대금명세서")에서 청구월을 읽는다. 없으면 null */
function findBillingMonth(titleRows: unknown[][]): string | null {
  for (const row of titleRows) {
    for (const cell of row) {
      const match = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*이용\s*대금\s*명세서/.exec(text(cell));
      if (match && Number(match[2]) >= 1 && Number(match[2]) <= 12) {
        return `${match[1]}-${match[2].padStart(2, "0")}`;
      }
    }
  }
  return null;
}

export function parseHyundaiSheet(sheet: unknown[][]): HyundaiParseResult {
  const headerRow = sheet.findIndex((row) => {
    const cells = row.map((cell) => squash(text(cell)));
    return (
      cells.includes("이용일") &&
      cells.includes("이용가맹점") &&
      cells.includes("이용금액") &&
      cells.includes("결제원금")
    );
  });
  if (headerRow === -1) {
    return {
      ok: false,
      error:
        "현대카드 이용대금명세서 형식이 아니에요. '이용일', '이용가맹점', '이용금액', '결제원금' 열을 찾지 못했어요.",
      unrecognized: true,
    };
  }

  const header = sheet[headerRow];
  const dateCol = columnIndex(header, "이용일");
  const merchantCol = columnIndex(header, "이용가맹점");
  const installmentCol = columnIndex(header, "할부/회차");
  const principalCol = columnIndex(header, "결제원금");
  const feeCol = columnIndex(header, "수수료(이자)");

  const rows: CardRow[] = [];
  const warnings: string[] = [];
  let skippedZero = 0;
  let expectedCount: number | null = null;
  let expectedTotal: number | null = null;
  // 소계 줄이 나오기 전까지 읽은 줄(그 구역의 구분을 소계 줄의 이름으로 정한다)
  let section: CardRow[] = [];

  for (let index = headerRow + 1; index < sheet.length; index += 1) {
    const row = sheet[index];
    const rowNumber = index + 1;
    const usedOn = dateCell(row[dateCol]) ?? parseDate(text(row[dateCol]));

    if (usedOn) {
      const merchant = text(row[merchantCol]);
      const principal = toNumber(row[principalCol]);
      const fee = feeCol === -1 ? 0 : toNumber(row[feeCol]) ?? 0;
      if (merchant === "" || principal === null) {
        warnings.push(`${rowNumber}행을 읽지 못해 제외했어요.`);
        continue;
      }
      const amount = principal + fee;
      if (amount === 0) {
        // 청구할인·취소 줄처럼 이번 달 청구 금액이 없는 줄
        skippedZero += 1;
        continue;
      }
      const installment = installmentCol === -1 ? null : installmentKind(text(row[installmentCol]));
      // 원금 없이 수수료만 청구되는 줄(예: 카드이용알림수수료)은 구분을 '수수료'로 둔다.
      const kind = installment ?? (principal === 0 ? "수수료" : "");
      section.push({ usedOn, merchant, amount, kind });
      continue;
    }

    // 소계·합계 줄: 글자 사이 공백이 제각각이라 공백을 없애고 찾는다.
    const label = squash(row.map(text).join(""));
    const count = /(\d+)건/.exec(label)?.[1];
    if (!count) continue;
    const principalSum = toNumber(row[principalCol]);
    const feeSum = feeCol === -1 ? 0 : toNumber(row[feeCol]) ?? 0;

    if (label.includes("총합계")) {
      expectedCount = Number(count);
      expectedTotal = principalSum === null ? null : principalSum + feeSum;
      continue;
    }

    const name = /^-?(.*?)소계/.exec(label)?.[1];
    if (name === undefined) continue;
    const sectionTotal = section.reduce((sum, item) => sum + item.amount, 0);
    // 청구할인 소계는 할인 합계만 적혀 있어 확인할 수 없다. 나머지 구역은 건수·금액이 맞는지 확인한다.
    if (name !== "청구할인" && principalSum !== null) {
      if (section.length !== Number(count) || sectionTotal !== principalSum + feeSum) {
        warnings.push(
          `'${name}' 소계(${count}건, ${principalSum + feeSum}원)와 읽은 결과(${section.length}건, ${sectionTotal}원)가 달라요.`,
        );
      }
    }
    for (const item of section) {
      rows.push({ ...item, kind: item.kind || name || "일시불" });
    }
    section = [];
  }

  // 소계 줄 없이 끝난 줄이 있으면 구분만 '일시불'로 두고 포함한다.
  for (const item of section) rows.push({ ...item, kind: item.kind || "일시불" });

  if (rows.length === 0) {
    return { ok: false, error: "읽을 수 있는 카드 사용 내역이 없어요." };
  }

  const notes: string[] = [];
  if (skippedZero > 0) {
    notes.push(
      `이번 달 청구 금액이 0원인 ${skippedZero}건(청구할인·취소 등)은 제외했어요. 할인과 취소 금액은 같은 가맹점 줄의 청구 금액에 이미 반영돼 있어요.`,
    );
  }

  return {
    ok: true,
    statement: {
      issuer: "hyundai",
      rows,
      expectedCount,
      expectedTotal,
      billedTotal: rows.reduce((sum, item) => sum + item.amount, 0),
      billingMonth: findBillingMonth(sheet.slice(0, headerRow)),
      warnings,
      notes,
    },
  };
}
