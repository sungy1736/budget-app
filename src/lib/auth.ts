import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { isAllowedEmail } from "@/lib/allowed-user";
import { getDb } from "@/lib/db";

const THIRTY_DAYS = 60 * 60 * 24 * 30;

function createAuth() {
  return betterAuth({
    database: getDb(),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID as string,
        clientSecret: process.env.GITHUB_CLIENT_SECRET as string,
      },
    },
    // 개인용 앱이라 한 번 로그인하면 30일 동안 유지한다.
    session: { expiresIn: THIRTY_DAYS },
    databaseHooks: {
      user: {
        create: {
          // 허용 목록에 없는 GitHub 계정은 사용자 행 자체를 만들지 못하게 막는다.
          before: async (user) => {
            if (!isAllowedEmail(user.email)) {
              throw new APIError("FORBIDDEN", {
                message: "허용되지 않은 계정이에요.",
              });
            }
          },
        },
      },
    },
    // 로그인 중 오류가 나면 로그인 화면으로 돌려보내 안내한다.
    onAPIError: { errorURL: "/login" },
    // 서버 액션에서 로그인·로그아웃 쿠키를 쓰려면 필요하다. 반드시 마지막 플러그인이어야 한다.
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;

// 개발 중 핫 리로드로 인스턴스가 여러 개 생기지 않도록 전역에 보관한다.
// 요청 시점에 만든다. 모듈을 불러오는 것만으로는 DB 연결 정보가 필요하지 않다.
const globalForAuth = globalThis as unknown as { betterAuth?: Auth };

export function getAuth(): Auth {
  return (globalForAuth.betterAuth ??= createAuth());
}
