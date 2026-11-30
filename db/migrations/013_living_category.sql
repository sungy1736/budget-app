-- 생활비 사용 내역에 카테고리를 붙인다. 카테고리는 설정 > 카테고리에서 관리하는 지출 카테고리를 그대로 쓴다.
-- 이미 입력한 내역은 카테고리가 비어 있고(NULL), 화면에서 '미분류'로 보인다. 수정할 때 카테고리를 고르면 채워진다.
-- 카테고리를 쓰고 있으면 지울 수 없다(RESTRICT). 설정에서는 지우는 대신 숨기게 된다.

ALTER TABLE living_expenses
  ADD COLUMN category_id integer REFERENCES categories (id) ON DELETE RESTRICT;

CREATE INDEX living_expenses_category_idx ON living_expenses (category_id);
