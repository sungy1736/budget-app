"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { MAX_RESERVE_ENTRIES, parseReserveEntry, parseReserveSettings } from "@/lib/reserve-input";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다. 모두 user_id 조건으로 내 기록만 다룬다.
// 남의 기록 id를 보내도 0건이 처리되어 "없는 기록"과 똑같이 응답한다.

export type ReserveResult = { ok: true } | { ok: false; error: string };

const NOT_FOUND = "이미 지워졌거나 없는 기록이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function refresh() {
  revalidatePath("/reserve");
}

/** 시작 금액·시작일·목표를 저장한다(처음이면 만들고, 있으면 고친다). 이미 쌓인 입금·출금 기록은 그대로다. */
export async function saveReserveSettings(input: unknown): Promise<ReserveResult> {
  const user = await requireUser();
  const parsed = parseReserveSettings(input);
  if (!parsed.ok) return parsed;
  const { startAmount, startDate, goal } = parsed.value;
  try {
    await getDb().query(
      `INSERT INTO reserve_settings (user_id, start_amount, start_date, goal, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (user_id) DO UPDATE
         SET start_amount = EXCLUDED.start_amount, start_date = EXCLUDED.start_date,
             goal = EXCLUDED.goal, updated_at = now()`,
      [user.id, startAmount, startDate, goal],
    );
  } catch (error) {
    console.error("비상금 설정 저장 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function addReserveEntry(input: unknown): Promise<ReserveResult> {
  const user = await requireUser();
  const parsed = parseReserveEntry(input);
  if (!parsed.ok) return parsed;
  const { kind, amount, occurredOn, memo } = parsed.value;
  try {
    // 시작 금액을 정하기 전에는 기록할 수 없다(잔액의 기준이 없어서). 개수 상한도 함께 확인한다.
    const { rows } = await getDb().query<{ n: number }>(
      `SELECT (SELECT COUNT(*) FROM reserve_entries WHERE user_id = $1)::int AS n
         WHERE EXISTS (SELECT 1 FROM reserve_settings WHERE user_id = $1)`,
      [user.id],
    );
    if (rows.length === 0) return { ok: false, error: "먼저 시작 금액을 정해 주세요." };
    if (rows[0].n >= MAX_RESERVE_ENTRIES) {
      return { ok: false, error: `기록은 ${MAX_RESERVE_ENTRIES}개까지 남길 수 있어요.` };
    }
    await getDb().query(
      "INSERT INTO reserve_entries (user_id, kind, amount, occurred_on, memo) VALUES ($1, $2, $3, $4, $5)",
      [user.id, kind, amount, occurredOn, memo],
    );
  } catch (error) {
    console.error("비상금 기록 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function updateReserveEntry(id: unknown, input: unknown): Promise<ReserveResult> {
  const user = await requireUser();
  if (typeof id !== "number" || parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const parsed = parseReserveEntry(input);
  if (!parsed.ok) return parsed;
  const { kind, amount, occurredOn, memo } = parsed.value;
  try {
    const result = await getDb().query(
      `UPDATE reserve_entries SET kind = $1, amount = $2, occurred_on = $3, memo = $4
        WHERE id = $5 AND user_id = $6`,
      [kind, amount, occurredOn, memo, id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("비상금 기록 수정 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function deleteReserveEntry(id: unknown): Promise<ReserveResult> {
  const user = await requireUser();
  if (typeof id !== "number" || parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  try {
    const result = await getDb().query("DELETE FROM reserve_entries WHERE id = $1 AND user_id = $2", [id, user.id]);
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("비상금 기록 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}
