import "server-only";
import { getDb } from "@/lib/db";
import { shiftMonth } from "@/lib/date";
import { getPeriod, formatPeriodShort, inPeriod, periodBudget, type Period, type PeriodSettings } from "@/lib/period";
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

/** 기간(시작일 포함, 끝 미포함)의 '한 달 생활비' 후보: 내역에 입력한 생활비 카테고리 지출의 합계 */
export async function sumMonthlyAllocation(
  userId: string,
  categoryId: number,
  range: { start: string; end: string },
): Promise<{ total: number; count: number }> {
  const { start, end } = range;
  const { rows } = await getDb().query<{ total: string; count: string }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total, COUNT(*)::bigint AS count
       FROM transactions
      WHERE user_id = $1 AND category_id = $2 AND type = 'expense'
        AND occurred_on >= $3 AND occurred_on < $4`,
    [userId, categoryId, start, end],
  );
  return { total: Number(rows[0].total), count: Number(rows[0].count) };
}

export type LivingBudget = {
  total: number;
  /** 내역의 생활비 입력 건수(설정한 금액을 쓰면 0) */
  count: number;
  /** setting: 설정에서 정한 금액, entries: 내역에 입력한 생활비 합계 */
  source: "setting" | "entries";
};

/**
 * 그 기간의 한 달 생활비. 설정(달별 예외 > 기본값)에서 정한 금액이 있으면 그것을 쓰고,
 * 없으면 내역에 '생활비' 카테고리로 입력한 합계를 쓴다.
 */
export async function resolveLivingBudget(
  userId: string,
  categoryId: number,
  settings: PeriodSettings,
  period: Period,
): Promise<LivingBudget> {
  const fixed = periodBudget(settings, period.key);
  if (fixed !== null) return { total: fixed, count: 0, source: "setting" };
  const entries = await sumMonthlyAllocation(userId, categoryId, period);
  return { ...entries, source: "entries" };
}

/** 기간 안 생활비 사용 내역의 합계(건수는 필요 없을 때 쓰는 가벼운 조회) */
export async function sumLivingSpent(
  userId: string,
  range: { start: string; end: string },
): Promise<number> {
  const { start, end } = range;
  const { rows } = await getDb().query<{ total: string }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total
       FROM living_expenses
      WHERE user_id = $1 AND spent_on >= $2 AND spent_on < $3`,
    [userId, start, end],
  );
  return Number(rows[0].total);
}

/** 기간의 사용 내역을 최신 날짜 순으로 가져온다. */
export async function listLivingExpenses(
  userId: string,
  range: { start: string; end: string },
): Promise<LivingExpense[]> {
  const { start, end } = range;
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
  /** 기간 이름(시작하는 달 "YYYY-MM") */
  month: string;
  /** 화면에 보이는 짧은 이름("11월" 또는 "11/25 ~ 12/24") */
  label: string;
  /** 그 기간에 실제로 쓴 금액(사용 내역 합계) */
  spent: number;
  /** 그 기간의 한 달 생활비(설정한 금액, 없으면 내역에 입력한 생활비 합계) */
  budget: number;
};

/** endKey 기간까지 최근 count개 기간의 사용 금액과 한 달 생활비. 없는 기간은 0으로 채운다. */
export async function listMonthlyLiving(
  userId: string,
  categoryId: number,
  endKey: string,
  count: number,
  settings: PeriodSettings,
): Promise<MonthlyLiving[]> {
  const startKey = shiftMonth(endKey, -(count - 1));
  const periods = Array.from({ length: count }, (_, index) => getPeriod(settings, shiftMonth(startKey, index)));
  const from = periods[0].start;
  const to = periods[periods.length - 1].end;
  const db = getDb();

  const [spentRows, budgetRows] = await Promise.all([
    db.query<{ date: string; total: string }>(
      `SELECT spent_on::text AS date, COALESCE(SUM(amount), 0)::bigint AS total
         FROM living_expenses
        WHERE user_id = $1 AND spent_on >= $2 AND spent_on < $3
        GROUP BY 1`,
      [userId, from, to],
    ),
    db.query<{ date: string; total: string }>(
      `SELECT occurred_on::text AS date, COALESCE(SUM(amount), 0)::bigint AS total
         FROM transactions
        WHERE user_id = $1 AND category_id = $2 AND type = 'expense'
          AND occurred_on >= $3 AND occurred_on < $4
        GROUP BY 1`,
      [userId, categoryId, from, to],
    ),
  ]);

  // 날짜별 합계를 기간별로 모은다.
  const sumIn = (rows: { date: string; total: string }[], period: Period) =>
    rows.reduce((sum, row) => (inPeriod(period, row.date) ? sum + Number(row.total) : sum), 0);
  return periods.map((period) => ({
    month: period.key,
    label: formatPeriodShort(period),
    spent: sumIn(spentRows.rows, period),
    budget: periodBudget(settings, period.key) ?? sumIn(budgetRows.rows, period),
  }));
}
