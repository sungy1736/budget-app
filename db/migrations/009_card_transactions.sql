-- 카드내역 화면: 카드사 엑셀을 읽어 저장한 카드 사용 내역.
-- 엑셀 파일 자체는 저장하지 않는다(브라우저에서 읽고 버린다). 거래(transactions)와 따로 두어 내역·생활비 합계에 섞이지 않게 한다.

CREATE TABLE card_transactions (
  id         integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    text        NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  -- 카드사 구분(예: kb). 같은 날짜·가맹점·금액이 다른 카드사에 있어도 중복으로 보지 않기 위해 둔다.
  issuer     text        NOT NULL CHECK (char_length(issuer) BETWEEN 1 AND 20),
  used_on    date        NOT NULL,
  merchant   text        NOT NULL CHECK (char_length(merchant) BETWEEN 1 AND 100),
  -- 취소·환불은 음수로 들어올 수 있다. 0원은 의미가 없어 막는다.
  amount     integer     NOT NULL CHECK (amount <> 0),
  -- 카드사 파일의 구분(일시불, 할부, 연회비 등)을 그대로 둔다.
  kind       text        NOT NULL DEFAULT '' CHECK (char_length(kind) <= 30),
  -- 사용자가 붙이는 분류(예: 배달, 쇼핑). 비어 있으면 미분류.
  label      text        NOT NULL DEFAULT '' CHECK (char_length(label) <= 20),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 월 단위 목록 조회와 중복 확인(날짜 범위 조회)에 쓴다.
CREATE INDEX card_transactions_user_date_idx ON card_transactions (user_id, used_on DESC, id DESC);

-- 가맹점별로 기억해 두는 분류. 한 번 정해 두면 다음 업로드부터 자동으로 붙는다.
CREATE TABLE card_label_rules (
  user_id  text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  merchant text NOT NULL CHECK (char_length(merchant) BETWEEN 1 AND 100),
  label    text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 20),
  PRIMARY KEY (user_id, merchant)
);
