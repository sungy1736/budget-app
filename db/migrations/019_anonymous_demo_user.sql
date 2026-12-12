-- 데모(체험) 계정: Better Auth의 anonymous 플러그인이 쓰는 칸.
-- 데모 배포(DEMO_MODE=true)에서 '데모로 둘러보기'를 누르면 임시 사용자를 isAnonymous = true로 만든다.
-- 실제 배포에서는 임시 사용자 생성을 막지만(로그인 설정의 가입 전 확인), 플러그인이 이 칸을 읽고 쓰므로 모든 DB에 둔다.
ALTER TABLE "user" ADD COLUMN "isAnonymous" boolean DEFAULT false;

-- 오래된 데모 계정을 정리할 때(만든 지 며칠 지난 임시 사용자 삭제) 쓴다.
CREATE INDEX "user_anonymous_created_idx" ON "user" ("createdAt") WHERE "isAnonymous";
