"use client";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <p className="font-medium">데이터를 불러오지 못했어요</p>
        <p className="text-sm text-muted">
          연결 상태를 확인한 뒤 다시 시도해 주세요.
        </p>
      </div>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        다시 시도
      </button>
    </section>
  );
}
