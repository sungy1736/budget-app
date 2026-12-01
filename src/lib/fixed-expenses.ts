import "server-only";
import { getDb } from "@/lib/db";
import {
  matchFixedCard,
  summarizeFixed,
  type FixedExpense,
  type FixedItemStatus,
  type FixedSummary,
} from "@/lib/fixed-calc";

// 고정지출의 조회. 모두 userId 조건(user_id)으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

/** 등록한 고정지출(계좌 출금 먼저, 등록 순서대로) */
export async function listFixedExpenses(userId: string): Promise<FixedExpense[]> {
  const { rows } = await getDb().query<FixedExpense>(
    `SELECT f.id, f.name, f.amount, f.pay_method AS "payMethod",
            f.category_id AS "categoryId",
            COALESCE(c.name, '') AS "categoryName",
            COALESCE(c.icon, '') AS "categoryIcon",
            f.account, f.pay_day AS "payDay", f.issuer, f.keyword
       FROM fixed_expenses f
       LEFT JOIN categories c ON c.id = f.category_id
      WHERE f.user_id = $1
      ORDER BY f.pay_method, f.id`,
    [userId],
  );
  return rows;
}

/**
 * 한 기간(period_key)의 고정지출 현황.
 * - 계좌 항목: 그 기간에 내역으로 입력했는지(입력한 지출의 현재 금액)
 * - 카드 항목: 그 기간 이름의 청구월 카드내역에서 알아본 줄(가맹점 글자 일치)의 합계
 */
export async function getFixedStatus(
  userId: string,
  periodKey: string,
  items: FixedExpense[],
): Promise<FixedSummary> {
  if (items.length === 0) return summarizeFixed([]);
  const db = getDb();
  const [postings, cards] = await Promise.all([
    db.query<{ fixedExpenseId: number; amount: number }>(
      `SELECT p.fixed_expense_id AS "fixedExpenseId", t.amount
         FROM fixed_expense_postings p
         JOIN transactions t ON t.id = p.transaction_id
        WHERE t.user_id = $1 AND p.period_key = $2`,
      [userId, periodKey],
    ),
    items.some((item) => item.payMethod === "card")
      ? db.query<{ issuer: string; merchant: string; amount: number }>(
          `SELECT issuer, merchant, amount FROM card_transactions
            WHERE user_id = $1 AND billing_month = $2`,
          [userId, periodKey],
        )
      : Promise.resolve({ rows: [] as { issuer: string; merchant: string; amount: number }[] }),
  ]);

  const posted = new Map(postings.rows.map((row) => [row.fixedExpenseId, row.amount]));
  const cardTotals = new Map<number, { total: number; count: number }>();
  for (const row of cards.rows) {
    const match = matchFixedCard(items, row);
    if (!match) continue;
    const entry = cardTotals.get(match.id) ?? { total: 0, count: 0 };
    entry.total += row.amount;
    entry.count += 1;
    cardTotals.set(match.id, entry);
  }

  const statuses: FixedItemStatus[] = items.map((item) => {
    if (item.payMethod === "account") {
      const amount = posted.get(item.id);
      return { item, actual: amount ?? null, done: amount !== undefined, count: amount === undefined ? 0 : 1 };
    }
    const found = cardTotals.get(item.id);
    return { item, actual: found?.total ?? null, done: found !== undefined, count: found?.count ?? 0 };
  });
  return summarizeFixed(statuses);
}
