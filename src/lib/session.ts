import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAllowedEmail } from "@/lib/allowed-user";
import { getAuth } from "@/lib/auth";
import { isDemoMode } from "@/lib/demo";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  /** 데모 모드의 임시 사용자 */
  isDemo: boolean;
};

/**
 * 지금 로그인한 사용자. 로그인하지 않았거나 허용 목록에 없으면 null.
 * 같은 요청 안에서는 한 번만 확인한다(cache).
 *
 * 쿠키를 읽기 때문에 요청 시점에만 호출할 수 있다. 화면에서는 <Suspense> 안에서 쓴다.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // 요청 정보를 먼저 읽는다. 빌드(미리 그리기) 중에는 여기서 멈추므로 DB 설정을 읽기 전에 끝난다.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  // 허용 목록은 가입 때뿐 아니라 요청마다 다시 확인한다(목록에서 뺀 계정을 바로 막기 위해).
  // 데모 모드에서는 임시 사용자도 받는다. 데모 모드가 꺼진 배포에서는 임시 사용자 세션이 있어도 들어오지 못한다.
  const isDemo = isDemoMode() && session.user.isAnonymous === true;
  if (!isDemo && !isAllowedEmail(session.user.email)) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    isDemo,
  };
});

/**
 * 로그인한 사용자를 돌려주고, 아니면 로그인 화면으로 보낸다.
 * 데이터를 읽거나 바꾸는 모든 곳(페이지, 서버 액션)의 맨 앞에서 호출한다.
 * 화면 숨김이나 proxy 검사는 보안이 아니므로, 이 확인이 데이터 보호의 기준이다.
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
