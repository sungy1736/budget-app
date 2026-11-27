-- 카테고리와 거래 테이블을 만든다.
-- 금액은 원 단위 정수로 저장한다(소수점 오차를 피하기 위해).

CREATE TABLE categories (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       text        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 20),
  type       text        NOT NULL CHECK (type IN ('income', 'expense')),
  sort_order integer     NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type, name),
  -- 거래가 (카테고리, 유형) 쌍을 함께 참조할 수 있게 한다.
  UNIQUE (id, type)
);

CREATE TABLE transactions (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type        text        NOT NULL CHECK (type IN ('income', 'expense')),
  amount      integer     NOT NULL CHECK (amount > 0),
  category_id integer     NOT NULL,
  occurred_on date        NOT NULL,
  memo        text        NOT NULL DEFAULT '' CHECK (char_length(memo) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  -- 거래 유형과 카테고리 유형이 다르면 저장되지 않는다.
  -- 거래가 있는 카테고리는 지울 수 없다(삭제 정책은 카테고리 관리 단계에서 결정).
  FOREIGN KEY (category_id, type) REFERENCES categories (id, type) ON DELETE RESTRICT
);

-- 월 단위 목록 조회와 최신순 정렬에 쓴다.
CREATE INDEX transactions_occurred_on_idx ON transactions (occurred_on DESC, id DESC);
