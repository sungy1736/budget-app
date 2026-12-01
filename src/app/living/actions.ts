"use server";

import { revalidatePath } from "next/cache";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { periodKeyForDate } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { MAX_LIVING_ROWS, parseLivingExpenseInput, type LivingExpenseInput } from "@/lib/living-input";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다.
// 수정·삭제는 WHERE 조건(user_id)으로 "내 내역"만 다룬다.
// 남의 내역 id를 보내도 0건이 처리되어 "없는 내역"과 똑같이 응답한다(존재 여부도 알려 주지 않는다).

const NOT_FOUND = "이미 삭제되었거나 없는 내역이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
const BAD_CATEGORY = "선택한 카테고리를 사용할 수 없어요. 다시 선택해 주세요.";

export type LivingResult = { ok: true } | { ok: false; error: string };

function refresh() {
  revalidatePath("/living");
}

export type LivingBulkResult =
  | {
      ok: true;
      count: number;
      /** 저장한 내역이 속한 기간 이름(시작하는 달 "YYYY-MM"), 오래된 기간부터 */
      months: string[];
    }
  | {
      ok: false;
      error: string;
      /** 문제가 있는 줄(0부터, 보낸 줄 기준). 줄과 상관없는 오류면 없다. */
      rowIndex?: number;
    };

/**
 * 사용 내역 여러 건을 한 번에 등록한다. 모든 줄을 검증한 뒤 한꺼번에 저장하므로,
 * 한 줄이라도 잘못되면 아무것도 저장하지 않고 그 줄을 알려 준다.
 */
export async function createLivingExpenses(rowsInput: unknown): Promise<LivingBulkResult> {
  const user = await requireUser();
  if (!Array.isArray(rowsInput) || rowsInput.length === 0) {
    return { ok: false, error: "등록할 내역이 없어요." };
  }
  if (rowsInput.length > MAX_LIVING_ROWS) {
    return { ok: false, error: `한 번에 ${MAX_LIVING_ROWS}건까지 등록할 수 있어요.` };
  }

  const values: LivingExpenseInput[] = [];
  for (const [index, item] of rowsInput.entries()) {
    const row = (item ?? {}) as Record<string, unknown>;
    const parsed = parseLivingExpenseInput(row.spentOn, row.amount, row.memo, row.categoryId);
    if (!parsed.ok) return { ok: false, error: parsed.error, rowIndex: index };
    values.push(parsed.value);
  }

  // 카테고리는 설정 > 카테고리의 지출 카테고리(숨기지 않은 것)만 쓸 수 있다.
  try {
    const ids = [...new Set(values.map((value) => value.categoryId))];
    const { rows: found } = await getDb().query<{ id: number }>(
      `SELECT id FROM categories WHERE id = ANY($1::int[]) AND type = 'expense' AND archived_at IS NULL`,
      [ids],
    );
    const usable = new Set(found.map((row) => row.id));
    const badIndex = values.findIndex((value) => !usable.has(value.categoryId));
    if (badIndex !== -1) return { ok: false, error: BAD_CATEGORY, rowIndex: badIndex };
  } catch (error) {
    console.error("생활비 카테고리 확인 실패", error);
    return { ok: false, error: FAILED };
  }

  try {
    await getDb().query(
      `INSERT INTO living_expenses (user_id, spent_on, amount, memo, category_id)
       SELECT $1, t.spent_on, t.amount, t.memo, t.category_id
         FROM unnest($2::date[], $3::int[], $4::text[], $5::int[]) AS t(spent_on, amount, memo, category_id)`,
      [
        user.id,
        values.map((value) => value.spentOn),
        values.map((value) => value.amount),
        values.map((value) => value.memo),
        values.map((value) => value.categoryId),
      ],
    );
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: BAD_CATEGORY };
    }
    console.error("생활비 사용 내역 여러 건 저장 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  // 저장한 내역이 속한 기간(설정한 시작일 기준)
  const settings = await getPeriodSettings(user.id);
  const months = [...new Set(values.map((value) => periodKeyForDate(settings, value.spentOn)))].sort();
  return { ok: true, count: values.length, months };
}

export async function updateLivingExpense(
  id: number,
  spentOn: string,
  amountText: string,
  memo: string,
  categoryId: string | number,
): Promise<LivingResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const parsed = parseLivingExpenseInput(spentOn, amountText, memo, categoryId);
  if (!parsed.ok) return parsed;

  try {
    // 지출 카테고리만 쓸 수 있다. 숨긴 카테고리는 이 내역이 이미 쓰고 있을 때만 그대로 둘 수 있다.
    const result = await getDb().query(
      `UPDATE living_expenses e
          SET spent_on = $1, amount = $2, memo = $3, category_id = $4, updated_at = now()
        WHERE e.id = $5 AND e.user_id = $6
          AND EXISTS (
            SELECT 1 FROM categories c
             WHERE c.id = $4 AND c.type = 'expense'
               AND (c.archived_at IS NULL OR c.id = e.category_id)
          )`,
      [
        parsed.value.spentOn,
        parsed.value.amount,
        parsed.value.memo,
        parsed.value.categoryId,
        id,
        user.id,
      ],
    );
    if ((result.rowCount ?? 0) === 0) {
      // 내 내역이 있는데 바뀌지 않았다면 카테고리 때문이다.
      const { rows } = await getDb().query("SELECT 1 FROM living_expenses WHERE id = $1 AND user_id = $2", [id, user.id]);
      return { ok: false, error: rows.length > 0 ? BAD_CATEGORY : NOT_FOUND };
    }
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: BAD_CATEGORY };
    }
    console.error("생활비 사용 내역 수정 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function deleteLivingExpense(id: number): Promise<LivingResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };

  try {
    const result = await getDb().query(
      "DELETE FROM living_expenses WHERE id = $1 AND user_id = $2",
      [id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("생활비 사용 내역 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}
