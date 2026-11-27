-- 기본 카테고리를 넣는다. 사용자가 이후에 추가·수정·삭제할 수 있다.

INSERT INTO categories (name, type, sort_order) VALUES
  ('식비',       'expense',  1),
  ('카페/간식',  'expense',  2),
  ('교통',       'expense',  3),
  ('주거/통신',  'expense',  4),
  ('생활',       'expense',  5),
  ('의료/건강',  'expense',  6),
  ('문화/여가',  'expense',  7),
  ('쇼핑',       'expense',  8),
  ('경조사',     'expense',  9),
  ('기타',       'expense', 10),
  ('급여',       'income',   1),
  ('부수입',     'income',   2),
  ('용돈',       'income',   3),
  ('기타',       'income',   4);
