-- 가계부 기간 설정. 급여일 기준처럼 매달 1일이 아닌 날부터 한 달을 세고 싶을 때 쓴다.
-- 기간의 이름(period_key)은 시작하는 달이다(예: 2026-11 = 11/25 ~ 12/24).
-- 설정이 없으면 시작일 1일, 생활비 미설정이라 지금까지와 똑같이 달력 월로 동작한다.

-- 사용자별 기본값: 모든 기간의 시작일과 한 달 생활비
CREATE TABLE period_settings (
  user_id       text        PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  -- 28일까지만 허용한다(짧은 달에도 같은 날짜가 항상 있도록).
  start_day     integer     NOT NULL DEFAULT 1 CHECK (start_day BETWEEN 1 AND 28),
  -- 비어 있으면(NULL) 내역에 '생활비' 카테고리로 입력한 금액의 합계를 한 달 생활비로 쓴다.
  living_budget integer     CHECK (living_budget IS NULL OR living_budget >= 0),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- 달별 예외: 급여가 당겨지는 달의 시작일이나 그 달만 다른 생활비
CREATE TABLE period_overrides (
  user_id       text    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  period_key    text    NOT NULL CHECK (period_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  -- 비어 있으면 기본 시작일을 쓴다.
  start_date    date,
  -- 비어 있으면 기본 한 달 생활비를 쓴다.
  living_budget integer CHECK (living_budget IS NULL OR living_budget >= 0),
  PRIMARY KEY (user_id, period_key)
);
