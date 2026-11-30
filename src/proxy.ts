import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// 로그인 쿠키가 없으면 로그인 화면으로 보낸다.
// 쿠키가 "있는지"만 보는 가벼운 확인이라 보안 장치가 아니다(쿠키는 위조할 수 있다).
// 실제 검증은 데이터를 다루는 곳마다 requireUser()가 한다.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // 로그인 화면, 로그인 처리 경로, 정적 파일은 제외한다.
  // 홈 화면 추가용 앱 정보(manifest)와 아이콘은 브라우저가 로그인 쿠키 없이 읽으므로 반드시 제외한다.
  matcher: [
    "/((?!login|api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|apple-icon|icons/).*)",
  ],
};
