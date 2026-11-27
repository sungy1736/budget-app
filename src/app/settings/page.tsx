import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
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
        <EmptyState
          title="설정을 준비하고 있어요"
          description="카테고리 관리가 여기에 들어올 예정이에요."
        />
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
        <p className="truncate text-sm text-muted">{user.email}</p>
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="shrink-0 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          로그아웃
        </button>
      </form>
    </section>
  );
}
