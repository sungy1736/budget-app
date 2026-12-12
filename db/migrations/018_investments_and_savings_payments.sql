-- 1) 적금 납입을 적금 화면에서 직접 입력하도록 바꾼다. 고정지출 연결은 더 쓰지 않는다.
--    납입은 계속 savings_payments(적금 ↔ 내역 지출)로 기록한다. 이미 기록된 납입은 그대로 남는다.
ALTER TABLE savings_accounts DROP COLUMN fixed_expense_id;

-- 2) 투자: ETF·주식(원화)과 달러 상품(달러보험 등). 현재가·환율은 직접 입력한다.
CREATE TABLE investments (
  id             integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  -- stock: ETF·주식(원화), usd: 달러로 납입하는 상품(달러보험 등)
  kind           text        NOT NULL CHECK (kind IN ('stock', 'usd')),
  name           text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  -- 증권사·보험사(비워도 됨)
  company        text        NOT NULL DEFAULT '' CHECK (char_length(company) <= 30),
  -- stock: 수량을 기록하면 true(평가금액 = 수량 × 현재가), 금액만 기록하면 false(평가금액을 직접 입력)
  track_units    boolean     NOT NULL DEFAULT true,
  -- stock(수량 기록): 현재가(원)
  current_price  bigint      CHECK (current_price IS NULL OR current_price > 0),
  -- stock(금액만 기록): 평가금액(원)
  current_value  bigint      CHECK (current_value IS NULL OR current_value >= 0),
  -- usd: 현재 환율(원/달러 × 100, 1,385.20원 = 138520)
  usd_rate_x100  integer     CHECK (usd_rate_x100 IS NULL OR usd_rate_x100 > 0),
  -- usd: 해지환급금(센트, $1,234.56 = 123456). 비워 두면 낸 달러 전체로 계산한다.
  surrender_cents bigint     CHECK (surrender_cents IS NULL OR surrender_cents >= 0),
  -- usd: 매달 내는 달러(센트). 납입 입력 칸에 미리 채운다.
  monthly_cents  bigint      CHECK (monthly_cents IS NULL OR monthly_cents > 0),
  -- 현재가·평가금액·환율을 마지막으로 입력한 날
  valued_on      date,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX investments_user_idx ON investments (user_id, id);

-- 매수·매도(stock)와 납입(usd) 기록.
-- 매수·납입은 내역(transactions)에도 지출 한 건으로 기록하고 transaction_id로 잇는다. 그 지출을 내역에서 지우면 이 기록도 사라진다.
-- 금액·날짜는 연결된 지출이 있으면 그 지출을 따른다(내역에서 고친 값이 그대로 반영된다).
CREATE TABLE investment_entries (
  id             integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  investment_id  integer     NOT NULL REFERENCES investments (id) ON DELETE CASCADE,
  user_id        text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  side           text        NOT NULL CHECK (side IN ('buy', 'sell')),
  traded_on      date        NOT NULL,
  -- 원화 금액: 매수 금액·매도 금액·달러 납입 때 실제로 빠져나간 원화
  amount         bigint      NOT NULL CHECK (amount > 0),
  -- stock(수량 기록): 수량(소수점 거래를 위해 소수 6자리까지)
  units          numeric(18, 6) CHECK (units IS NULL OR units > 0),
  -- usd: 납입한 달러(센트)
  usd_cents      bigint      CHECK (usd_cents IS NULL OR usd_cents > 0),
  transaction_id integer     UNIQUE REFERENCES transactions (id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX investment_entries_inv_idx ON investment_entries (investment_id, traded_on, id);
CREATE INDEX investment_entries_user_idx ON investment_entries (user_id);
