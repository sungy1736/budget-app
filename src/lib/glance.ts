import "server-only";
import { getCardMonthTotals } from "@/lib/cards";
import type { FixedSummary } from "@/lib/fixed-calc";
import { getFixedStatus, listFixedExpenses } from "@/lib/fixed-expenses";
import { budgetStatus, type BudgetStatus } from "@/lib/living-calc";
import { pickLivingCategory, resolveLivingBudget, sumLivingSpent } from "@/lib/living";
import { getPeriod, type PeriodSettings } from "@/lib/period";
import { listCategories } from "@/lib/transactions";

// 내역 화면 위에 보여 주는 "한눈에 보기": 그 달의 남은 생활비와 카드값.
// 모두 userId 조건으로 조회한다. userId는 로그인 세션에서 얻은 값만 넘긴다.

export type MonthGlance = {
  /** 생활비. 생활비로 쓸 지출 카테고리가 하나도 없으면 null */
  living: { categoryName: string; status: BudgetStatus } | null;
  /** 이 기간의 고정지출 현황(등록한 항목이 없으면 items가 비어 있다) */
  fixed: FixedSummary;
  /** 그 달(청구월) 카드값 */
  cards: { total: number; count: number; byIssuer: { issuer: string; total: number; count: number }[] };
};

/** month는 기간 이름(시작하는 달). 카드값은 그 이름의 청구월 합계다. */
export async function getMonthGlance(
  userId: string,
  month: string,
  today: string,
  settings: PeriodSettings,
): Promise<MonthGlance> {
  const period = getPeriod(settings, month);
  // 카드값은 카테고리와 상관없어서 바로 시작하고, 생활비는 카테고리를 알아낸 뒤 이어서 조회한다.
  const cardsPromise = getCardMonthTotals(userId, month);
  const fixedPromise = listFixedExpenses(userId).then((items) => getFixedStatus(userId, month, items));
  const category = pickLivingCategory(await listCategories());
  const living = category
    ? await Promise.all([resolveLivingBudget(userId, category.id, settings, period), sumLivingSpent(userId, period)]).then(
        ([budget, spent]) => ({
          categoryName: category.name,
          status: budgetStatus({ budget: budget.total, spent, period, today }),
        }),
      )
    : null;

  const [byIssuer, fixed] = await Promise.all([cardsPromise, fixedPromise]);
  return {
    living,
    fixed,
    cards: {
      total: byIssuer.reduce((sum, item) => sum + item.total, 0),
      count: byIssuer.reduce((sum, item) => sum + item.count, 0),
      byIssuer,
    },
  };
}
