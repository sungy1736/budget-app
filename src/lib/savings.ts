import "server-only";
import { getDb } from "@/lib/db";
import { summarizeSavings, type Savings, type SavingsPayment, type SavingsSummary } from "@/lib/savings-calc";

// 적금 조회. 모두 user_id 조건으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

/** 적금 목록과 납입 현황. 진행 중 → 만기 → 끝난 순, 그 안에서는 만기일이 가까운 순 */
export async function listSavings(userId: string, today: string): Promise<SavingsSummary[]> {
  const db = getDb();
  const [accounts, payments] = await Promise.all([
    db.query<Savings>(
      `SELECT id, name, bank, monthly_amount AS "monthlyAmount", rate_bp AS "rateBp",
              tax_type AS "taxType", start_date::text AS "startDate", months,
              prior_count AS "priorCount", closed_on::text AS "closedOn"
         FROM savings_accounts
        WHERE user_id = $1
        ORDER BY id`,
      [userId],
    ),
    // 납입 금액·날짜는 연결된 내역 지출을 따른다(내역에서 고친 값이 그대로 반영된다).
    db.query<SavingsPayment & { savingsId: number }>(
      `SELECT p.savings_id AS "savingsId", t.id AS "transactionId",
              t.occurred_on::text AS "paidOn", t.amount
         FROM savings_payments p
         JOIN savings_accounts s ON s.id = p.savings_id
         JOIN transactions t ON t.id = p.transaction_id
        WHERE s.user_id = $1 AND t.user_id = $1
        ORDER BY t.occurred_on, t.id`,
      [userId],
    ),
  ]);

  const bySavings = new Map<number, SavingsPayment[]>();
  for (const { savingsId, ...payment } of payments.rows) {
    const list = bySavings.get(savingsId) ?? [];
    list.push(payment);
    bySavings.set(savingsId, list);
  }

  const order = { active: 0, matured: 1, closed: 2 } as const;
  return accounts.rows
    .map((savings) => summarizeSavings(savings, bySavings.get(savings.id) ?? [], today))
    .sort(
      (a, b) =>
        order[a.status] - order[b.status] ||
        a.maturityDate.localeCompare(b.maturityDate) ||
        a.savings.id - b.savings.id,
    );
}
