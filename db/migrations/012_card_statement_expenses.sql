-- 카드 명세서를 내역(transactions)에 지출 한 건으로도 등록할 때, 그 연결을 기억한다.
-- 카드사·청구월마다 지출 한 건(그 달 카드값 합계)을 두고, 카드내역이 바뀌면 그 금액을 다시 계산해 맞춘다.
-- 내역 화면에서 그 지출을 지우면 연결도 함께 사라진다(ON DELETE CASCADE).

CREATE TABLE card_statement_expenses (
  user_id        text    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  issuer         text    NOT NULL CHECK (char_length(issuer) BETWEEN 1 AND 20),
  billing_month  text    NOT NULL CHECK (billing_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  transaction_id integer NOT NULL UNIQUE REFERENCES transactions (id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, issuer, billing_month)
);
