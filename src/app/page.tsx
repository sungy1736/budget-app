import { Suspense } from "react";
import { connection } from "next/server";
import { EmptyState } from "@/components/empty-state";
import { MonthNav } from "@/components/month-nav";
import { MonthSummary } from "@/components/month-summary";
import { PageHeader } from "@/components/page-header";
import { QuickAddRow } from "@/components/quick-add-row";
import { ACCOUNT_LIST_ID, ROUTE_LIST_ID } from "@/components/row-input-cells";
import { HistoryGroups } from "@/components/transaction-list";
import {
  INPUT_COLUMNS,
  MANAGE_COLUMNS,
} from "@/components/transaction-table-columns";
import { ViewTabs } from "@/components/view-tabs";
import { isMonth, todayInSeoul } from "@/lib/date";
import { requireUser } from "@/lib/session";
import {
  isMonthScoped,
  parseView,
  type GroupBy,
  type HistoryView,
} from "@/lib/history-view";
import { summarize } from "@/lib/summary";
import {
  listAllTransactions,
  listCategories,
  listSuggestions,
  listTransactionsByMonth,
} from "@/lib/transactions";

// 보기마다 묶는 기준과 열 순서가 다르다.
const VIEW_LAYOUT: Record<HistoryView, { groupBy: GroupBy; columns: typeof INPUT_COLUMNS }> = {
  input: { groupBy: "route", columns: INPUT_COLUMNS },
  month: { groupBy: "month", columns: MANAGE_COLUMNS },
  category: { groupBy: "category", columns: MANAGE_COLUMNS },
  all: { groupBy: "none", columns: MANAGE_COLUMNS },
  fixed: { groupBy: "month", columns: MANAGE_COLUMNS },
};

const EMPTY_MESSAGES: Record<HistoryView, { title: string; description: string }> = {
  input: {
    title: "이 달에는 거래가 없어요",
    description: "아래 + 버튼으로 거래를 등록해 보세요.",
  },
  month: { title: "거래가 없어요", description: "거래를 등록하면 월별로 모아 보여 줘요." },
  category: {
    title: "이 달에는 거래가 없어요",
    description: "거래를 등록하면 카테고리별로 모아 보여 줘요.",
  },
  all: { title: "거래가 없어요", description: "거래를 등록하면 전체 기간이 여기에 보여요." },
  fixed: {
    title: "고정 거래가 없어요",
    description: "거래의 구분을 '고정'으로 하면 여기에 모여요.",
  },
};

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
  const { month: requestedMonth, view: requestedView } = await searchParams;
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();

  // 알 수 없는 view는 입력 보기로, 없거나 형식이 틀린 month는 이번 달로 돌린다.
  const view = parseView(requestedView);
  const month = isMonth(requestedMonth) ? requestedMonth : today.slice(0, 7);
  const monthScoped = isMonthScoped(view);

  // 카테고리·자동완성 목록은 표의 줄 바로 수정과 입력 행이 모든 보기에서 쓴다.
  const [rows, categories, suggestions] = await Promise.all([
    monthScoped
      ? listTransactionsByMonth(month, user.id)
      : listAllTransactions(user.id, view === "fixed" ? { kind: "fixed" } : {}),
    listCategories(),
    listSuggestions(user.id),
  ]);
  const { groupBy, columns } = VIEW_LAYOUT[view];
  const empty = EMPTY_MESSAGES[view];

  return (
    <>
      <ViewTabs view={view} month={month} />
      {monthScoped && (
        // 월 이동·요약은 좁은 열이 읽기 좋고, 거래 표는 열이 많아 넓게 쓴다.
        <div className="mx-auto w-full md:max-w-xl">
          <MonthNav month={month} view={view} />
          <MonthSummary summary={summarize(rows)} />
        </div>
      )}
      {view === "input" && (
        <QuickAddRow categories={categories} today={today} month={month} />
      )}
      {rows.length === 0 ? (
        <EmptyState title={empty.title} description={empty.description} />
      ) : (
        <HistoryGroups
          rows={rows}
          groupBy={groupBy}
          columns={columns}
          categories={categories}
        />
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
