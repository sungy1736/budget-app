import "server-only";
import { getCardMonthTotals } from "@/lib/cards";
import { budgetStatus, type BudgetStatus } from "@/lib/living-calc";
import { pickLivingCategory, sumLivingSpent, sumMonthlyAllocation } from "@/lib/living";
import { listCategories } from "@/lib/transactions";

// 내역 화면 위에 보여 주는 "한눈에 보기": 그 달의 남은 생활비와 카드값.
// 모두 userId 조건으로 조회한다. userId는 로그인 세션에서 얻은 값만 넘긴다.

export type MonthGlance = {
  /** 생활비. 생활비로 쓸 지출 카테고리가 하나도 없으면 null */
  living: { categoryName: string; status: BudgetStatus } | null;
  /** 그 달(청구월) 카드값 */
  cards: { total: number; count: number; byIssuer: { issuer: string; total: number; count: number }[] };
};

export async function getMonthGlance(userId: string, month: string, today: string): Promise<MonthGlance> {
  // 카드값은 카테고리와 상관없어서 바로 시작하고, 생활비는 카테고리를 알아낸 뒤 이어서 조회한다.
  const cardsPromise = getCardMonthTotals(userId, month);
  const category = pickLivingCategory(await listCategories());
  const living = category
    ? await Promise.all([sumMonthlyAllocation(userId, category.id, month), sumLivingSpent(userId, month)]).then(
        ([allocation, spent]) => ({
          categoryName: category.name,
          status: budgetStatus({ budget: allocation.total, spent, month, today }),
        }),
      )
    : null;

  const byIssuer = await cardsPromise;
  return {
    living,
    cards: {
      total: byIssuer.reduce((sum, item) => sum + item.total, 0),
      count: byIssuer.reduce((sum, item) => sum + item.count, 0),
      byIssuer,
    },
  };
}
