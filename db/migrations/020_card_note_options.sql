-- 카드내역 비고(카드를 쓴 사람)의 선택지를 사용자마다 설정에서 정한다(예전에는 코드에 고정된 목록).
-- 이름에 ' + '가 들어가면(예: 'A + B') 여러 사람이 나눠 쓴 비고로 보고, 비고별 합계에서 금액을 똑같이 나눈다.
CREATE TABLE card_note_options (
  user_id    text    NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  name       text    NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 20),
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, name)
);

-- 이미 카드내역에 적어 둔 비고를 그대로 선택지로 옮긴다(처음 쓴 순서대로).
INSERT INTO card_note_options (user_id, name, sort_order)
SELECT user_id, note, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY first_id)
  FROM (
    SELECT user_id, btrim(note) AS note, MIN(id) AS first_id
      FROM card_transactions
     WHERE char_length(btrim(note)) BETWEEN 1 AND 20
     GROUP BY user_id, btrim(note)
  ) AS used
ON CONFLICT DO NOTHING;
