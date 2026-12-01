import "server-only";
import { getDb } from "@/lib/db";
import { getPeriod, type PeriodSettings } from "@/lib/period";

// 엑셀로 내보낼 데이터의 조회. 모두 userId 조건(user_id)으로 실행한다.
// userId는 로그인 세션에서 얻은 값만 넘긴다. 월 범위를 주지 않으면 전체다.

/** 한 번에 내보낼 수 있는 최대 줄 수(종류별). 응답이 너무 커져 무료 한도에 걸리는 일을 막는다. */
export const MAX_EXPORT_ROWS = 20_000;

export type ExportData = {
  transactions: {
    date: string;
    type: "income" | "expense";
    category: string;
    kind: string | null;
    memo: string;
    account: string;
    fundRoute: string;
    amount: number;
  }[];
  living: { date: string; category: string; memo: string; amount: number }[];
  cards: {
    usedOn: string;
    billingMonth: string;
    issuer: string;
    merchant: string;
    kind: string;
    amount: number;
    label: string;
    note: string;
  }[];
};

/** from·to는 기간 이름("YYYY-MM", 둘 다 포함). 비우면 그쪽 끝은 제한하지 않는다. */
export async function getExportData(
  userId: string,
  from: string | null,
  to: string | null,
  settings: PeriodSettings,
): Promise<ExportData | { error: "too-many" }> {
  const db = getDb();
  const startDate = from ? getPeriod(settings, from).start : null;
  const endDate = to ? getPeriod(settings, to).end : null; // end는 다음 기간의 시작일(미포함)

  const [transactions, living, cards] = await Promise.all([
    db.query<ExportData["transactions"][number]>(
      `SELECT t.occurred_on::text AS date, t.type, c.name AS category, t.kind,
              t.memo, t.account, t.fund_route AS "fundRoute", t.amount
         FROM transactions t
         JOIN categories c ON c.id = t.category_id
        WHERE t.user_id = $1
          AND ($2::date IS NULL OR t.occurred_on >= $2)
          AND ($3::date IS NULL OR t.occurred_on < $3)
        ORDER BY t.occurred_on, t.id
        LIMIT $4`,
      [userId, startDate, endDate, MAX_EXPORT_ROWS + 1],
    ),
    db.query<ExportData["living"][number]>(
      `SELECT e.spent_on::text AS date, COALESCE(c.name, '') AS category, e.memo, e.amount
         FROM living_expenses e
         LEFT JOIN categories c ON c.id = e.category_id
        WHERE e.user_id = $1
          AND ($2::date IS NULL OR e.spent_on >= $2)
          AND ($3::date IS NULL OR e.spent_on < $3)
        ORDER BY e.spent_on, e.id
        LIMIT $4`,
      [userId, startDate, endDate, MAX_EXPORT_ROWS + 1],
    ),
    db.query<ExportData["cards"][number]>(
      `SELECT used_on::text AS "usedOn", billing_month AS "billingMonth", issuer, merchant, kind,
              amount, label, note
         FROM card_transactions
        WHERE user_id = $1
          AND ($2::text IS NULL OR billing_month >= $2)
          AND ($3::text IS NULL OR billing_month <= $3)
        ORDER BY billing_month, used_on, id
        LIMIT $4`,
      [userId, from, to, MAX_EXPORT_ROWS + 1],
    ),
  ]);

  if (
    transactions.rows.length > MAX_EXPORT_ROWS ||
    living.rows.length > MAX_EXPORT_ROWS ||
    cards.rows.length > MAX_EXPORT_ROWS
  ) {
    return { error: "too-many" };
  }
  return { transactions: transactions.rows, living: living.rows, cards: cards.rows };
}
