import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DEMO_TTL_DAYS, isDemoMode } from "@/lib/demo";
import { getSessionUser } from "@/lib/session";
import { signInAsDemo, signInWithGitHub } from "./actions";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={null}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  // 이미 로그인했다면 내역 화면으로 보낸다.
  if (await getSessionUser()) redirect("/");

  const { error } = await searchParams;
  const demo = isDemoMode();
  const errorMessage =
    error === "demo-limit"
      ? "지금 데모 방문자가 많아요. 잠시 후 다시 시도해 주세요."
      : error === "demo"
        ? "데모를 준비하지 못했어요. 잠시 후 다시 시도해 주세요."
        : error
          ? "로그인하지 못했어요. 허용된 GitHub 계정인지 확인한 뒤 다시 시도해 주세요."
          : null;

  return (
    <section className="mx-auto flex w-full flex-1 flex-col items-center justify-center gap-8 text-center md:max-w-sm">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">가계부</h1>
        <p className="text-sm text-muted">
          {demo
            ? "월급·생활비·카드값·적금·투자를 한곳에서 관리하는 개인 가계부의 데모예요."
            : "직접 쓰는 가계부예요. 허용된 계정만 사용할 수 있어요."}
        </p>
      </div>

      {errorMessage && (
        <p role="alert" className="text-sm font-medium text-expense">
          {errorMessage}
        </p>
      )}

      {demo ? (
        <form action={signInAsDemo} className="flex w-full flex-col gap-3">
          <button
            type="submit"
            className="w-full rounded-xl bg-accent py-3.5 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            데모로 둘러보기
          </button>
          <p className="text-xs text-muted">
            로그인 없이 예시 데이터가 담긴 나만의 임시 계정이 만들어져요. 마음껏 입력·삭제해 보세요. 다른 방문자와 섞이지 않고, {DEMO_TTL_DAYS}일 뒤 자동으로 지워져요.
          </p>
        </form>
      ) : (
      <form action={signInWithGitHub} className="w-full">
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground py-3.5 text-base font-semibold text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5">
            <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
          </svg>
          GitHub로 로그인
        </button>
      </form>
      )}
    </section>
  );
}
