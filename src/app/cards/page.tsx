import { Suspense } from "react";
import { connection } from "next/server";
import { CardImport } from "@/components/card-import";
import { CardList } from "@/components/card-list";
import { CardSummary } from "@/components/card-summary";
import { CardTotals } from "@/components/card-totals";
import { MonthNav } from "@/components/month-nav";
import { PageHeader } from "@/components/page-header";
import { listBillingTotals, listCardTransactions } from "@/lib/cards";
import { listCategories } from "@/lib/transactions";
import { matchFixedCard } from "@/lib/fixed-calc";
import { listFixedExpenses } from "@/lib/fixed-expenses";
import { isMonth, todayInSeoul } from "@/lib/date";
import { currentPeriodKey, getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { listNoteOptions } from "@/lib/card-notes";
import { requireUser } from "@/lib/session";

export default function CardsPage({ searchParams }: PageProps<"/cards">) {
  return (
    // 목록 한 줄에 칸이 많고 미리보기 표가 옆으로 스크롤되지 않도록 다른 화면(max-w-xl)보다 넓게 쓴다.
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-3xl">
      <PageHeader title="카드내역" />
      <Suspense fallback={<CardsSkeleton />}>
        <CardsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CardsContent({ searchParams }: Pick<PageProps<"/cards">, "searchParams">) {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  const params = await searchParams;
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  // 카드값은 청구월(그 달 25일 결제 등) 기준이고, 기간 이름과 같은 이름의 청구월을 보여 준다.
  const settings = await getPeriodSettings(user.id);
  const month = isMonth(params.month) ? params.month : currentPeriodKey(settings, todayInSeoul());
  const period = getPeriod(settings, month);

  const [transactions, totals, categories, fixedItems, noteOptions] = await Promise.all([
    listCardTransactions(user.id, month),
    listBillingTotals(user.id),
    listCategories(),
    listFixedExpenses(user.id),
    listNoteOptions(user.id),
  ]);
  // 고정지출(카드 결제)로 알아본 줄: 줄 id → 고정지출 이름
  const fixedNames: Record<number, string> = {};
  let fixedTotal = 0;
  for (const transaction of transactions) {
    const match = matchFixedCard(fixedItems, transaction);
    if (match) {
      fixedNames[transaction.id] = match.name;
      fixedTotal += transaction.amount;
    }
  }
  // 카드값을 지출로 등록할 때 고를 수 있는 카테고리(숨기지 않은 지출 카테고리)
  const expenseCategories = categories
    .filter((category) => category.type === "expense" && !category.archived)
    .map(({ id, name, icon }) => ({ id, name, icon }));

  return (
    <>
      <MonthNav month={month} period={period} hrefForMonth={(target) => `/cards?month=${target}`} />
      <CardSummary
        month={month}
        transactions={transactions}
        fixed={{ count: Object.keys(fixedNames).length, total: fixedTotal }}
      />
      <CardImport categories={expenseCategories} settings={settings} />
      <CardList key={month} month={month} transactions={transactions} fixedNames={fixedNames} noteOptions={noteOptions} />
      <CardTotals month={month} transactions={transactions} totals={totals} />
    </>
  );
}

function CardsSkeleton() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col gap-4">
      <div className="h-10 animate-pulse rounded-xl bg-surface" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface" />
      <div className="h-32 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
