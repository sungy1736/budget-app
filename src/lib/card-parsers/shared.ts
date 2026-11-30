// 카드사 파서들이 함께 쓰는 작은 도구. 엑셀 칸(문자열 또는 숫자)을 다루는 순수 코드다.

export function text(cell: unknown): string {
  if (typeof cell === "string") return cell.trim();
  if (typeof cell === "number") return String(cell);
  return "";
}

/**
 * 엑셀에서 날짜 서식으로 저장한 칸은 글자가 아니라 날짜(Date)로 읽힌다(엑셀에서 .xlsx로 다시 저장한 파일 등).
 * 읽는 도구는 날짜를 UTC 자정으로 주므로 UTC 기준으로 "YYYY-MM-DD"를 만든다. 날짜 칸이 아니면 null.
 */
export function dateCell(cell: unknown): string | null {
  if (!(cell instanceof Date) || Number.isNaN(cell.getTime())) return null;
  const month = String(cell.getUTCMonth() + 1).padStart(2, "0");
  const day = String(cell.getUTCDate()).padStart(2, "0");
  return `${cell.getUTCFullYear()}-${month}-${day}`;
}

/** 공백을 모두 없앤 글자(합계 줄처럼 글자 사이에 공백이 흩어진 칸을 알아보기 위해) */
export function squash(value: string): string {
  return value.replace(/\s+/g, "");
}

/** 숫자 칸 또는 "13,800"처럼 쓴 글자 칸을 정수로 바꾼다. 숫자가 아니면 null */
export function toNumber(cell: unknown): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  if (typeof cell === "string") {
    const cleaned = cell.replace(/[,\s원]/g, "");
    if (/^-?\d+$/.test(cleaned)) return Number(cleaned);
  }
  return null;
}

/** 머리글 줄에서 이름이 같은 칸의 위치(공백은 무시). 없으면 -1 */
export function columnIndex(header: unknown[], name: string): number {
  return header.findIndex((cell) => squash(text(cell)) === name);
}
