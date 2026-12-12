import "server-only";
import type { PoolClient } from "pg";
import type { TransactionKind } from "@/lib/transaction-input";

// 적금 납입·투자 매수·달러 납입을 각 화면에서 입력할 때 내역(transactions)에도 지출 한 건을 함께 만든다.
// 연결 테이블(savings_payments, investment_entries)이 transaction_id로 그 지출을 가리키고,
// 내역에서 그 지출을 지우면 연결된 기록도 함께 사라진다(ON DELETE CASCADE).
// 호출하는 쪽이 같은 DB 트랜잭션 안에서 부른다.

/** 연동 지출이 들어가는 카테고리. 없으면 새로 만든다(숨겨 둔 경우에도 그 카테고리를 쓴다). */
export const LINKED_CATEGORY_NAME = "저축&투자";
const LINKED_CATEGORY_ICON = "📈";

async function linkedCategoryId(client: PoolClient): Promise<number> {
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO categories (type, name, icon, sort_order)
     VALUES ('expense', $1, $2,
             COALESCE((SELECT max(sort_order) FROM categories WHERE type = 'expense'), 0) + 1)
     ON CONFLICT (type, name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [LINKED_CATEGORY_NAME, LINKED_CATEGORY_ICON],
  );
  return rows[0].id;
}

export type LinkedExpense = {
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  memo: string;
  kind: TransactionKind | null;
};

/** 내역에 지출을 만들고 그 id를 돌려준다. */
export async function createLinkedExpense(client: PoolClient, userId: string, expense: LinkedExpense): Promise<number> {
  const categoryId = await linkedCategoryId(client);
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO transactions
       (user_id, type, amount, category_id, occurred_on, memo, kind, account, fund_route)
     VALUES ($1, 'expense', $2, $3, $4, $5, $6, '', '')
     RETURNING id`,
    [userId, expense.amount, categoryId, expense.date, expense.memo.slice(0, 200), expense.kind],
  );
  return rows[0].id;
}

/** 연결된 지출의 금액·날짜를 고친다(카테고리·메모 등 내역에서 고친 다른 값은 그대로 둔다). */
export async function updateLinkedExpense(
  client: PoolClient,
  userId: string,
  transactionId: number,
  amount: number,
  date: string,
): Promise<void> {
  await client.query(
    `UPDATE transactions SET amount = $1, occurred_on = $2, updated_at = now()
      WHERE id = $3 AND user_id = $4`,
    [amount, date, transactionId, userId],
  );
}

/** 연결된 지출을 지운다. 연결 테이블의 기록도 CASCADE로 함께 사라진다. */
export async function deleteLinkedExpense(client: PoolClient, userId: string, transactionId: number): Promise<void> {
  await client.query("DELETE FROM transactions WHERE id = $1 AND user_id = $2", [transactionId, userId]);
}
