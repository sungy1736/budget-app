import { Suspense } from "react";
import { connection } from "next/server";
import { InvestManager } from "@/components/invest-manager";
import { MonthlySavingsTable } from "@/components/monthly-savings-table";
import { PageHeader } from "@/components/page-header";
import { SavingsTabs } from "@/components/savings-tabs";
import { todayInSeoul } from "@/lib/date";
import { listInvestments } from "@/lib/investments";
import { getPeriodSettings } from "@/lib/period-settings";
import { getMonthlySavings } from "@/lib/savings-monthly";
import { requireUser } from "@/lib/session";

export default function InvestPage() {
  return (
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-3xl">
      <PageHeader title="저축" />
      <SavingsTabs current="/invest" />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <InvestContent />
      </Suspense>
    </div>
  );
}

async function InvestContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();
  const [list, monthly] = await Promise.all([
    listInvestments(user.id),
    getMonthlySavings(user.id, await getPeriodSettings(user.id), today),
  ]);
  return <InvestManager list={list} today={today} monthly={<MonthlySavingsTable rows={monthly} />} />;
}
