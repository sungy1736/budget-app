import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

// 로그인 요청(GitHub로 보내기, 돌아오는 주소 처리, 로그아웃 등)을 처리하는 Better Auth 경로.
// 인스턴스는 요청이 들어올 때 만든다.
export function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
