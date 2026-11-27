"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import {
  parseId,
  parseTransactionInput,
  type FormState,
} from "@/lib/transaction-input";

// 주의: 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있다.
// 로그인(M2)을 만들 때 이 파일의 모든 액션 맨 앞에 인증·권한 검사를 추가하고,
// "내 거래인지"를 WHERE 조건(user_id)으로 확인해야 한다.

const NOT_FOUND_MESSAGE = "이미 삭제되었거나 없는 거래예요.";

type UpdateResult =
  | { ok: true; occurredOn: string }
  | { ok: false; error: string };

/** id는 화면에서 넘기지만 호출자를 믿지 않고 다시 검증한다. */
async function applyUpdate(id: number, formData: FormData): Promise<UpdateResult> {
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
        WHERE id = $9`,
      [type, amount, categoryId, occurredOn, memo, kind, account, fundRoute, id],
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
  if (parseId(String(id)) === null) {
    return { ok: false, error: NOT_FOUND_MESSAGE };
  }
  try {
    const result = await getDb().query<{ occurredOn: string }>(
      `DELETE FROM transactions
        WHERE id = $1
        RETURNING occurred_on::text AS "occurredOn"`,
      [id],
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
  redirect(`/?month=${result.occurredOn.slice(0, 7)}`);
}

export async function deleteTransaction(id: number): Promise<FormState> {
  const result = await applyDelete(id);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  redirect(`/?month=${result.occurredOn.slice(0, 7)}`);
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
  return { error: null };
}

export async function deleteTransactionInline(id: number): Promise<FormState> {
  const result = await applyDelete(id);
  if (!result.ok) {
    return { error: result.error };
  }
  revalidatePath("/");
  return { error: null };
}
