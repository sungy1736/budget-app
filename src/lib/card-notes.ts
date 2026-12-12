import "server-only";
import { getDb } from "@/lib/db";

/** 이 사용자가 설정에서 정한 카드 비고 선택지(정한 순서대로) */
export async function listNoteOptions(userId: string): Promise<string[]> {
  const { rows } = await getDb().query<{ name: string }>(
    "SELECT name FROM card_note_options WHERE user_id = $1 ORDER BY sort_order, name",
    [userId],
  );
  return rows.map((row) => row.name);
}

/** 비고 값이 이 사용자의 선택지에 있는지(빈 값 = 선택없음은 항상 허용) */
export async function isAllowedNote(userId: string, note: string): Promise<boolean> {
  if (note === "") return true;
  const { rowCount } = await getDb().query("SELECT 1 FROM card_note_options WHERE user_id = $1 AND name = $2", [
    userId,
    note,
  ]);
  return (rowCount ?? 0) > 0;
}
