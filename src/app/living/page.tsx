import { Suspense } from "react";
import { connection } from "next/server";
import { BudgetCard } from "@/components/budget-card";
import { DailySpending } from "@/components/daily-spending";
import { EmptyState } from "@/components/empty-state";
import { LivingExpenseForm, LivingExpenseList } from "@/components/living-expense-manager";
import { MonthNav } from "@/components/month-nav";
import { MonthlyTrend } from "@/components/monthly-trend";
import { PageHeader } from "@/components/page-header";
import { isMonth, todayInSeoul } from "@/lib/date";
import { currentPeriodKey, formatPeriodLabel, getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import {
  listLivingExpenses,
  listMonthlyLiving,
  pickLivingCategory,
  resolveLivingBudget,
} from "@/lib/living";
import { budgetStatus, totalsByDate } from "@/lib/living-calc";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/lib/transactions";

// 월별 추이로 보여 줄 달 수(보고 있는 달까지)
const TREND_MONTHS = 6;

export default function LivingPage({ searchParams }: PageProps<"/living">) {
  return (
    // 사용 내역 표(내용·금액·날짜)가 옆으로 스크롤되지 않도록 다른 좁은 화면(max-w-xl)보다 넓게 쓴다.
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-3xl">
      <PageHeader title="생활비" />
      <Suspense fallback={<LivingSkeleton />}>
        <LivingContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function LivingContent({
  searchParams,
}: Pick<PageProps<"/living">, "searchParams">) {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  const params = await searchParams;
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();
  // 기간은 설정(월 시작일·달별 예외)에 따른다. 설정이 없으면 달력 월이다.
  const settings = await getPeriodSettings(user.id);
  const month = isMonth(params.month) ? params.month : currentPeriodKey(settings, today);
  const period = getPeriod(settings, month);

  const categories = await listCategories();
  const category = pickLivingCategory(categories);
  if (!category) {
    return (
      <EmptyState
        title="지출 카테고리가 없어요"
        description="설정의 카테고리 관리에서 지출 카테고리를 추가해 주세요."
      />
    );
  }

  const [expenses, allocation, monthly] = await Promise.all([
    listLivingExpenses(user.id, period),
    resolveLivingBudget(user.id, category.id, settings, period),
    listMonthlyLiving(user.id, category.id, month, TREND_MONTHS, settings),
  ]);

  // 한 달 생활비는 내역에 입력한 생활비 합계, 사용 금액은 이 화면에 입력한 사용 내역의 합계다.
  const spent = expenses.reduce((sum, item) => sum + item.amount, 0);
  const status = budgetStatus({ budget: allocation.total, spent, period, today });

  return (
    <>
      <MonthNav month={month} period={period} hrefForMonth={(target) => `/living?month=${target}`} />
      <BudgetCard
        categoryName={category.name}
        categoryId={category.id}
        month={month}
        periodLabel={formatPeriodLabel(period)}
        status={status}
        allocationCount={allocation.count}
        source={allocation.source}
      />
      <LivingExpenseForm period={period} settings={settings} today={today} categories={categories} />
      <DailySpending
        period={period}
        totals={totalsByDate(expenses)}
        monthlyBudget={allocation.total}
        today={today}
      />
      <LivingExpenseList periodLabel={formatPeriodLabel(period)} expenses={expenses} categories={categories} />
      <MonthlyTrend rows={monthly} currentMonth={currentPeriodKey(settings, today)} />
    </>
  );
}

function LivingSkeleton() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col gap-4">
      <div className="h-10 animate-pulse rounded-xl bg-surface" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      <div className="h-48 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
