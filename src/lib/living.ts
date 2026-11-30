import "server-only";
import { getDb } from "@/lib/db";
import { monthRange, shiftMonth } from "@/lib/date";
import type { LivingExpense } from "@/lib/living-calc";
import type { Category } from "@/lib/transactions";

// 생활비 화면의 조회. 모두 userId 조건(user_id)으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.
//
// 용어
//  - 한 달 생활비: 내역 화면에 입력한 '생활비' 카테고리 지출의 그 달 합계(transactions)
//  - 사용 내역: 생활비 화면에서 직접 입력한, 그 금액에서 실제로 쓴 내역(living_expenses)

/** 이 화면이 다루는 카테고리: 이름이 '생활비'인 지출 카테고리, 없으면 보이는 첫 지출 카테고리 */
export function pickLivingCategory(categories: Category[]): Category | null {
  const expense = categories.filter((c) => c.type === "expense" && !c.archived);
  return expense.find((c) => c.name === "생활비") ?? expense[0] ?? null;
}

/** 그 달의 '한 달 생활비': 내역에 입력한 생활비 카테고리 지출의 합계 */
export async function sumMonthlyAllocation(
  userId: string,
  categoryId: number,
  month: string,
): Promise<{ total: number; count: number }> {
  const { start, end } = monthRange(month);
  const { rows } = await getDb().query<{ total: string; count: string }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total, COUNT(*)::bigint AS count
       FROM transactions
      WHERE user_id = $1 AND category_id = $2 AND type = 'expense'
        AND occurred_on >= $3 AND occurred_on < $4`,
    [userId, categoryId, start, end],
  );
  return { total: Number(rows[0].total), count: Number(rows[0].count) };
}

/** 그 달 생활비 사용 내역의 합계(건수는 필요 없을 때 쓰는 가벼운 조회) */
export async function sumLivingSpent(userId: string, month: string): Promise<number> {
  const { start, end } = monthRange(month);
  const { rows } = await getDb().query<{ total: string }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total
       FROM living_expenses
      WHERE user_id = $1 AND spent_on >= $2 AND spent_on < $3`,
    [userId, start, end],
  );
  return Number(rows[0].total);
}

/** 한 달의 사용 내역을 최신 날짜 순으로 가져온다. */
export async function listLivingExpenses(
  userId: string,
  month: string,
): Promise<LivingExpense[]> {
  const { start, end } = monthRange(month);
  const { rows } = await getDb().query<LivingExpense>(
    `SELECT e.id, e.spent_on::text AS "spentOn", e.amount, e.memo,
            e.category_id AS "categoryId",
            COALESCE(c.name, '') AS "categoryName",
            COALESCE(c.icon, '') AS "categoryIcon"
       FROM living_expenses e
       LEFT JOIN categories c ON c.id = e.category_id
      WHERE e.user_id = $1 AND e.spent_on >= $2 AND e.spent_on < $3
      ORDER BY e.spent_on DESC, e.id DESC`,
    [userId, start, end],
  );
  return rows;
}

export type MonthlyLiving = {
  month: string;
  /** 그 달에 실제로 쓴 금액(사용 내역 합계) */
  spent: number;
  /** 그 달의 한 달 생활비(내역에 입력한 생활비 합계) */
  budget: number;
};

/** endMonth까지 최근 count개월의 월별 사용 금액과 한 달 생활비. 없는 달은 0으로 채운다. */
export async function listMonthlyLiving(
  userId: string,
  categoryId: number,
  endMonth: string,
  count: number,
): Promise<MonthlyLiving[]> {
  const startMonth = shiftMonth(endMonth, -(count - 1));
  const from = monthRange(startMonth).start;
  const to = monthRange(endMonth).end;
  const db = getDb();

  const [spentRows, budgetRows] = await Promise.all([
    db.query<{ month: string; total: string }>(
      `SELECT to_char(spent_on, 'YYYY-MM') AS month, COALESCE(SUM(amount), 0)::bigint AS total
         FROM living_expenses
        WHERE user_id = $1 AND spent_on >= $2 AND spent_on < $3
        GROUP BY 1`,
      [userId, from, to],
    ),
    db.query<{ month: string; total: string }>(
      `SELECT to_char(occurred_on, 'YYYY-MM') AS month, COALESCE(SUM(amount), 0)::bigint AS total
         FROM transactions
        WHERE user_id = $1 AND category_id = $2 AND type = 'expense'
          AND occurred_on >= $3 AND occurred_on < $4
        GROUP BY 1`,
      [userId, categoryId, from, to],
    ),
  ]);

  const spent = new Map(spentRows.rows.map((row) => [row.month, Number(row.total)]));
  const budget = new Map(budgetRows.rows.map((row) => [row.month, Number(row.total)]));
  return Array.from({ length: count }, (_, index) => {
    const month = shiftMonth(startMonth, index);
    return { month, spent: spent.get(month) ?? 0, budget: budget.get(month) ?? 0 };
  });
}
