export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">가계부</h1>
        <p className="mt-1 text-sm text-zinc-500">
          세팅 확인용 화면입니다. 폰에서도 보이면 성공!
        </p>
      </header>

      <section className="rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-900">
        <p className="text-sm text-zinc-500">이번 달 지출</p>
        <p className="mt-1 text-3xl font-bold">0원</p>
      </section>

      <p className="mt-auto pt-6 text-center text-xs text-zinc-400">
        Next.js + TypeScript + Tailwind CSS
      </p>
    </main>
  );
}
