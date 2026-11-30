"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { parseLivingExpenseInput } from "@/lib/living-input";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다.
// 수정·삭제는 WHERE 조건(user_id)으로 "내 내역"만 다룬다.
// 남의 내역 id를 보내도 0건이 처리되어 "없는 내역"과 똑같이 응답한다(존재 여부도 알려 주지 않는다).

const NOT_FOUND = "이미 삭제되었거나 없는 내역이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

export type LivingResult = { ok: true } | { ok: false; error: string };

/** 입력 칸 상태. saveCount가 늘면 입력 칸이 비워지고, lastDate는 이어서 같은 날짜로 입력하기 쉽게 돌려준다. */
export type LivingAddState = {
  error: string | null;
  saveCount: number;
  lastDate: string | null;
};

function refresh() {
  revalidatePath("/living");
}

export async function createLivingExpense(
  previous: LivingAddState,
  formData: FormData,
): Promise<LivingAddState> {
  const user = await requireUser();
  const parsed = parseLivingExpenseInput(
    formData.get("spentOn"),
    formData.get("amount"),
    formData.get("memo"),
  );
  if (!parsed.ok) return { ...previous, error: parsed.error };

  try {
    await getDb().query(
      `INSERT INTO living_expenses (user_id, spent_on, amount, memo)
       VALUES ($1, $2, $3, $4)`,
      [user.id, parsed.value.spentOn, parsed.value.amount, parsed.value.memo],
    );
  } catch (error) {
    console.error("생활비 사용 내역 저장 실패", error);
    return { ...previous, error: FAILED };
  }
  refresh();
  return { error: null, saveCount: previous.saveCount + 1, lastDate: parsed.value.spentOn };
}

export async function updateLivingExpense(
  id: number,
  spentOn: string,
  amountText: string,
  memo: string,
): Promise<LivingResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const parsed = parseLivingExpenseInput(spentOn, amountText, memo);
  if (!parsed.ok) return parsed;

  try {
    const result = await getDb().query(
      `UPDATE living_expenses
          SET spent_on = $1, amount = $2, memo = $3, updated_at = now()
        WHERE id = $4 AND user_id = $5`,
      [parsed.value.spentOn, parsed.value.amount, parsed.value.memo, id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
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
