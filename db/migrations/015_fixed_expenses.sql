-- 고정지출(매달 나가는 돈) 목록.
-- 계좌에서 빠지는 것(pay_method = 'account')은 기간마다 버튼으로 내역에 지출로 입력한다.
-- 카드로 나오는 것(pay_method = 'card')은 카드값 합계가 이미 내역에 들어가 있으므로 따로 입력하지 않고,
-- 카드내역에서 가맹점 이름에 keyword가 들어 있는 줄을 이 항목으로 알아보기만 한다.

CREATE TABLE fixed_expenses (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  name       text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  -- 예상(보통) 금액. 계좌 항목은 내역에 입력할 금액이다.
  amount     integer     NOT NULL CHECK (amount > 0),
  pay_method text        NOT NULL CHECK (pay_method IN ('account', 'card')),
  -- 계좌 항목은 지출 카테고리가 필요하고(앱에서 확인), 카드 항목은 비워 둘 수 있다.
  category_id integer    REFERENCES categories (id) ON DELETE RESTRICT,
  -- 계좌 항목: 내역의 '계좌' 칸에 적을 계좌 이름
  account    text        NOT NULL DEFAULT '' CHECK (char_length(account) <= 30),
  -- 계좌 항목: 나가는 날(1~31). 비우면 기간의 시작일
  pay_day    integer     CHECK (pay_day IS NULL OR pay_day BETWEEN 1 AND 31),
  -- 카드 항목: 카드사(kb, hyundai 등). 비우면 모든 카드사
  issuer     text        NOT NULL DEFAULT '' CHECK (char_length(issuer) <= 20),
  -- 카드 항목: 가맹점 이름에 이 글자가 들어 있으면 이 항목으로 본다(대소문자 구분 없음)
  keyword    text        NOT NULL DEFAULT '' CHECK (char_length(keyword) <= 50),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX fixed_expenses_user_idx ON fixed_expenses (user_id, pay_method, id);

-- 계좌 항목을 내역에 입력한 기록. 같은 기간에 같은 항목을 두 번 입력하지 않게 하고,
-- 내역에서 그 지출을 지우면 기록도 사라져 다시 '미입력'으로 보인다(ON DELETE CASCADE).
CREATE TABLE fixed_expense_postings (
  fixed_expense_id integer NOT NULL REFERENCES fixed_expenses (id) ON DELETE CASCADE,
  period_key       text    NOT NULL CHECK (period_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  transaction_id   integer NOT NULL UNIQUE REFERENCES transactions (id) ON DELETE CASCADE,
  PRIMARY KEY (fixed_expense_id, period_key)
);
