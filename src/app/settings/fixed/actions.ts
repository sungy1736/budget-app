"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { isMonth } from "@/lib/date";
import { payDateInPeriod } from "@/lib/fixed-calc";
import { MAX_FIXED_ITEMS, parseFixedInput, type FixedInput } from "@/lib/fixed-input";
import { getPeriod } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다. 모두 user_id 조건으로 내 항목만 다룬다.
// 남의 항목 id를 보내도 0건이 처리되어 "없는 항목"과 똑같이 응답한다.

export type FixedResult = { ok: true; message?: string } | { ok: false; error: string };

const NOT_FOUND = "이미 지워졌거나 없는 항목이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
const BAD_CATEGORY = "선택한 카테고리를 사용할 수 없어요. 다시 선택해 주세요.";

/** 고정지출이 바뀌면 달라지는 화면을 새로 그린다. */
function refresh() {
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/cards");
  revalidatePath("/settings/fixed");
}

/** 계좌 항목의 카테고리가 지출 카테고리인지 확인한다. 숨긴 카테고리는 그 항목이 이미 쓰고 있을 때만 허용한다. */
async function categoryAllowed(categoryId: number, currentId: number | null): Promise<boolean> {
  const { rows } = await getDb().query(
    `SELECT 1 FROM categories
      WHERE id = $1 AND type = 'expense' AND (archived_at IS NULL OR id = $2)`,
    [categoryId, currentId],
  );
  return rows.length > 0;
}

export async function createFixedExpense(input: unknown): Promise<FixedResult> {
  const user = await requireUser();
  const parsed = parseFixedInput(input);
  if (!parsed.ok) return parsed;
  const value: FixedInput = parsed.value;

  try {
    const { rows: counted } = await getDb().query<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM fixed_expenses WHERE user_id = $1",
      [user.id],
    );
    if (counted[0].n >= MAX_FIXED_ITEMS) {
      return { ok: false, error: `고정지출은 ${MAX_FIXED_ITEMS}개까지 등록할 수 있어요.` };
    }
    if (value.categoryId !== null && !(await categoryAllowed(value.categoryId, null))) {
      return { ok: false, error: BAD_CATEGORY };
    }
    await getDb().query(
      `INSERT INTO fixed_expenses
         (user_id, name, amount, pay_method, category_id, account, pay_day, issuer, keyword)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [user.id, value.name, value.amount, value.payMethod, value.categoryId, value.account, value.payDay, value.issuer, value.keyword],
    );
  } catch (error) {
    console.error("고정지출 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function updateFixedExpense(id: unknown, input: unknown): Promise<FixedResult> {
  const user = await requireUser();
  if (typeof id !== "number" || parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const parsed = parseFixedInput(input);
  if (!parsed.ok) return parsed;
  const value: FixedInput = parsed.value;

  try {
    const { rows: existing } = await getDb().query<{ category_id: number | null }>(
      "SELECT category_id FROM fixed_expenses WHERE id = $1 AND user_id = $2",
      [id, user.id],
    );
    if (existing.length === 0) return { ok: false, error: NOT_FOUND };
    if (value.categoryId !== null && !(await categoryAllowed(value.categoryId, existing[0].category_id))) {
      return { ok: false, error: BAD_CATEGORY };
    }
    const result = await getDb().query(
      `UPDATE fixed_expenses
          SET name = $1, amount = $2, pay_method = $3, category_id = $4, account = $5,
              pay_day = $6, issuer = $7, keyword = $8
        WHERE id = $9 AND user_id = $10`,
      [value.name, value.amount, value.payMethod, value.categoryId, value.account, value.payDay, value.issuer, value.keyword, id, user.id],
    );
    // 확인한 뒤 수정하기 전에 다른 화면에서 지웠으면 바뀐 줄이 없다.
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("고정지출 수정 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/** 고정지출 목록에서 지운다. 이미 내역에 입력한 지출은 그대로 남는다. */
export async function deleteFixedExpense(id: unknown): Promise<FixedResult> {
  const user = await requireUser();
  if (typeof id !== "number" || parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  try {
    const result = await getDb().query("DELETE FROM fixed_expenses WHERE id = $1 AND user_id = $2", [id, user.id]);
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("고정지출 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/**
 * 한 기간(period_key)의 계좌 출금 항목 중 아직 내역에 입력하지 않은 것을 한꺼번에 지출로 입력한다.
 * 날짜는 항목의 '나가는 날'(없으면 기간의 시작일), 구분은 '고정'이다. 이미 입력한 항목은 건너뛰므로 여러 번 눌러도 중복되지 않는다.
 */
export async function postFixedExpenses(periodKeyInput: unknown): Promise<FixedResult> {
  const user = await requireUser();
  if (!isMonth(periodKeyInput)) return { ok: false, error: "기간을 알 수 없어요." };
  const periodKey = periodKeyInput;
  const period = getPeriod(await getPeriodSettings(user.id), periodKey);

  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    // 버튼을 연달아 눌러도 같은 항목이 두 번 입력되지 않도록 사용자별로 잠근다.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`fixed:${user.id}`]);
    const { rows: pending } = await client.query<{
      id: number;
      name: string;
      amount: number;
      category_id: number;
      account: string;
      pay_day: number | null;
    }>(
      `SELECT f.id, f.name, f.amount, f.category_id, f.account, f.pay_day
         FROM fixed_expenses f
        WHERE f.user_id = $1 AND f.pay_method = 'account' AND f.category_id IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM fixed_expense_postings p
             WHERE p.fixed_expense_id = f.id AND p.period_key = $2
          )
        ORDER BY f.id`,
      [user.id, periodKey],
    );

    let total = 0;
    for (const item of pending) {
      const { rows } = await client.query<{ id: number }>(
        `INSERT INTO transactions
           (user_id, type, amount, category_id, occurred_on, memo, kind, account, fund_route)
         VALUES ($1, 'expense', $2, $3, $4, $5, 'fixed', $6, '')
         RETURNING id`,
        [user.id, item.amount, item.category_id, payDateInPeriod(period, item.pay_day), item.name, item.account],
      );
      await client.query(
        "INSERT INTO fixed_expense_postings (fixed_expense_id, period_key, transaction_id) VALUES ($1, $2, $3)",
        [item.id, periodKey, rows[0].id],
      );
      total += item.amount;
    }
    await client.query("COMMIT");
    refresh();
    return {
      ok: true,
      message:
        pending.length === 0
          ? "입력할 고정지출이 없어요. 모두 이미 입력돼 있어요."
          : `고정지출 ${pending.length}건(${total.toLocaleString("ko-KR")}원)을 내역에 입력했어요.`,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("고정지출 입력 실패", error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
}
