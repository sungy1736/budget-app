export function formatNumber(value: number): string {
  return value.toLocaleString("ko-KR");
}

/** 입력 중인 금액 문자열에서 숫자만 남기고(최대 10자리) 쉼표를 넣는다. */
export function formatAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 10).replace(/^0+/, "");
  return digits ? formatNumber(Number(digits)) : "";
}

export function formatWon(amount: number): string {
  return `${formatNumber(amount)}원`;
}
