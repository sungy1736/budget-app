-- 거래를 사용자별로 분리한다. 모든 거래 조회·수정·삭제는 user_id 조건과 함께 실행한다.
--
-- 로그인을 붙이기 전에 만든 기존 거래는 user_id가 비어 있어(NULL) 어느 사용자에게도 보이지 않는다.
-- 내 계정으로 처음 로그인한 뒤 `npm run db:claim`으로 그 거래를 내 계정에 연결할 수 있다.
-- 카테고리는 아직 모든 사용자가 같이 쓴다(카테고리 관리 단계에서 사용자별로 나눌지 정한다).

ALTER TABLE transactions
  ADD COLUMN user_id text REFERENCES "user" ("id") ON DELETE CASCADE;

-- 조회가 항상 user_id로 시작하므로 날짜 정렬 인덱스를 user_id 기준으로 바꾼다.
DROP INDEX transactions_occurred_on_idx;
CREATE INDEX transactions_user_date_idx
  ON transactions (user_id, occurred_on DESC, id DESC);
