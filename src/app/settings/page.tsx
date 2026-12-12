import Link from "next/link";
import { Suspense } from "react";
import { ExportData } from "@/components/export-data";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { DEMO_TTL_DAYS } from "@/lib/demo";
import { requireUser } from "@/lib/session";
import { signOut } from "./actions";

export default function SettingsPage() {
  return (
    <Narrow>
      <PageHeader title="설정" />
      <div className="flex flex-1 flex-col gap-6">
        <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-surface" />}>
          <AccountSection />
        </Suspense>
        <Link
          href="/settings/categories"
          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span>
            <span className="block font-semibold">카테고리 관리</span>
            <span className="block text-sm text-muted">
              추가·이름 수정·순서 변경·삭제(숨기기)
            </span>
          </span>
          <span aria-hidden="true" className="text-muted">
            →
          </span>
        </Link>
        <Link
          href="/settings/period"
          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span>
            <span className="block font-semibold">생활비 기간 설정</span>
            <span className="block text-sm text-muted">
              월 시작일(급여일)과 한 달 생활비를 정하면 내역·생활비·카드가 그 기간으로 보여요
            </span>
          </span>
          <span aria-hidden="true" className="text-muted">
            →
          </span>
        </Link>
        <Link
          href="/settings/fixed"
          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span>
            <span className="block font-semibold">고정지출</span>
            <span className="block text-sm text-muted">
              매달 나가는 돈(계좌 출금·카드 결제)을 등록하고 이번 기간 입력 여부를 확인해요
            </span>
          </span>
          <span aria-hidden="true" className="text-muted">
            →
          </span>
        </Link>
        <Link
          href="/settings/card-notes"
          className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span>
            <span className="block font-semibold">카드 비고</span>
            <span className="block text-sm text-muted">카드내역에서 누가 썼는지 고를 이름을 정해요</span>
          </span>
          <span aria-hidden="true" className="text-muted">
            →
          </span>
        </Link>
        <ExportData />
      </div>
    </Narrow>
  );
}

async function AccountSection() {
  const user = await requireUser();

  return (
    <section className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">로그인한 계정</p>
        <p className="truncate font-semibold">{user.name}</p>
        <p className="truncate text-sm text-muted">
          {user.isDemo ? `데모용 임시 계정이에요. ${DEMO_TTL_DAYS}일 뒤 자동으로 지워져요.` : user.email}
        </p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="shrink-0 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {user.isDemo ? "데모 끝내기" : "로그아웃"}
        </button>
      </form>
    </section>
  );
}
