"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { todayInSeoul } from "@/lib/date";
import { isDemoMode } from "@/lib/demo";
import { deleteExpiredDemoUsers, demoLimitReached, fillDemoUser } from "@/lib/demo-account";

/** GitHub 로그인 화면으로 보낸다. 로그인이 끝나면 홈 화면으로 돌아온다. */
export async function signInWithGitHub() {
  const result = await getAuth().api.signInSocial({
    body: {
      provider: "github",
      callbackURL: "/",
      errorCallbackURL: "/login?error=signin",
    },
    headers: await headers(),
  });
  // redirect는 예외를 던져 흐름을 끊으므로 try/catch 밖에서 호출한다.
  redirect(result.url ?? "/login?error=signin");
}

/**
 * 데모로 둘러보기: 임시 사용자를 만들어 로그인하고 예시 데이터를 채운다.
 * 데모 모드가 아니면 아무것도 하지 않는다(실제 배포에서는 임시 사용자 생성이 로그인 설정에서도 막혀 있다).
 */
export async function signInAsDemo() {
  if (!isDemoMode()) redirect("/login");

  let failed: "demo" | "demo-limit" | null = null;
  try {
    await deleteExpiredDemoUsers();
    if (await demoLimitReached()) {
      failed = "demo-limit";
    } else {
      const result = await getAuth().api.signInAnonymous({ headers: await headers() });
      if (!result) throw new Error("임시 사용자를 만들지 못했어요.");
      await fillDemoUser(result.user.id, todayInSeoul());
    }
  } catch (error) {
    console.error("데모 시작 실패", error);
    failed = "demo";
  }
  redirect(failed ? `/login?error=${failed}` : "/");
}
