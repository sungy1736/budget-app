import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { MonthlySavingsTable } from "@/components/monthly-savings-table";
import { SavingsManager } from "@/components/savings-manager";
import { SavingsTabs } from "@/components/savings-tabs";
import { todayInSeoul } from "@/lib/date";
import { getPeriodSettings } from "@/lib/period-settings";
import { listSavings } from "@/lib/savings";
import { getMonthlySavings } from "@/lib/savings-monthly";
import { requireUser } from "@/lib/session";

export default function SavingsPage() {
  return (
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-3xl">
      <PageHeader title="저축" />
      <SavingsTabs current="/savings" />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <SavingsContent />
      </Suspense>
    </div>
  );
}

async function SavingsContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();
  const [list, monthly] = await Promise.all([
    listSavings(user.id, today),
    getMonthlySavings(user.id, await getPeriodSettings(user.id), today),
  ]);
  return <SavingsManager list={list} today={today} monthly={<MonthlySavingsTable rows={monthly} />} />;
}
