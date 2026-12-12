import "server-only";
import { getDb } from "@/lib/db";
import {
  summarizeInvestment,
  type Investment,
  type InvestmentEntry,
  type InvestmentSummary,
} from "@/lib/investment-calc";

// 투자 조회. 모두 user_id 조건으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

export async function listInvestments(userId: string): Promise<InvestmentSummary[]> {
  const db = getDb();
  const [items, entries] = await Promise.all([
    db.query<Omit<Investment, "currentPrice" | "currentValue" | "surrenderCents" | "monthlyCents"> & {
      currentPrice: string | null;
      currentValue: string | null;
      surrenderCents: string | null;
      monthlyCents: string | null;
    }>(
      `SELECT id, kind, name, company, track_units AS "trackUnits",
              current_price AS "currentPrice", current_value AS "currentValue",
              usd_rate_x100 AS "usdRateX100", surrender_cents AS "surrenderCents",
              monthly_cents AS "monthlyCents", valued_on::text AS "valuedOn"
         FROM investments
        WHERE user_id = $1
        ORDER BY kind, id`,
      [userId],
    ),
    // 내역과 연결된 매수·납입은 그 지출의 금액·날짜를 쓴다(내역에서 고친 값이 반영되도록).
    db.query<{
      investmentId: number;
      id: number;
      side: "buy" | "sell";
      tradedOn: string;
      amount: string;
      units: string | null;
      usdCents: string | null;
      linked: boolean;
    }>(
      `SELECT e.investment_id AS "investmentId", e.id, e.side,
              COALESCE(t.occurred_on, e.traded_on)::text AS "tradedOn",
              COALESCE(t.amount, e.amount) AS amount,
              e.units::text AS units, e.usd_cents AS "usdCents",
              t.id IS NOT NULL AS linked
         FROM investment_entries e
         LEFT JOIN transactions t ON t.id = e.transaction_id AND t.user_id = $1
        WHERE e.user_id = $1
        ORDER BY "tradedOn", e.id`,
      [userId],
    ),
  ]);

  // bigint·numeric은 문자열로 오므로 숫자로 바꾼다(금액·센트 상한 안에서는 안전한 정수다).
  const toNumber = (value: string | null) => (value === null ? null : Number(value));
  const byInvestment = new Map<number, InvestmentEntry[]>();
  for (const row of entries.rows) {
    const list = byInvestment.get(row.investmentId) ?? [];
    list.push({
      id: row.id,
      side: row.side,
      tradedOn: row.tradedOn,
      amount: Number(row.amount),
      units: toNumber(row.units),
      usdCents: toNumber(row.usdCents),
      linked: row.linked,
    });
    byInvestment.set(row.investmentId, list);
  }

  return items.rows.map((row) =>
    summarizeInvestment(
      {
        ...row,
        currentPrice: toNumber(row.currentPrice),
        currentValue: toNumber(row.currentValue),
        surrenderCents: toNumber(row.surrenderCents),
        monthlyCents: toNumber(row.monthlyCents),
      },
      byInvestment.get(row.id) ?? [],
    ),
  );
}
