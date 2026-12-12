import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { ReserveManager } from "@/components/reserve-manager";
import { SavingsTabs } from "@/components/savings-tabs";
import { todayInSeoul } from "@/lib/date";
import { getReserve } from "@/lib/reserve";
import { requireUser } from "@/lib/session";

export default function ReservePage() {
  return (
    // 기록 표(구분·내용·금액·잔액·날짜)가 옆으로 스크롤되지 않도록 다른 좁은 화면(max-w-xl)보다 넓게 쓴다.
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-3xl">
      <PageHeader title="저축" />
      <SavingsTabs current="/reserve" />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <ReserveContent />
      </Suspense>
    </div>
  );
}

async function ReserveContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const today = todayInSeoul();
  const data = await getReserve(user.id);
  return (
    <ReserveManager
      settings={data?.settings ?? null}
      summary={data?.summary ?? null}
      entries={data?.entries ?? []}
      entryCount={data?.entryCount ?? 0}
      today={today}
    />
  );
}
