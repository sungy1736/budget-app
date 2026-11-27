-- 카테고리에 이모지 아이콘을 추가하고, 지출 카테고리를 실제로 쓰는 항목으로 교체한다.

ALTER TABLE categories
  ADD COLUMN icon text NOT NULL DEFAULT '' CHECK (char_length(icon) <= 8);

-- 새 지출 카테고리를 넣는다. 같은 이름이 이미 있으면 순서와 아이콘만 갱신한다.
INSERT INTO categories (name, type, sort_order, icon) VALUES
  ('저축&투자', 'expense', 1, '📈'),
  ('생활비',    'expense', 2, '💰'),
  ('경조사',    'expense', 3, '🔗'),
  ('기타',      'expense', 4, '🎸')
ON CONFLICT (type, name) DO UPDATE
  SET sort_order = EXCLUDED.sort_order,
      icon       = EXCLUDED.icon;

-- 예전 기본 지출 카테고리 중 거래가 없는 것은 삭제한다.
DELETE FROM categories c
 WHERE c.type = 'expense'
   AND c.name NOT IN ('저축&투자', '생활비', '경조사', '기타')
   AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = c.id);

-- 거래가 이미 연결돼 있어 남은 예전 카테고리는 목록 맨 뒤로 보낸다.
UPDATE categories
   SET sort_order = sort_order + 100
 WHERE type = 'expense'
   AND name NOT IN ('저축&투자', '생활비', '경조사', '기타');

-- 수입 카테고리 아이콘
UPDATE categories SET icon = '💼' WHERE type = 'income' AND name = '급여';
UPDATE categories SET icon = '💵' WHERE type = 'income' AND name = '부수입';
UPDATE categories SET icon = '🎁' WHERE type = 'income' AND name = '용돈';
UPDATE categories SET icon = '📦' WHERE type = 'income' AND name = '기타';
