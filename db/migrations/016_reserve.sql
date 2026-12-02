-- 비상금: 시작 금액과 입금·출금 기록. 내역·생활비 합계와는 섞이지 않는 따로 둔 장부다.
-- 잔액 = 시작 금액 + 입금 합계 - 출금 합계

-- 사용자별 설정 한 줄: 처음 얼마로 시작했는지, 언제부터인지, 목표 금액(비워 둘 수 있음)
CREATE TABLE reserve_settings (
  user_id      text        PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  start_amount integer     NOT NULL DEFAULT 0 CHECK (start_amount >= 0),
  start_date   date        NOT NULL,
  goal         integer     CHECK (goal IS NULL OR goal > 0),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- 입금('in')·출금('out') 기록. 금액은 항상 양수이고 방향은 kind로 정한다.
CREATE TABLE reserve_entries (
  id          integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind        text        NOT NULL CHECK (kind IN ('in', 'out')),
  amount      integer     NOT NULL CHECK (amount > 0),
  occurred_on date        NOT NULL,
  memo        text        NOT NULL DEFAULT '' CHECK (char_length(memo) <= 60),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX reserve_entries_user_idx ON reserve_entries (user_id, occurred_on, id);
