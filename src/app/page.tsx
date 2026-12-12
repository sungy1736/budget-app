import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ExpenseBreakdown, type ExpenseItem } from "@/components/expense-breakdown";
import { HomeGlance } from "@/components/home-glance";
import { MonthNav } from "@/components/month-nav";
import { MonthSummary } from "@/components/month-summary";
import { PageHeader } from "@/components/page-header";
import { SavingsGlance } from "@/components/savings-glance";
import { isMonth, todayInSeoul } from "@/lib/date";
import { getMonthGlance } from "@/lib/glance";
import { getSavingsGlance } from "@/lib/home";
import { currentPeriodKey, getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import { summarize } from "@/lib/summary";
import { listTransactionsByRange } from "@/lib/transactions";

// 홈: 이번 기간의 수입·지출·잔액, 저축(적금·투자·비상금), 생활비·카드값·고정지출을 한 화면에 모아 보여 준다.
// 입력은 각 탭(생활비·카드·저축)에서 하고, 수입이나 그 밖의 지출은 '전체 내역'에서 입력·수정한다.
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-2xl">
      <PageHeader title="홈" />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const linkButton =
  "flex flex-1 items-center justify-center gap-1 rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

async function HomeContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  const params = await searchParams;
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();
  const settings = await getPeriodSettings(user.id);
  const month = isMonth(params.month) ? params.month : currentPeriodKey(settings, today);
  const period = getPeriod(settings, month);

  const [rows, glance, savings] = await Promise.all([
    listTransactionsByRange(period, user.id),
    getMonthGlance(user.id, month, today, settings),
    getSavingsGlance(user.id, period, today),
  ]);

  // 지출 상세(접어 둠)에 필요한 값만 넘긴다.
  const expenseItems: ExpenseItem[] = rows
    .filter((row) => row.type === "expense")
    .map(({ id, categoryId, categoryName, categoryIcon, amount, occurredOn, memo }) => ({
      id,
      categoryId,
      categoryName,
      categoryIcon,
      amount,
      occurredOn,
      memo,
    }));

  return (
    <>
      <MonthNav month={month} period={period} hrefForMonth={(target) => `/?month=${target}`} />
      <MonthSummary summary={summarize(rows)} />
      <ExpenseBreakdown items={expenseItems} month={month} />
      <SavingsGlance glance={savings} />
      <HomeGlance month={month} glance={glance} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/history?month=${month}`} className={linkButton}>
          전체 내역 보기 <span aria-hidden="true">→</span>
        </Link>
        <Link href="/new" className={linkButton}>
          + 수입·지출 입력
        </Link>
      </div>
      <p className="mt-3 text-xs text-muted">
        적금 납입·투자 매수·달러 납입은 저축 탭에서 입력하면 내역에도 지출(저축&amp;투자)로 함께 들어가요.
      </p>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col gap-4">
      <div className="h-10 animate-pulse rounded-xl bg-surface" />
      <div className="h-24 animate-pulse rounded-2xl bg-surface" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
