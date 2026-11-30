-- 생활비 화면에서 직접 입력하는 "실제로 쓴 내역".
-- 내역 화면에 입력한 생활비(카테고리 합계)가 한 달에 쓸 금액이고, 이 테이블은 그 금액에서 쓴 내역이다.
-- 거래(transactions)와 따로 두어, 내역의 합계·통계에 섞이지 않게 한다.

CREATE TABLE living_expenses (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  spent_on   date        NOT NULL,
  amount     integer     NOT NULL CHECK (amount > 0),
  memo       text        NOT NULL DEFAULT '' CHECK (char_length(memo) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 월 단위 목록 조회와 최신순 정렬에 쓴다.
CREATE INDEX living_expenses_user_date_idx ON living_expenses (user_id, spent_on DESC, id DESC);
