// 카드사 구분(issuer)의 화면 표시 이름. 카드사를 늘릴 때는 여기에도 추가한다.
// 목록에서 한눈에 구분되도록 두 글자로 통일한다.
const ISSUER_NAMES: Record<string, string> = {
  kb: "국민",
  hyundai: "현대",
};

/** 지원하는 카드사 구분(issuer) 목록 */
export const ISSUER_KEYS: string[] = Object.keys(ISSUER_NAMES);

export function issuerName(issuer: string): string {
  return ISSUER_NAMES[issuer] ?? issuer;
}

// 내역(지출)에 적을 카드 이름. 계좌 칸과 내용에 쓴다.
const ISSUER_CARD_NAMES: Record<string, string> = {
  kb: "국민카드",
  hyundai: "현대카드",
};

export function issuerCardName(issuer: string): string {
  return ISSUER_CARD_NAMES[issuer] ?? issuer;
}
