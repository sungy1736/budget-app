-- 카테고리를 지우는 대신 숨길 수 있게 한다.
-- 숨긴 카테고리는 새 거래 입력 목록에서 빠지지만, 이미 있는 거래와 통계에는 그대로 남는다.

ALTER TABLE categories
  ADD COLUMN archived_at timestamptz;
