-- 적금: 적금마다 월 납입액·이율·가입일·기간을 두고, 납입 기록과 만기 예상 수령액을 보여 준다.
-- 납입은 따로 입력하지 않는다. 고정지출(계좌 출금) 항목과 연결해 두면, 고정지출을 내역에 입력할 때
-- 그 지출이 이 적금의 납입으로도 기록된다(savings_payments).

CREATE TABLE savings_accounts (
  id               integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id          text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  name             text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  bank             text        NOT NULL DEFAULT '' CHECK (char_length(bank) <= 30),
  monthly_amount   integer     NOT NULL CHECK (monthly_amount > 0),
  -- 연 이율을 0.01% 단위 정수로 둔다(4.5% = 450). 소수 오차를 피하기 위해서다.
  rate_bp          integer     NOT NULL DEFAULT 0 CHECK (rate_bp BETWEEN 0 AND 10000),
  -- 이자 과세: 일반(15.4%), 세금우대(9.5%), 비과세(0%)
  tax_type         text        NOT NULL DEFAULT 'normal' CHECK (tax_type IN ('normal', 'preferential', 'free')),
  start_date       date        NOT NULL,
  -- 가입 기간(개월). 만기일은 가입일에서 이만큼 지난 날이다.
  months           integer     NOT NULL CHECK (months BETWEEN 1 AND 120),
  -- 앱에서 기록하기 전에 이미 낸 회차(매달 monthly_amount를 냈다고 본다)
  prior_count      integer     NOT NULL DEFAULT 0 CHECK (prior_count >= 0),
  -- 연결한 고정지출(계좌 출금). 고정지출을 지워도 적금과 납입 기록은 남는다.
  fixed_expense_id integer     UNIQUE REFERENCES fixed_expenses (id) ON DELETE SET NULL,
  -- 만기 수령·중도 해지로 끝난 날. 비어 있으면 진행 중이다.
  closed_on        date,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (prior_count <= months)
);

CREATE INDEX savings_accounts_user_idx ON savings_accounts (user_id, id);

-- 적금 납입 기록: 내역(transactions)의 지출 한 건 = 납입 한 회. 금액·날짜는 그 지출을 따른다.
-- 내역에서 그 지출을 지우면 납입 기록도 사라진다(CASCADE). 고정지출 항목을 지워도 남는다(transactions만 참조).
CREATE TABLE savings_payments (
  savings_id     integer NOT NULL REFERENCES savings_accounts (id) ON DELETE CASCADE,
  transaction_id integer NOT NULL UNIQUE REFERENCES transactions (id) ON DELETE CASCADE,
  PRIMARY KEY (savings_id, transaction_id)
);
