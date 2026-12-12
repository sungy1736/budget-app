"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { periodKeyForDate } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import { parseTransactionInput, type FormState } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 저장하기 전에 항상 로그인한 사용자를 확인하고 그 사용자의 거래로만 저장한다.

type SaveResult = { ok: true; occurredOn: string } | { ok: false; error: string };

/** 폼 입력을 검증해 로그인한 사용자의 거래 한 건을 저장한다. */
async function saveNewTransaction(formData: FormData): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = parseTransactionInput(formData);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  const { type, amount, categoryId, occurredOn, memo, kind, account, fundRoute } =
    parsed.value;

  try {
    await getDb().query(
      `INSERT INTO transactions
         (user_id, type, amount, category_id, occurred_on, memo, kind, account, fund_route)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [user.id, type, amount, categoryId, occurredOn, memo, kind, account, fundRoute],
    );
  } catch (error) {
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: "선택한 카테고리를 사용할 수 없어요. 다시 선택해 주세요." };
    }
    console.error("거래 저장 실패", error);
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  return { ok: true, occurredOn };
}

/** 등록 화면(/new)용. 저장하면 해당 월의 내역 화면으로 이동한다. */
export async function createTransaction(
  _previousState: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = await saveNewTransaction(formData);
  if (!result.ok) {
    return { error: result.error };
  }
  // redirect는 예외를 던져 이후 코드를 실행하지 않으므로 그 앞에서 갱신한다.
  revalidatePath("/");
  revalidatePath("/history");
  // 저장한 거래가 속한 기간(설정한 시작일 기준)의 내역 화면으로 이동한다.
  const user = await requireUser();
  const settings = await getPeriodSettings(user.id);
  redirect(`/history?month=${periodKeyForDate(settings, result.occurredOn)}`);
}

/** 표 맨 위 입력 행용 상태. 저장할 때마다 saveCount가 늘어 입력 행이 비워진다. */
export type QuickAddState = {
  error: string | null;
  saveCount: number;
  /** 마지막으로 저장한 거래의 날짜. 이어서 같은 날짜로 입력하기 쉽게 돌려준다. */
  lastDate: string | null;
};

/** 내역 화면의 입력 행용. 화면을 이동하지 않고 목록만 갱신한다. */
export async function quickAddTransaction(
  previousState: QuickAddState,
  formData: FormData,
): Promise<QuickAddState> {
  const result = await saveNewTransaction(formData);
  if (!result.ok) {
    return { ...previousState, error: result.error };
  }
  revalidatePath("/");
  revalidatePath("/history");
  return {
    error: null,
    saveCount: previousState.saveCount + 1,
    lastDate: result.occurredOn,
  };
}
