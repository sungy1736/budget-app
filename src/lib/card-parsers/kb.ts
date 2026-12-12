import { isValidDate } from "@/lib/date";
import type { CardRow, ParsedStatement } from "@/lib/card-import";
import { columnIndex, dateCell, squash, text, toNumber } from "@/lib/card-parsers/shared";

// KB국민카드 '카드이용내역' 엑셀을 읽는다. 엑셀을 2차원 배열로 바꾸는 일은 호출하는 쪽이 하고,
// 이 파일은 그 배열의 의미를 해석하는 순수 코드다(브라우저와 Node 테스트에서 똑같이 돌아간다).
//
// 파일 모양(실제 파일 기준)
//   1행: "> 카드이용내역"
//   2행: 이용일자 | 구분 | 이용가맹점 | (빈 칸) | 이용금액 | 이번달 결제금액
//   3행: (이번달 결제금액 아래에) 원금
//   4행~: 26.01.05 | 일시불 | 예시가맹점 | | 10000 | 10000 (값은 설명용 예시)
//   마지막: "본인회원 님의 이 용 소   계    N 건" 소계 줄, "합   계    N 건" 합계 줄(맨 오른쪽 칸에 금액)

export type KbParseResult =
  | { ok: true; statement: ParsedStatement }
  | { ok: false; error: string; /** 이 카드사 파일이 아니라서(머리글을 못 찾아서) 읽지 못한 경우 */ unrecognized?: boolean };

// "26.10.12" 형식(연·월·일 두 자리씩). 구분 기호는 . - / 를 받아 준다.
const DATE_PATTERN = /^(\d{2})[.\-/](\d{2})[.\-/](\d{2})$/;

export function parseKbSheet(sheet: unknown[][]): KbParseResult {
  const headerRow = sheet.findIndex((row) => {
    const cells = row.map((cell) => squash(text(cell)));
    return cells.includes("이용일자") && cells.includes("이용가맹점") && cells.includes("이용금액");
  });
  if (headerRow === -1) {
    return {
      ok: false,
      error:
        "KB국민카드 이용내역 형식이 아니에요. '이용일자', '이용가맹점', '이용금액' 열을 찾지 못했어요.",
      unrecognized: true,
    };
  }

  const header = sheet[headerRow];
  const dateCol = columnIndex(header, "이용일자");
  const merchantCol = columnIndex(header, "이용가맹점");
  const amountCol = columnIndex(header, "이용금액");
  const kindCol = columnIndex(header, "구분");
  const billedCol = columnIndex(header, "이번달결제금액");

  const rows: CardRow[] = [];
  const warnings: string[] = [];
  let billedTotal = 0;
  let expectedCount: number | null = null;
  let expectedTotal: number | null = null;
  let subtotalCount = 0;
  let sawSubtotal = false;

  for (let index = headerRow + 1; index < sheet.length; index += 1) {
    const row = sheet[index];
    const rowNumber = index + 1;
    const first = text(row[dateCol]);
    const dateMatch = DATE_PATTERN.exec(first);
    // 엑셀에서 날짜 서식으로 다시 저장한 파일은 글자가 아니라 날짜로 읽힌다.
    const dateValue = dateCell(row[dateCol]);

    if (dateMatch || dateValue) {
      const usedOn = dateValue ?? `20${dateMatch![1]}-${dateMatch![2]}-${dateMatch![3]}`;
      const amount = toNumber(row[amountCol]);
      const merchant = text(row[merchantCol]);
      if (!isValidDate(usedOn) || amount === null || merchant === "") {
        warnings.push(`${rowNumber}행을 읽지 못해 제외했어요.`);
        continue;
      }
      const kind = kindCol === -1 ? "" : text(row[kindCol]);
      rows.push({ usedOn, merchant, amount, kind });
      // 이번 달 결제 금액 열이 없으면 이용 금액으로 대신한다.
      billedTotal += (billedCol === -1 ? null : toNumber(row[billedCol])) ?? amount;
      if (/취소|환불/.test(kind) && amount > 0) {
        warnings.push(`${rowNumber}행은 취소·환불로 보이는데 금액이 양수예요. 금액을 확인해 주세요.`);
      }
      continue;
    }

    // 소계·합계 줄: 글자 사이 공백이 제각각이라 공백을 없애고 찾는다.
    const label = squash(first);
    const count = /(\d+)건/.exec(label)?.[1];
    const sumCell = row.map(toNumber).filter((value): value is number => value !== null).pop() ?? null;
    if (label.includes("합계") && count) {
      expectedCount = Number(count);
      expectedTotal = sumCell;
      continue;
    }
    if (label.includes("소계") && count) {
      sawSubtotal = true;
      subtotalCount += Number(count);
      continue;
    }

    // 값이 있는 줄인데 해석하지 못한 경우만 알린다(제목 줄·보조 머리글 '원금'은 조용히 넘어간다).
    const hasNumber = row.some((cell) => typeof cell === "number");
    if (hasNumber) warnings.push(`${rowNumber}행을 해석하지 못했어요.`);
  }

  if (rows.length === 0) {
    return { ok: false, error: "읽을 수 있는 카드 사용 내역이 없어요." };
  }
  // 합계 줄이 없고 소계만 있는 파일도 건수는 확인할 수 있다.
  if (expectedCount === null && sawSubtotal) expectedCount = subtotalCount;

  return {
    ok: true,
    // KB 파일에는 청구월이 적혀 있지 않다(billingMonth: null → 가장 늦은 이용일의 달로 추측).
    statement: {
      issuer: "kb",
      rows,
      expectedCount,
      expectedTotal,
      billedTotal,
      billingMonth: null,
      warnings,
      notes: [],
    },
  };
}
