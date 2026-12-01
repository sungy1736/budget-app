import { Suspense } from "react";
import { connection } from "next/server";
import { EmptyState } from "@/components/empty-state";
import { HistoryFilterBar } from "@/components/history-filter-bar";
import { HomeGlance } from "@/components/home-glance";
import { MonthNav } from "@/components/month-nav";
import { MonthSummary } from "@/components/month-summary";
import { PageHeader } from "@/components/page-header";
import { QuickAddRow } from "@/components/quick-add-row";
import { ACCOUNT_LIST_ID, ROUTE_LIST_ID } from "@/components/row-input-cells";
import { HistoryList } from "@/components/transaction-list";
import { INPUT_COLUMNS } from "@/components/transaction-table-columns";
import { isMonth, todayInSeoul } from "@/lib/date";
import { currentPeriodKey, getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { formatWon } from "@/lib/format";
import {
  activeFilterCount,
  applyFilters,
  historyHref,
  parseFilters,
} from "@/lib/history-filter";
import { getMonthGlance } from "@/lib/glance";
import { requireUser } from "@/lib/session";
import { summarize } from "@/lib/summary";
import {
  listCategories,
  listSuggestions,
  listTransactionsByRange,
} from "@/lib/transactions";

export default function HistoryPage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <PageHeader title="내역" />
      <Suspense fallback={<HistorySkeleton />}>
        <HistoryContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function HistoryContent({
  searchParams,
}: Pick<PageProps<"/">, "searchParams">) {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  const params = await searchParams;
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();

  // 없거나 형식이 틀린 month는 지금 기간으로 돌린다. 필터 조건은 알 수 없는 값을 쓰지 않은 것으로 본다.
  // 기간은 설정(월 시작일·달별 예외)에 따른다. 설정이 없으면 달력 월이다.
  const settings = await getPeriodSettings(user.id);
  const month = isMonth(params.month) ? params.month : currentPeriodKey(settings, today);
  const period = getPeriod(settings, month);
  const filters = parseFilters(params);

  // 카테고리·자동완성 목록은 표의 줄 바로 수정, 입력 행, 필터가 함께 쓴다.
  const [monthRows, categories, suggestions, glance] = await Promise.all([
    listTransactionsByRange(period, user.id),
    listCategories(),
    listSuggestions(user.id),
    getMonthGlance(user.id, month, today, settings),
  ]);
  const rows = applyFilters(monthRows, filters);
  const filtered = activeFilterCount(filters) > 0;

  // 월 요약은 그 달 전체 기준이고, 필터를 건 결과의 합계는 필터 줄 옆에 따로 보여 준다.
  const found = summarize(rows);
  const resultText = filtered
    ? [
        `조건에 맞는 거래 ${rows.length}건`,
        found.expense > 0 ? `지출 ${formatWon(found.expense)}` : null,
        found.income > 0 ? `수입 ${formatWon(found.income)}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : `이 달 거래 ${monthRows.length}건`;

  return (
    <>
      {/* 월 이동·요약은 좁은 열이 읽기 좋고, 거래 표는 열이 많아 넓게 쓴다. */}
      <div className="mx-auto w-full md:max-w-xl">
        <MonthNav month={month} period={period} hrefForMonth={(target) => historyHref(target, filters)} />
        <MonthSummary summary={summarize(monthRows)} />
        <HomeGlance month={month} glance={glance} />
      </div>
      <QuickAddRow categories={categories} today={today} month={month} settings={settings} />
      <HistoryFilterBar
        month={month}
        filters={filters}
        categories={categories}
        accounts={suggestions.accounts}
        routes={suggestions.fundRoutes}
        resultText={resultText}
      />
      {monthRows.length === 0 ? (
        <EmptyState
          title="이 달에는 거래가 없어요"
          description="위 입력 행이나 아래 + 버튼으로 거래를 등록해 보세요."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="조건에 맞는 거래가 없어요"
          description="필터를 바꾸거나 '필터 초기화'를 눌러 보세요."
        />
      ) : (
        <HistoryList rows={rows} columns={INPUT_COLUMNS} categories={categories} />
      )}

      {/* 계좌·자금행방 자동완성 목록. 입력 행과 줄 바로 수정이 함께 쓴다. */}
      <datalist id={ACCOUNT_LIST_ID}>
        {suggestions.accounts.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <datalist id={ROUTE_LIST_ID}>
        {suggestions.fundRoutes.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
    </>
  );
}

function HistorySkeleton() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col gap-4">
      <div className="h-10 animate-pulse rounded-xl bg-surface" />
      <div className="h-24 animate-pulse rounded-2xl bg-surface" />
      <div className="h-24 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
