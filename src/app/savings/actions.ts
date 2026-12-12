"use server";

import type { PoolClient } from "pg";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { createLinkedExpense, deleteLinkedExpense, updateLinkedExpense } from "@/lib/linked-expense";
import { MAX_SAVINGS_ITEMS, parseSavingsInput, parseSavingsPayment } from "@/lib/savings-input";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다. 모두 user_id 조건으로 내 적금만 다룬다.
// 남의 적금 id를 보내도 0건이 처리되어 "없는 적금"과 똑같이 응답한다.
// 납입은 내역에도 지출('저축&투자', 구분: 고정)로 함께 기록하고, 고치거나 지우면 그 지출도 함께 바꾼다.

export type SavingsResult = { ok: true; message?: string } | { ok: false; error: string };

const NOT_FOUND = "이미 지워졌거나 없는 적금이에요.";
const PAYMENT_NOT_FOUND = "이미 지워졌거나 없는 납입이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function refresh() {
  revalidatePath("/savings");
  // 납입은 내역 지출로도 들어가므로 홈·전체 내역도 달라진다.
  revalidatePath("/");
  revalidatePath("/history");
}

function isId(id: unknown): id is number {
  return typeof id === "number" && parseId(String(id)) !== null;
}

async function inTransaction(work: (client: PoolClient) => Promise<SavingsResult>, label: string): Promise<SavingsResult> {
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query(result.ok ? "COMMIT" : "ROLLBACK");
    if (result.ok) refresh();
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(label, error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
}

// ---- 적금 ----

export async function createSavings(input: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  const parsed = parseSavingsInput(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;
  try {
    const { rows } = await getDb().query<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM savings_accounts WHERE user_id = $1",
      [user.id],
    );
    if (rows[0].n >= MAX_SAVINGS_ITEMS) return { ok: false, error: `적금은 ${MAX_SAVINGS_ITEMS}개까지 등록할 수 있어요.` };
    await getDb().query(
      `INSERT INTO savings_accounts
         (user_id, name, bank, monthly_amount, rate_bp, tax_type, start_date, months, prior_count, closed_on)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [user.id, v.name, v.bank, v.monthlyAmount, v.rateBp, v.taxType, v.startDate, v.months, v.priorCount, v.closedOn],
    );
  } catch (error) {
    console.error("적금 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function updateSavings(id: unknown, input: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  if (!isId(id)) return { ok: false, error: NOT_FOUND };
  const parsed = parseSavingsInput(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;
  try {
    const result = await getDb().query(
      `UPDATE savings_accounts
          SET name = $1, bank = $2, monthly_amount = $3, rate_bp = $4, tax_type = $5, start_date = $6,
              months = $7, prior_count = $8, closed_on = $9
        WHERE id = $10 AND user_id = $11`,
      [v.name, v.bank, v.monthlyAmount, v.rateBp, v.taxType, v.startDate, v.months, v.priorCount, v.closedOn, id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("적금 수정 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/** 적금과 납입 기록을 지운다. 내역에 들어간 지출은 실제로 나간 돈이라 그대로 남긴다. */
export async function deleteSavings(id: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  if (!isId(id)) return { ok: false, error: NOT_FOUND };
  try {
    const result = await getDb().query("DELETE FROM savings_accounts WHERE id = $1 AND user_id = $2", [id, user.id]);
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("적금 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

// ---- 납입 ----

/** 납입 한 건을 기록한다. 내역에도 지출로 함께 들어간다. */
export async function addSavingsPayment(savingsId: unknown, input: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  if (!isId(savingsId)) return { ok: false, error: NOT_FOUND };
  const parsed = parseSavingsPayment(input);
  if (!parsed.ok) return parsed;
  return inTransaction(async (client) => {
    const { rows } = await client.query<{ name: string; closed: boolean }>(
      "SELECT name, closed_on IS NOT NULL AS closed FROM savings_accounts WHERE id = $1 AND user_id = $2",
      [savingsId, user.id],
    );
    if (rows.length === 0) return { ok: false, error: NOT_FOUND };
    if (rows[0].closed) return { ok: false, error: "끝난 적금에는 납입을 기록할 수 없어요." };
    const transactionId = await createLinkedExpense(client, user.id, {
      amount: parsed.value.amount,
      date: parsed.value.paidOn,
      memo: `${rows[0].name} 납입`,
      kind: "fixed",
    });
    await client.query("INSERT INTO savings_payments (savings_id, transaction_id) VALUES ($1, $2)", [
      savingsId,
      transactionId,
    ]);
    return { ok: true };
  }, "적금 납입 추가 실패");
}

/** 납입의 날짜·금액을 고친다(내역 지출을 고친다). */
export async function updateSavingsPayment(transactionId: unknown, input: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  if (!isId(transactionId)) return { ok: false, error: PAYMENT_NOT_FOUND };
  const parsed = parseSavingsPayment(input);
  if (!parsed.ok) return parsed;
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT 1 FROM savings_payments p JOIN savings_accounts s ON s.id = p.savings_id
        WHERE p.transaction_id = $1 AND s.user_id = $2`,
      [transactionId, user.id],
    );
    if (rows.length === 0) return { ok: false, error: PAYMENT_NOT_FOUND };
    await updateLinkedExpense(client, user.id, transactionId, parsed.value.amount, parsed.value.paidOn);
    return { ok: true };
  }, "적금 납입 수정 실패");
}

/** 납입을 지운다(내역 지출을 지우면 납입 기록도 함께 사라진다). */
export async function deleteSavingsPayment(transactionId: unknown): Promise<SavingsResult> {
  const user = await requireUser();
  if (!isId(transactionId)) return { ok: false, error: PAYMENT_NOT_FOUND };
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT 1 FROM savings_payments p JOIN savings_accounts s ON s.id = p.savings_id
        WHERE p.transaction_id = $1 AND s.user_id = $2`,
      [transactionId, user.id],
    );
    if (rows.length === 0) return { ok: false, error: PAYMENT_NOT_FOUND };
    await deleteLinkedExpense(client, user.id, transactionId);
    return { ok: true };
  }, "적금 납입 삭제 실패");
}
