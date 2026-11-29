import "server-only";
import { getDb } from "@/lib/db";
import { monthRange } from "@/lib/date";
import type { TransactionKind, TransactionType } from "@/lib/transaction-input";

export type Category = {
  id: number;
  name: string;
  type: TransactionType;
  /** 이모지 아이콘. 없으면 빈 문자열 */
  icon: string;
  /** 숨긴 카테고리. 새 거래 입력 목록에서는 빠지지만 기존 거래에는 남는다. */
  archived: boolean;
};

export type TransactionRow = {
  id: number;
  type: TransactionType;
  amount: number;
  /** "YYYY-MM-DD" */
  occurredOn: string;
  memo: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  kind: TransactionKind | null;
  account: string;
  fundRoute: string;
};

export type TransactionDetail = {
  id: number;
  type: TransactionType;
  amount: number;
  categoryId: number;
  /** "YYYY-MM-DD" */
  occurredOn: string;
  memo: string;
  kind: TransactionKind | null;
  account: string;
  fundRoute: string;
};

/** 입력 칸 자동완성에 쓰는, 이전에 입력한 값 목록 */
export type Suggestions = {
  accounts: string[];
  fundRoutes: string[];
};

// 이 파일의 거래 조회는 모두 userId를 받아 user_id 조건과 함께 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

/** 내 거래 한 건. 없거나 다른 사용자의 거래면 null. */
export async function getTransaction(
  id: number,
  userId: string,
): Promise<TransactionDetail | null> {
  const { rows } = await getDb().query<TransactionDetail>(
    `SELECT id,
            type,
            amount,
            category_id AS "categoryId",
            occurred_on::text AS "occurredOn",
            memo,
            kind,
            account,
            fund_route AS "fundRoute"
       FROM transactions
      WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return rows[0] ?? null;
}

export async function listCategories(): Promise<Category[]> {
  const { rows } = await getDb().query<Category>(
    `SELECT id, name, type, icon, archived_at IS NOT NULL AS archived
       FROM categories
      ORDER BY type, sort_order, id`,
  );
  return rows;
}

/** 이전에 입력한 계좌·자금행방을 자주 쓴 순서로 가져온다. */
export async function listSuggestions(userId: string): Promise<Suggestions> {
  const [accounts, fundRoutes] = await Promise.all([
    getDb().query<{ value: string }>(
      `SELECT account AS value
         FROM transactions
        WHERE user_id = $1 AND account <> ''
        GROUP BY account
        ORDER BY count(*) DESC, account
        LIMIT 30`,
      [userId],
    ),
    getDb().query<{ value: string }>(
      `SELECT fund_route AS value
         FROM transactions
        WHERE user_id = $1 AND fund_route <> ''
        GROUP BY fund_route
        ORDER BY count(*) DESC, fund_route
        LIMIT 30`,
      [userId],
    ),
  ]);
  return {
    accounts: accounts.rows.map((row) => row.value),
    fundRoutes: fundRoutes.rows.map((row) => row.value),
  };
}

// 목록 조회가 공통으로 쓰는 SELECT. date 컬럼을 문자열로 받아 시간대 변환으로 하루가 밀리는 일을 막는다.
const ROW_SELECT = `
  SELECT t.id,
         t.type,
         t.amount,
         t.occurred_on::text AS "occurredOn",
         t.memo,
         t.category_id AS "categoryId",
         c.name AS "categoryName",
         c.icon AS "categoryIcon",
         t.kind,
         t.account,
         t.fund_route AS "fundRoute"
    FROM transactions t
    JOIN categories c ON c.id = t.category_id`;

/** 해당 월(YYYY-MM)의 거래를 최신 날짜 순으로 가져온다. */
export async function listTransactionsByMonth(
  month: string,
  userId: string,
): Promise<TransactionRow[]> {
  const { start, end } = monthRange(month);
  const { rows } = await getDb().query<TransactionRow>(
    `${ROW_SELECT}
      WHERE t.user_id = $1 AND t.occurred_on >= $2 AND t.occurred_on < $3
      ORDER BY t.occurred_on DESC, t.id DESC`,
    [userId, start, end],
  );
  return rows;
}

// 기간을 가리지 않는 보기에서 한 번에 읽어 오는 최대 건수. 개인 가계부 규모를 넘으면 페이지 나누기가 필요하다.
const ALL_ROWS_LIMIT = 2000;

/** 전체 기간의 거래를 최신 날짜 순으로 가져온다. kind를 주면 그 구분만 가져온다. */
export async function listAllTransactions(
  userId: string,
  options: { kind?: TransactionKind } = {},
): Promise<TransactionRow[]> {
  const { rows } = await getDb().query<TransactionRow>(
    `${ROW_SELECT}
      WHERE t.user_id = $1 AND ($2::text IS NULL OR t.kind = $2)
      ORDER BY t.occurred_on DESC, t.id DESC
      LIMIT ${ALL_ROWS_LIMIT}`,
    [userId, options.kind ?? null],
  );
  return rows;
}
