import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { FixedExpenseManager } from "@/components/fixed-expense-manager";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { todayInSeoul } from "@/lib/date";
import { getFixedStatus, listFixedExpenses } from "@/lib/fixed-expenses";
import { currentPeriodKey, formatPeriodLabel, getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/lib/transactions";

export default function FixedExpensePage() {
  return (
    <Narrow>
      <PageHeader title="고정지출" />
      <p className="mb-4 text-sm text-muted">
        <Link href="/settings" className="font-medium text-accent underline">
          ← 설정
        </Link>
      </p>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <FixedExpenseContent />
      </Suspense>
    </Narrow>
  );
}

async function FixedExpenseContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const settings = await getPeriodSettings(user.id);
  const periodKey = currentPeriodKey(settings, todayInSeoul());
  const [items, categories] = await Promise.all([listFixedExpenses(user.id), listCategories()]);
  const summary = await getFixedStatus(user.id, periodKey, items);

  // 계좌 출금 항목에 고를 수 있는 카테고리(숨기지 않은 지출 카테고리)
  const choices = categories
    .filter((category) => category.type === "expense" && !category.archived)
    .map(({ id, name, icon }) => ({ id, name, icon }));
  // 수정할 때 이 항목이 쓰는 숨긴 카테고리도 보여 주려고, 항목이 쓰는 카테고리는 선택지에 더한다.
  for (const item of items) {
    if (item.categoryId !== null && !choices.some((choice) => choice.id === item.categoryId)) {
      choices.push({ id: item.categoryId, name: item.categoryName, icon: item.categoryIcon });
    }
  }

  return (
    <FixedExpenseManager
      summary={summary}
      categories={choices}
      periodKey={periodKey}
      periodLabel={formatPeriodLabel(getPeriod(settings, periodKey))}
    />
  );
}
