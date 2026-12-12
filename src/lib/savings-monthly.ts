import "server-only";
import { shiftMonth } from "@/lib/date";
import { getDb } from "@/lib/db";
import { getPeriod, periodKeyForDate, type PeriodSettings } from "@/lib/period";

// 월별(설정한 기간별) 적금·투자 합계. 저축 탭에서 입력해 내역 지출로 들어간 금액을 기간마다 더한다.
// - 적금: 납입(savings_payments)
// - 투자: ETF·주식 매수와 달러 상품 납입(investment_entries 중 내역과 연결된 매수). 매도는 빼지 않는다(넣은 돈의 합계).
// 금액·날짜는 연결된 내역 지출을 따른다(내역에서 고친 값이 그대로 반영된다).

export type MonthlySavingsRow = {
  /** 기간 이름 "YYYY-MM" */
  key: string;
  start: string;
  lastDate: string;
  calendar: boolean;
  savings: number;
  invest: number;
  total: number;
};

/** 오늘이 속한 기간부터 거슬러 count개 기간의 합계(최근 기간이 먼저) */
export async function getMonthlySavings(
  userId: string,
  settings: PeriodSettings,
  today: string,
  count = 12,
): Promise<MonthlySavingsRow[]> {
  const currentKey = periodKeyForDate(settings, today);
  const periods = Array.from({ length: count }, (_, index) => getPeriod(settings, shiftMonth(currentKey, -index)));
  const from = periods[periods.length - 1].start;
  const to = periods[0].end;

  const { rows } = await getDb().query<{ source: "savings" | "invest"; day: string; amount: string }>(
    `SELECT 'savings' AS source, t.occurred_on::text AS day, SUM(t.amount)::bigint AS amount
       FROM savings_payments p
       JOIN transactions t ON t.id = p.transaction_id
      WHERE t.user_id = $1 AND t.occurred_on >= $2 AND t.occurred_on < $3
      GROUP BY t.occurred_on
     UNION ALL
     SELECT 'invest' AS source, t.occurred_on::text AS day, SUM(t.amount)::bigint AS amount
       FROM investment_entries e
       JOIN transactions t ON t.id = e.transaction_id
      WHERE e.user_id = $1 AND t.user_id = $1 AND t.occurred_on >= $2 AND t.occurred_on < $3
      GROUP BY t.occurred_on`,
    [userId, from, to],
  );

  const byKey = new Map(periods.map((period) => [period.key, { savings: 0, invest: 0 }]));
  for (const row of rows) {
    const bucket = byKey.get(periodKeyForDate(settings, row.day));
    if (bucket) bucket[row.source] += Number(row.amount);
  }

  return periods.map((period) => {
    const { savings, invest } = byKey.get(period.key) ?? { savings: 0, invest: 0 };
    return {
      key: period.key,
      start: period.start,
      lastDate: period.lastDate,
      calendar: period.calendar,
      savings,
      invest,
      total: savings + invest,
    };
  });
}
