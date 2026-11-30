-- 카드내역을 '청구월' 기준으로 묶는다.
-- 카드사 명세서는 이용일이 두 달에 걸쳐 있다(예: 이용 10/12~11/11, 청구 11/25). 11월에 청구되는 내역은
-- 10월에 쓴 것도 11월 내역으로 보여야 하므로, 이용일(used_on)과 별도로 청구월을 저장한다.
-- 형식은 "YYYY-MM"이다.

ALTER TABLE card_transactions ADD COLUMN billing_month text;

-- 이미 저장된 내역: 같은 업로드로 한꺼번에 들어온 줄(같은 사용자·카드사·저장 시각)을 한 명세서로 보고,
-- 그 명세서에서 가장 늦은 이용일의 달을 청구월로 삼는다(카드사 명세서는 보통 이용 마감일이 속한 달에 청구된다).
UPDATE card_transactions AS t
   SET billing_month = to_char(b.last_used_on, 'YYYY-MM')
  FROM (
    SELECT user_id, issuer, created_at, MAX(used_on) AS last_used_on
      FROM card_transactions
     GROUP BY user_id, issuer, created_at
  ) AS b
 WHERE t.user_id = b.user_id AND t.issuer = b.issuer AND t.created_at = b.created_at;

ALTER TABLE card_transactions
  ALTER COLUMN billing_month SET NOT NULL,
  ADD CONSTRAINT card_transactions_billing_month_format
    CHECK (billing_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- 월 단위 목록 조회(청구월 기준)에 쓴다.
CREATE INDEX card_transactions_user_billing_idx
  ON card_transactions (user_id, billing_month, used_on DESC, id DESC);
