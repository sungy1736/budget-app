// 데모(체험) 모드. 채용담당자 등 처음 보는 사람이 로그인 없이 둘러볼 수 있게 한다.
// 데모 전용 배포·DB에서만 환경변수 DEMO_MODE=true로 켠다. 실제 데이터가 있는 DB에서는 절대 켜지 않는다.
//
// 켜지면:
// - 로그인 화면에 '데모로 둘러보기'만 보인다(GitHub 로그인은 숨김).
// - 누를 때마다 임시 사용자(isAnonymous)를 만들고 가짜 데이터를 채운다. 방문자끼리 데이터가 섞이지 않는다.
// - 만든 지 DEMO_TTL_DAYS일이 지난 임시 사용자는 다음 데모 시작 때 데이터와 함께 지운다.
// - 모든 사용자가 함께 쓰는 카테고리는 바꿀 수 없다.

/** 데모 모드인지(서버에서만 의미가 있다) */
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true";
}

/** 임시 사용자를 남겨 두는 기간(일) */
export const DEMO_TTL_DAYS = 3;

/** 한 시간에 만들 수 있는 임시 사용자 수(누군가 버튼을 계속 눌러 DB가 커지는 것을 막는다) */
export const DEMO_HOURLY_LIMIT = 60;

export const DEMO_BLOCKED_MESSAGE = "데모에서는 카테고리를 바꿀 수 없어요. 다른 방문자와 함께 쓰는 목록이에요.";
