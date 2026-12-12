// 투자 계산(순수 함수). 브라우저와 서버가 함께 쓰고, DB를 건드리지 않아 그대로 시험할 수 있다.
// 금액은 원 단위 정수, 달러는 센트 단위 정수, 환율은 원/달러 × 100 정수로 다룬다(소수 오차를 줄이기 위해).

export type InvestmentKind = "stock" | "usd";

export const KIND_NAMES: Record<InvestmentKind, string> = {
  stock: "ETF·주식",
  usd: "달러 상품",
};

export type Investment = {
  id: number;
  kind: InvestmentKind;
  name: string;
  company: string;
  /** stock: 수량을 기록하면 true, 금액만 기록하면 false */
  trackUnits: boolean;
  /** stock(수량 기록): 현재가(원) */
  currentPrice: number | null;
  /** stock(금액만 기록): 평가금액(원) */
  currentValue: number | null;
  /** usd: 현재 환율(원/달러 × 100) */
  usdRateX100: number | null;
  /** usd: 해지환급금(센트) */
  surrenderCents: number | null;
  /** usd: 매달 내는 달러(센트) */
  monthlyCents: number | null;
  /** 현재가·평가금액·환율을 마지막으로 입력한 날 */
  valuedOn: string | null;
};

export type InvestmentEntry = {
  id: number;
  side: "buy" | "sell";
  /** "YYYY-MM-DD" */
  tradedOn: string;
  /** 원화 금액 */
  amount: number;
  units: number | null;
  usdCents: number | null;
  /** 내역에 지출로 기록돼 있는지 */
  linked: boolean;
};

export type InvestmentSummary = {
  investment: Investment;
  /** 날짜 순 */
  entries: InvestmentEntry[];
  /** 지금 남아 있는 원금(매입금액). 판 만큼은 평균 매입가 기준으로 뺀다. */
  cost: number;
  /** 평가금액. 현재가·환율을 아직 입력하지 않았으면 null */
  value: number | null;
  /** 평가손익 = 평가금액 − 원금 */
  profit: number | null;
  /** 평가손익률(%) */
  profitRate: number | null;
  /** stock(수량 기록): 보유 수량 */
  units: number | null;
  /** stock(수량 기록): 평균 매입가(원) */
  averagePrice: number | null;
  /** stock: 판 것으로 이미 실현한 손익 */
  realized: number;
  /** usd: 낸 달러(센트) 합계 */
  usdCents: number;
  /** usd: 평균 납입 환율(원/달러) */
  averageRate: number | null;
  /** usd: 낸 달러를 지금 환율로 바꾼 금액(환율 효과만 본 값) */
  fxValue: number | null;
  /** usd: 해지환급금을 지금 환율로 바꾼 금액 */
  surrenderValue: number | null;
};

/** 손익률(%)을 소수 둘째 자리까지 */
function rateOf(profit: number, cost: number): number | null {
  return cost > 0 ? Math.round((profit / cost) * 10000) / 100 : null;
}

export function summarizeInvestment(investment: Investment, entries: InvestmentEntry[]): InvestmentSummary {
  const base: InvestmentSummary = {
    investment,
    entries,
    cost: 0,
    value: null,
    profit: null,
    profitRate: null,
    units: null,
    averagePrice: null,
    realized: 0,
    usdCents: 0,
    averageRate: null,
    fxValue: null,
    surrenderValue: null,
  };

  if (investment.kind === "usd") {
    const cost = entries.filter((e) => e.side === "buy").reduce((sum, e) => sum + e.amount, 0);
    const usdCents = entries.filter((e) => e.side === "buy").reduce((sum, e) => sum + (e.usdCents ?? 0), 0);
    const rate = investment.usdRateX100;
    const fxValue = rate === null ? null : Math.round((usdCents * rate) / 10000);
    const surrenderValue =
      rate === null || investment.surrenderCents === null ? null : Math.round((investment.surrenderCents * rate) / 10000);
    const value = surrenderValue ?? fxValue;
    const profit = value === null ? null : value - cost;
    return {
      ...base,
      cost,
      usdCents,
      averageRate: usdCents > 0 ? Math.round((cost / usdCents) * 10000) / 100 : null,
      fxValue,
      surrenderValue,
      value,
      profit,
      profitRate: profit === null ? null : rateOf(profit, cost),
    };
  }

  if (!investment.trackUnits) {
    // 금액만 기록: 산 금액은 더하고 판 금액은 원금에서 뺀다(0 아래로는 내려가지 않는다).
    let cost = 0;
    for (const entry of entries) cost = entry.side === "buy" ? cost + entry.amount : Math.max(0, cost - entry.amount);
    const value = investment.currentValue;
    const profit = value === null ? null : value - cost;
    return { ...base, cost, value, profit, profitRate: profit === null ? null : rateOf(profit, cost) };
  }

  // 수량 기록: 평균 매입가 방식. 팔면 판 수량만큼 원금을 평균 매입가로 줄이고, 차액은 실현손익으로 둔다.
  let units = 0;
  let cost = 0;
  let realized = 0;
  for (const entry of entries) {
    const count = entry.units ?? 0;
    if (entry.side === "buy") {
      units += count;
      cost += entry.amount;
    } else if (units > 0) {
      const ratio = Math.min(1, count / units);
      const costOut = cost * ratio;
      cost -= costOut;
      units = Math.max(0, units - count);
      realized += entry.amount - costOut;
    }
  }
  // 소수 수량을 더하고 빼며 생긴 아주 작은 오차는 지운다.
  units = Math.round(units * 1e6) / 1e6;
  cost = units === 0 ? 0 : Math.round(cost);
  const value = investment.currentPrice === null ? null : Math.round(units * investment.currentPrice);
  const profit = value === null ? null : value - cost;
  return {
    ...base,
    cost,
    units,
    averagePrice: units > 0 ? Math.round(cost / units) : null,
    realized: Math.round(realized),
    value,
    profit,
    profitRate: profit === null ? null : rateOf(profit, cost),
  };
}

export type InvestmentTotals = {
  cost: number;
  /** 평가금액을 아는 항목의 합계 */
  value: number;
  /** 평가금액을 아는 항목만의 손익 */
  profit: number;
  profitRate: number | null;
  /** 현재가·환율을 아직 입력하지 않은 항목 수 */
  unvalued: number;
};

export function totalInvestments(list: InvestmentSummary[]): InvestmentTotals {
  const valued = list.filter((item) => item.value !== null);
  const valuedCost = valued.reduce((sum, item) => sum + item.cost, 0);
  const value = valued.reduce((sum, item) => sum + (item.value ?? 0), 0);
  const profit = value - valuedCost;
  return {
    cost: list.reduce((sum, item) => sum + item.cost, 0),
    value,
    profit,
    profitRate: rateOf(profit, valuedCost),
    unvalued: list.length - valued.length,
  };
}

/** 센트 → "$1,234.56" */
export function formatUsd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

/** 원/달러 × 100 → "1,385.2원" */
export function formatRateX100(rateX100: number): string {
  return `${(rateX100 / 100).toLocaleString("ko-KR", { maximumFractionDigits: 2 })}원`;
}

/** 수량 표시(소수는 필요한 만큼만) */
export function formatUnits(units: number): string {
  return units.toLocaleString("ko-KR", { maximumFractionDigits: 6 });
}

/** "+12,345원" / "-12,345원" */
export function formatSigned(amount: number): string {
  return `${amount > 0 ? "+" : amount < 0 ? "-" : ""}${Math.abs(amount).toLocaleString("ko-KR")}원`;
}

/** "+5.21%" */
export function formatPercent(rate: number): string {
  return `${rate > 0 ? "+" : ""}${rate.toLocaleString("ko-KR", { maximumFractionDigits: 2 })}%`;
}
