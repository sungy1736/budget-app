import "server-only";
import { getDb } from "@/lib/db";
import { cardKey } from "@/lib/card-import";

// 카드내역의 조회. 모두 userId 조건(user_id)으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

export type CardTransaction = {
  id: number;
  /** "YYYY-MM-DD" */
  /** 카드사 구분(kb, hyundai 등) */
  issuer: string;
  usedOn: string;
  merchant: string;
  amount: number;
  kind: string;
  /** 분류. 비어 있으면 미분류 */
  label: string;
  /** 사용자가 직접 적은 비고 */
  note: string;
};

/**
 * 한 달(청구월 기준)의 카드 사용 내역을 최신 이용일 순으로 가져온다.
 * 11월 청구분에는 10월에 쓴 내역도 들어 있다(이용일은 두 달에 걸칠 수 있다).
 */
export async function listCardTransactions(
  userId: string,
  month: string,
): Promise<CardTransaction[]> {
  const { rows } = await getDb().query<CardTransaction>(
    `SELECT id, issuer, used_on::text AS "usedOn", merchant, amount, kind, label, note
       FROM card_transactions
      WHERE user_id = $1 AND billing_month = $2
      ORDER BY used_on DESC, id DESC`,
    [userId, month],
  );
  return rows;
}

/** 청구월·카드사별 합계 한 줄 */
export type BillingTotal = {
  /** 청구월 "YYYY-MM" */
  month: string;
  issuer: string;
  total: number;
  count: number;
};

/**
 * 청구월·카드사별 합계. 내역이 있는 달 중 최근 `months`개월을 가져온다(최근 달이 먼저).
 * 합계는 달마다 수십~수백 건을 더한 값이라 서버(DB)에서 한 번에 계산한다.
 */
export async function listBillingTotals(userId: string, months = 12): Promise<BillingTotal[]> {
  const { rows } = await getDb().query<{ month: string; issuer: string; total: string; count: number }>(
    `SELECT billing_month AS month, issuer, SUM(amount)::bigint AS total, COUNT(*)::int AS count
       FROM card_transactions
      WHERE user_id = $1
        AND billing_month IN (
          SELECT DISTINCT billing_month FROM card_transactions
           WHERE user_id = $1 ORDER BY billing_month DESC LIMIT $2
        )
      GROUP BY billing_month, issuer
      ORDER BY billing_month DESC, issuer`,
    [userId, months],
  );
  // bigint는 문자열로 오므로 숫자로 바꾼다(한 달 합계는 안전한 정수 범위 안이다).
  return rows.map((row) => ({ ...row, total: Number(row.total) }));
}

/** 한 달(청구월)의 카드사별 합계와 건수. 금액이 큰 카드사부터 */
export async function getCardMonthTotals(
  userId: string,
  month: string,
): Promise<{ issuer: string; total: number; count: number }[]> {
  const { rows } = await getDb().query<{ issuer: string; total: string; count: number }>(
    `SELECT issuer, SUM(amount)::bigint AS total, COUNT(*)::int AS count
       FROM card_transactions
      WHERE user_id = $1 AND billing_month = $2
      GROUP BY issuer
      ORDER BY SUM(amount) DESC`,
    [userId, month],
  );
  return rows.map((row) => ({ issuer: row.issuer, total: Number(row.total), count: row.count }));
}

/**
 * 날짜 범위 안에 이미 저장된 내역을 cardKey별 개수로 센다(중복 판별용).
 * from·to는 둘 다 포함하는 "YYYY-MM-DD"다.
 */
export async function countExistingByKey(
  userId: string,
  issuer: string,
  from: string,
  to: string,
): Promise<Map<string, number>> {
  const { rows } = await getDb().query<{
    usedOn: string;
    merchant: string;
    amount: number;
    kind: string;
    n: number;
  }>(
    `SELECT used_on::text AS "usedOn", merchant, amount, kind, COUNT(*)::int AS n
       FROM card_transactions
      WHERE user_id = $1 AND issuer = $2 AND used_on >= $3 AND used_on <= $4
      GROUP BY used_on, merchant, amount, kind`,
    [userId, issuer, from, to],
  );
  return new Map(rows.map((row) => [cardKey(issuer, row), row.n]));
}

/** 가맹점별로 기억해 둔 분류 */
export async function getLabelRules(userId: string): Promise<Map<string, string>> {
  const { rows } = await getDb().query<{ merchant: string; label: string }>(
    "SELECT merchant, label FROM card_label_rules WHERE user_id = $1",
    [userId],
  );
  return new Map(rows.map((row) => [row.merchant, row.label]));
}
