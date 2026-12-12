"use server";

import { revalidatePath } from "next/cache";
import { getDb, PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { isTransactionType, parseCategoryInput } from "@/lib/category-input";
import { DEMO_BLOCKED_MESSAGE } from "@/lib/demo";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다.
// 카테고리는 이 앱을 쓰는(허용된) 사용자가 함께 쓰는 목록이다.

const PG_UNIQUE_VIOLATION = "23505";

export type CategoryResult = { ok: true; message?: string } | { ok: false; error: string };

const NOT_FOUND = "이미 지워졌거나 없는 카테고리예요.";
const DUPLICATE = "같은 이름의 카테고리가 이미 있어요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function refresh() {
  // 카테고리는 입력 칸과 내역 화면 모두에서 쓴다.
  revalidatePath("/settings/categories");
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/new");
}

export async function createCategory(
  type: string,
  icon: string,
  name: string,
): Promise<CategoryResult> {
  if ((await requireUser()).isDemo) return { ok: false, error: DEMO_BLOCKED_MESSAGE };
  if (!isTransactionType(type)) return { ok: false, error: "수입 또는 지출을 선택해 주세요." };
  const parsed = parseCategoryInput(name, icon);
  if (!parsed.ok) return parsed;

  try {
    await getDb().query(
      `INSERT INTO categories (type, name, icon, sort_order)
       VALUES ($1, $2, $3,
               COALESCE((SELECT max(sort_order) FROM categories WHERE type = $1), 0) + 1)`,
      [type, parsed.value.name, parsed.value.icon],
    );
  } catch (error) {
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      return { ok: false, error: DUPLICATE };
    }
    console.error("카테고리 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

export async function updateCategory(
  id: number,
  icon: string,
  name: string,
): Promise<CategoryResult> {
  if ((await requireUser()).isDemo) return { ok: false, error: DEMO_BLOCKED_MESSAGE };
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const parsed = parseCategoryInput(name, icon);
  if (!parsed.ok) return parsed;

  try {
    const result = await getDb().query(
      "UPDATE categories SET name = $1, icon = $2 WHERE id = $3",
      [parsed.value.name, parsed.value.icon, id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) {
      return { ok: false, error: DUPLICATE };
    }
    console.error("카테고리 수정 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/** 같은 유형의 보이는 카테고리 안에서 한 칸 위/아래로 옮긴다. */
export async function moveCategory(
  id: number,
  direction: "up" | "down",
): Promise<CategoryResult> {
  if ((await requireUser()).isDemo) return { ok: false, error: DEMO_BLOCKED_MESSAGE };
  if (parseId(String(id)) === null || (direction !== "up" && direction !== "down")) {
    return { ok: false, error: NOT_FOUND };
  }

  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: number }>(
      `SELECT id FROM categories
        WHERE type = (SELECT type FROM categories WHERE id = $1)
          AND archived_at IS NULL
        ORDER BY sort_order, id
          FOR UPDATE`,
      [id],
    );
    const ids = rows.map((row) => row.id);
    const index = ids.indexOf(id);
    if (index === -1) {
      await client.query("ROLLBACK");
      return { ok: false, error: NOT_FOUND };
    }
    const target = direction === "up" ? index - 1 : index + 1;
    if (target >= 0 && target < ids.length) {
      [ids[index], ids[target]] = [ids[target], ids[index]];
      // 같은 값이 겹쳐 있어도 순서가 확실해지도록 1부터 다시 매긴다.
      await client.query(
        `UPDATE categories c SET sort_order = v.ord
           FROM unnest($1::int[], $2::int[]) AS v(id, ord)
          WHERE c.id = v.id`,
        [ids, ids.map((_, i) => i + 1)],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("카테고리 순서 변경 실패", error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
  refresh();
  return { ok: true };
}

/**
 * 거래·생활비 사용 내역이 없으면 지우고, 있으면 지우지 않고 숨긴다(기존 내역과 통계를 지키기 위해).
 */
export async function removeCategory(id: number): Promise<CategoryResult> {
  if ((await requireUser()).isDemo) return { ok: false, error: DEMO_BLOCKED_MESSAGE };
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };

  const db = getDb();
  try {
    const deleted = await db.query(
      `DELETE FROM categories
        WHERE id = $1
          AND NOT EXISTS (SELECT 1 FROM transactions WHERE category_id = $1)
          AND NOT EXISTS (SELECT 1 FROM living_expenses WHERE category_id = $1)`,
      [id],
    );
    if ((deleted.rowCount ?? 0) > 0) {
      refresh();
      return { ok: true, message: "카테고리를 삭제했어요." };
    }
  } catch (error) {
    // 확인과 삭제 사이에 거래가 생긴 경우도 아래 '숨기기'로 처리한다.
    if ((error as { code?: string }).code !== PG_FOREIGN_KEY_VIOLATION) {
      console.error("카테고리 삭제 실패", error);
      return { ok: false, error: FAILED };
    }
  }

  try {
    const archived = await db.query(
      "UPDATE categories SET archived_at = COALESCE(archived_at, now()) WHERE id = $1",
      [id],
    );
    if ((archived.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("카테고리 숨기기 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return {
    ok: true,
    message: "이 카테고리로 입력한 거래나 생활비 사용 내역이 있어 삭제하지 않고 숨겼어요. 기존 내역과 통계는 그대로예요.",
  };
}

export async function restoreCategory(id: number): Promise<CategoryResult> {
  if ((await requireUser()).isDemo) return { ok: false, error: DEMO_BLOCKED_MESSAGE };
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };

  try {
    // 다시 보이게 할 때는 같은 유형의 맨 뒤에 둔다.
    const result = await getDb().query(
      `UPDATE categories
          SET archived_at = NULL,
              sort_order = COALESCE(
                (SELECT max(sort_order) FROM categories c2
                  WHERE c2.type = categories.type AND c2.archived_at IS NULL), 0) + 1
        WHERE id = $1 AND archived_at IS NOT NULL`,
      [id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("카테고리 복원 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}
