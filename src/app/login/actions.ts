"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

/** GitHub 로그인 화면으로 보낸다. 로그인이 끝나면 내역 화면으로 돌아온다. */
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
