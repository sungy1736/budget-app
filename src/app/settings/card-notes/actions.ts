"use server";

import { revalidatePath } from "next/cache";
import { MAX_NOTE_OPTIONS, parseNoteOption } from "@/lib/card-import";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

// 카드내역 비고 선택지(사용자별). 선택지를 지워도 이미 그 값을 적어 둔 카드내역은 그대로 둔다.

export type NoteOptionResult = { ok: true } | { ok: false; error: string };

const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function refresh() {
  revalidatePath("/settings/card-notes");
  revalidatePath("/cards");
}

export async function addNoteOption(nameInput: string): Promise<NoteOptionResult> {
  const user = await requireUser();
  const parsed = parseNoteOption(nameInput);
  if (!parsed.ok) return parsed;

  try {
    const { rows } = await getDb().query<{ inserted: boolean; count: number }>(
      `WITH current AS (SELECT COUNT(*)::int AS count, COALESCE(MAX(sort_order), 0) AS last
                          FROM card_note_options WHERE user_id = $1),
            added AS (
              INSERT INTO card_note_options (user_id, name, sort_order)
              SELECT $1, $2, last + 1 FROM current WHERE count < $3
              ON CONFLICT DO NOTHING
              RETURNING 1)
       SELECT EXISTS (SELECT 1 FROM added) AS inserted, (SELECT count FROM current) AS count`,
      [user.id, parsed.value, MAX_NOTE_OPTIONS],
    );
    if (!rows[0].inserted) {
      return {
        ok: false,
        error: rows[0].count >= MAX_NOTE_OPTIONS ? `비고는 ${MAX_NOTE_OPTIONS}개까지 만들 수 있어요.` : "이미 있는 비고예요.",
      };
    }
  } catch (error) {
    console.error("카드 비고 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function removeNoteOption(name: string): Promise<NoteOptionResult> {
  const user = await requireUser();
  if (typeof name !== "string") return { ok: false, error: FAILED };
  try {
    await getDb().query("DELETE FROM card_note_options WHERE user_id = $1 AND name = $2", [user.id, name]);
  } catch (error) {
    console.error("카드 비고 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}
