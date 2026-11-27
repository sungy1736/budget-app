import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <div className="flex flex-col gap-1">
        <p className="font-medium">찾을 수 없는 페이지예요</p>
        <p className="text-sm text-muted">주소가 바뀌었거나 이미 삭제된 항목일 수 있어요.</p>
      </div>
      <Link
        href="/"
        className="rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        내역으로 돌아가기
      </Link>
    </section>
  );
}
