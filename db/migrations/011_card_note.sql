-- 카드내역에 직접 적는 비고(메모)를 둔다.
-- label(분류)은 가맹점 이름으로 추측하거나 학습해서 자동으로 채우는 값이고, note는 사용자가 한 줄씩 직접 적는 값이다.
-- 기존 내역은 빈 값으로 남는다.

ALTER TABLE card_transactions
  ADD COLUMN note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 100);
