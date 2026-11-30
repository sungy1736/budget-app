import "server-only";
import type { PoolClient } from "pg";
import { issuerCardName } from "@/lib/card-issuers";
import { MAX_AMOUNT } from "@/lib/transaction-input";

// 카드 명세서의 한 달 합계를 내역(transactions)에 지출 한 건으로 맞춘다.
// 카드사·청구월마다 지출 한 건이고(card_statement_expenses가 연결), 카드내역이 바뀔 때마다 금액을 다시 계산한다.
// 호출하는 쪽이 같은 DB 트랜잭션 안에서(사용자별 잠금을 잡은 채) 부른다.

/** 새로 만들 지출의 카테고리(id 또는 '카드값' 카테고리를 새로 만들기)와 날짜 */
export type ExpenseTarget = {
  categoryId: number | "new";
  /** 지출 날짜(카드값이 빠져나가는 날) "YYYY-MM-DD" */
  date: string;
};

export type ExpenseSync =
  | { status: "created" | "updated"; amount: number; date: string }
  | { status: "removed" | "none" }
  | { status: "skipped"; reason: "no-total" | "too-large" };

export const NEW_CATEGORY_NAME = "카드값";

function memoFor(issuer: string, billingMonth: string): string {
  const [year, month] = billingMonth.split("-").map(Number);
  return `${year}년 ${month}월 ${issuerCardName(issuer)} 청구분`;
}

/**
 * 그 카드사·청구월의 카드내역 합계로 내역의 지출을 맞춘다.
 * - 이미 연결된 지출이 있으면 금액만 새 합계로 고친다(날짜·카테고리는 사용자가 고친 값을 존중한다). 합계가 0 이하가 되면 지출을 지운다.
 * - 없으면 target이 있을 때만 새로 만든다(target이 없으면 아무것도 하지 않는다).
 */
export async function syncStatementExpense(
  client: PoolClient,
  userId: string,
  issuer: string,
  billingMonth: string,
  target: ExpenseTarget | null,
): Promise<ExpenseSync> {
  const {
    rows: [sum],
  } = await client.query<{ total: string }>(
    `SELECT COALESCE(SUM(amount), 0)::bigint AS total
       FROM card_transactions
      WHERE user_id = $1 AND issuer = $2 AND billing_month = $3`,
    [userId, issuer, billingMonth],
  );
  const total = Number(sum.total);

  const { rows: links } = await client.query<{ transaction_id: number }>(
    `SELECT transaction_id FROM card_statement_expenses
      WHERE user_id = $1 AND issuer = $2 AND billing_month = $3`,
    [userId, issuer, billingMonth],
  );

  if (links.length > 0) {
    const transactionId = links[0].transaction_id;
    if (total <= 0) {
      // 연결된 지출도 함께 지운다(연결 행은 CASCADE로 사라진다).
      await client.query("DELETE FROM transactions WHERE id = $1 AND user_id = $2", [transactionId, userId]);
      return { status: "removed" };
    }
    if (total > MAX_AMOUNT) return { status: "skipped", reason: "too-large" };
    const { rows } = await client.query<{ occurred_on: string }>(
      `UPDATE transactions SET amount = $1, updated_at = now()
        WHERE id = $2 AND user_id = $3
        RETURNING occurred_on::text`,
      [total, transactionId, userId],
    );
    return { status: "updated", amount: total, date: rows[0]?.occurred_on ?? "" };
  }

  if (!target) return { status: "none" };
  if (total <= 0) return { status: "skipped", reason: "no-total" };
  if (total > MAX_AMOUNT) return { status: "skipped", reason: "too-large" };

  let categoryId = target.categoryId;
  if (categoryId === "new") {
    // 같은 이름이 이미 있으면 그 카테고리를 쓴다.
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO categories (type, name, icon, sort_order)
       VALUES ('expense', $1, '💳',
               COALESCE((SELECT max(sort_order) FROM categories WHERE type = 'expense'), 0) + 1)
       ON CONFLICT (type, name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [NEW_CATEGORY_NAME],
    );
    categoryId = rows[0].id;
  }

  const { rows: created } = await client.query<{ id: number }>(
    `INSERT INTO transactions
       (user_id, type, amount, category_id, occurred_on, memo, kind, account, fund_route)
     VALUES ($1, 'expense', $2, $3, $4, $5, NULL, $6, '')
     RETURNING id`,
    [userId, total, categoryId, target.date, memoFor(issuer, billingMonth), issuerCardName(issuer)],
  );
  await client.query(
    `INSERT INTO card_statement_expenses (user_id, issuer, billing_month, transaction_id)
     VALUES ($1, $2, $3, $4)`,
    [userId, issuer, billingMonth, created[0].id],
  );
  return { status: "created", amount: total, date: target.date };
}
