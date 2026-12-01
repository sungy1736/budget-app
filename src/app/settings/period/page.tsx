import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { PeriodSettingsForm, type PeriodRowData } from "@/components/period-settings-form";
import { shiftMonth, todayInSeoul } from "@/lib/date";
import { currentPeriodKey, formatPeriodLabel, formatPeriodSub, getPeriod, periodBudget } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";

// 보여 줄 기간: 지난 2개, 지금, 앞으로 6개
const PAST_PERIODS = 2;
const FUTURE_PERIODS = 6;

export default function PeriodSettingsPage() {
  return (
    <Narrow>
      <PageHeader title="생활비 기간 설정" />
      <p className="mb-4 text-sm text-muted">
        <Link href="/settings" className="font-medium text-accent underline">
          ← 설정
        </Link>
      </p>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <PeriodSettingsContent />
      </Suspense>
    </Narrow>
  );
}

async function PeriodSettingsContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  await connection(); // 오늘 날짜는 요청 시점에만 알 수 있다.
  const settings = await getPeriodSettings(user.id);
  const currentKey = currentPeriodKey(settings, todayInSeoul());

  const rows: PeriodRowData[] = Array.from({ length: PAST_PERIODS + 1 + FUTURE_PERIODS }, (_, index) => {
    const key = shiftMonth(currentKey, index - PAST_PERIODS);
    const period = getPeriod(settings, key);
    return {
      key,
      label: formatPeriodLabel(period),
      sub: formatPeriodSub(period) ?? "",
      start: period.start,
      lastDate: period.lastDate,
      budget: periodBudget(settings, key),
      overridden: key in settings.overrides,
      current: key === currentKey,
    };
  });

  return <PeriodSettingsForm startDay={settings.startDay} budget={settings.livingBudget} rows={rows} />;
}
