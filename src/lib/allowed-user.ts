/**
 * 로그인을 허용하는 이메일인지 확인한다.
 * 허용 목록은 환경변수 ALLOWED_EMAILS(쉼표로 구분)에 둔다. 비어 있으면 아무도 허용하지 않는다.
 * (개인용 앱이라 GitHub 계정의 대표 이메일 한두 개만 적어 둔다.)
 */
export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
