import "server-only";
import { getDb } from "@/lib/db";
import { totalInvestments } from "@/lib/investment-calc";
import { listInvestments } from "@/lib/investments";
import type { Period } from "@/lib/period";
import { getReserve } from "@/lib/reserve";
import { totalSavings } from "@/lib/savings-calc";
import { listSavings } from "@/lib/savings";

// 홈 화면의 '저축' 요약: 이번 기간에 모은 돈(적금 납입·투자 매수·달러 납입)과 지금까지 모은 돈.
// 모두 user_id 조건으로 조회한다. userId는 로그인 세션에서 얻은 값만 넘겨야 한다.

export type SavingsGlance = {
  /** 이번 기간에 각 화면에서 입력해 내역에 지출로 들어간 금액 */
  period: { savings: number; stock: number; usd: number; total: number };
  /** 지금까지 모은 돈 */
  assets: {
    /** 적금에 낸 금액(끝난 적금 제외) */
    savings: number;
    /** 투자 평가금액(현재가·환율을 입력한 항목만) */
    investValue: number;
    investCost: number;
    investProfit: number;
    investProfitRate: number | null;
    /** 비상금 잔액. 비상금을 시작하지 않았으면 null */
    reserve: number | null;
    total: number;
  };
};

export async function getSavingsGlance(userId: string, period: Period, today: string): Promise<SavingsGlance> {
  const db = getDb();
  const [flows, savingsList, investList, reserve] = await Promise.all([
    db.query<{ savings: string; stock: string; usd: string }>(
      `SELECT
         COALESCE((SELECT SUM(t.amount) FROM savings_payments p
                     JOIN transactions t ON t.id = p.transaction_id
                    WHERE t.user_id = $1 AND t.occurred_on >= $2 AND t.occurred_on < $3), 0)::bigint AS savings,
         COALESCE((SELECT SUM(t.amount) FROM investment_entries e
                     JOIN investments i ON i.id = e.investment_id
                     JOIN transactions t ON t.id = e.transaction_id
                    WHERE t.user_id = $1 AND i.kind = 'stock' AND t.occurred_on >= $2 AND t.occurred_on < $3), 0)::bigint AS stock,
         COALESCE((SELECT SUM(t.amount) FROM investment_entries e
                     JOIN investments i ON i.id = e.investment_id
                     JOIN transactions t ON t.id = e.transaction_id
                    WHERE t.user_id = $1 AND i.kind = 'usd' AND t.occurred_on >= $2 AND t.occurred_on < $3), 0)::bigint AS usd`,
      [userId, period.start, period.end],
    ),
    listSavings(userId, today),
    listInvestments(userId),
    getReserve(userId),
  ]);

  const row = flows.rows[0];
  const savings = Number(row.savings);
  const stock = Number(row.stock);
  const usd = Number(row.usd);
  const savingsTotals = totalSavings(savingsList);
  const investTotals = totalInvestments(investList);
  const reserveBalance = reserve?.summary.balance ?? null;

  return {
    period: { savings, stock, usd, total: savings + stock + usd },
    assets: {
      savings: savingsTotals.paidTotal,
      investValue: investTotals.value,
      investCost: investTotals.cost,
      investProfit: investTotals.profit,
      investProfitRate: investTotals.profitRate,
      reserve: reserveBalance,
      total: savingsTotals.paidTotal + investTotals.value + (reserveBalance ?? 0),
    },
  };
}
