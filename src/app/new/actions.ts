"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { parseTransactionInput, type FormState } from "@/lib/transaction-input";

// 주의: 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있다.
// 로그인(M2)을 만들 때 이 파일의 액션 맨 앞에 인증·권한 검사를 반드시 추가해야 한다.

type SaveResult = { ok: true; occurredOn: string } | { ok: false; error: string };

/** 폼 입력을 검증해 거래 한 건을 저장한다. */
async function saveNewTransaction(formData: FormData): Promise<SaveResult> {
  const parsed = parseTransactionInput(formData);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }
  const { type, amount, categoryId, occurredOn, memo, kind, account, fundRoute } =
    parsed.value;

  try {
    await getDb().query(
      `INSERT INTO transactions
         (type, amount, category_id, occurred_on, memo, kind, account, fund_route)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [type, amount, categoryId, occurredOn, memo, kind, account, fundRoute],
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
  redirect(`/?month=${result.occurredOn.slice(0, 7)}`);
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
  return {
    error: null,
    saveCount: previousState.saveCount + 1,
    lastDate: result.occurredOn,
  };
}
