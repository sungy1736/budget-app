-- 거래에 구분(고정/변동), 계좌, 자금행방(자금 이동 경로, 예: "기업 > 신한")을 추가한다.
-- 세 값 모두 선택 입력이다. 구분은 없으면 NULL, 계좌·자금행방은 없으면 빈 문자열이다.
-- 계좌·자금행방은 자유 입력이며, 화면에서는 이전에 쓴 값을 자동완성으로 제안한다.

ALTER TABLE transactions
  ADD COLUMN kind       text CHECK (kind IN ('fixed', 'variable')),
  ADD COLUMN account    text NOT NULL DEFAULT '' CHECK (char_length(account) <= 30),
  ADD COLUMN fund_route text NOT NULL DEFAULT '' CHECK (char_length(fund_route) <= 50);
