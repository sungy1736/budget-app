"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { periodKeyForDate } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import {
  parseId,
  parseTransactionInput,
  type FormState,
} from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 WHERE 조건(user_id)으로 "내 거래"만 다룬다.
// 남의 거래 id를 보내도 0건이 처리되어 "없는 거래"와 똑같이 응답한다(존재 여부도 알려 주지 않는다).

const NOT_FOUND_MESSAGE = "이미 삭제되었거나 없는 거래예요.";

type UpdateResult =
  | { ok: true; occurredOn: string }
  | { ok: false; error: string };

/** id는 화면에서 넘기지만 호출자를 믿지 않고 다시 검증한다. */
async function applyUpdate(id: number, formData: FormData): Promise<UpdateResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }
  const parsed = parseTransactionInput(formData);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  const { type, amount, categoryId, occurredOn, memo, kind, account, fundRoute } =
    parsed.value;

  try {
    const result = await getDb().query(
      `UPDATE transactions
          SET type = $1, amount = $2, category_id = $3, occurred_on = $4,
              memo = $5, kind = $6, account = $7, fund_route = $8,
              updated_at = now()
        WHERE id = $9 AND user_id = $10`,
      [type, amount, categoryId, occurredOn, memo, kind, account, fundRoute, id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) {
      return { ok: false, error: NOT_FOUND_MESSAGE };
    }
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: "선택한 카테고리를 사용할 수 없어요. 다시 선택해 주세요." };
    }
    console.error("거래 수정 실패", error);
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  return { ok: true, occurredOn };
}

type DeleteResult = { ok: true; occurredOn: string } | { ok: false; error: string };

async function applyDelete(id: number): Promise<DeleteResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }
  try {
    const result = await getDb().query<{ occurredOn: string }>(
      `DELETE FROM transactions
        WHERE id = $1 AND user_id = $2
        RETURNING occurred_on::text AS "occurredOn"`,
      [id, user.id],
    );
    const deleted = result.rows[0];
    if (!deleted) {
      return { ok: false, error: NOT_FOUND_MESSAGE };
    }
    return { ok: true, occurredOn: deleted.occurredOn };
  } catch (error) {
    console.error("거래 삭제 실패", error);
    return { ok: false, error: "삭제하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

// ---- 수정 화면(/edit, 폰)용: 처리 후 해당 월의 내역 화면으로 이동한다 ----

export async function updateTransaction(
  id: number,
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = await applyUpdate(id, formData);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  revalidatePath("/history");
  const user = await requireUser();
  const settings = await getPeriodSettings(user.id);
  redirect(`/history?month=${periodKeyForDate(settings, result.occurredOn)}`);
}

export async function deleteTransaction(id: number): Promise<FormState> {
  const result = await applyDelete(id);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  revalidatePath("/history");
  const user = await requireUser();
  const settings = await getPeriodSettings(user.id);
  redirect(`/history?month=${periodKeyForDate(settings, result.occurredOn)}`);
}

// ---- 표 안에서 줄을 바로 고칠 때(큰 화면)용: 화면을 이동하지 않고 목록만 갱신한다 ----

export async function updateTransactionInline(
  id: number,
  formData: FormData,
): Promise<FormState> {
  const result = await applyUpdate(id, formData);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  revalidatePath("/history");
  return { error: null };
}

export async function deleteTransactionInline(id: number): Promise<FormState> {
  const result = await applyDelete(id);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  revalidatePath("/history");
  return { error: null };
}
