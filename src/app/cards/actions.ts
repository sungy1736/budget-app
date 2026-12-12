"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import {
  cardKey,
  markNewRows,
  MAX_LABEL_LENGTH,
  MAX_IMPORT_ROWS,
  MAX_NOTE_LENGTH,
  parseImportRows,
  type ImportRow,
} from "@/lib/card-import";
import { suggestLabel } from "@/lib/card-labels";
import { isMonth, isValidDate } from "@/lib/date";
import { syncStatementExpense, type ExpenseSync, type ExpenseTarget } from "@/lib/card-expense";
import { PG_FOREIGN_KEY_VIOLATION } from "@/lib/db";
import { countExistingByKey, getLabelRules } from "@/lib/cards";
import { isAllowedNote } from "@/lib/card-notes";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고, 브라우저가 보낸 값을 다시 검증한다.
// 엑셀 파일은 서버로 오지 않는다. 브라우저가 읽어 만든 줄(JSON)만 받는다.
// 수정·삭제는 WHERE 조건(user_id)으로 "내 내역"만 다루고, 남의 id는 "없는 내역"과 똑같이 응답한다.

/** 지원하는 카드사. 카드사를 늘릴 때는 여기와 src/lib/card-parsers에 추가한다. */
const ISSUERS = ["kb", "hyundai"] as const;
const NOTE_NOT_ALLOWED = "설정 > 카드 비고에 있는 값만 고를 수 있어요.";
type Issuer = (typeof ISSUERS)[number];

function parseIssuer(value: unknown): Issuer | null {
  return ISSUERS.find((issuer) => issuer === value) ?? null;
}

const NOT_FOUND = "이미 삭제되었거나 없는 내역이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

/** 내역(지출)에도 등록하는 요청의 값을 검증한다. 요청하지 않았으면 null, 값이 이상하면 "invalid". */
function parseExpenseTarget(input: unknown): ExpenseTarget | null | "invalid" {
  if (input === null || input === undefined) return null;
  const value = input as Record<string, unknown>;
  const { categoryId, date } = value;
  if (!isValidDate(date)) return "invalid";
  if (categoryId === "new") return { categoryId, date };
  if (typeof categoryId !== "number" || parseId(String(categoryId)) === null) return "invalid";
  return { categoryId, date };
}

/** 카드값 지출이 바뀌면 그 지출이 보이는 화면을 새로 그린다. */
function revalidateExpensePages() {
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/living");
}

export type PreviewItem = { isNew: boolean; label: string };
export type PreviewResult =
  | { ok: true; items: PreviewItem[] }
  | { ok: false; error: string };

/** 읽은 줄이 이미 등록된 것인지(새 내역인지)와 추천 분류를 알려 준다. 아무것도 저장하지 않는다. */
export async function previewCardImport(
  issuerInput: string,
  rowsInput: unknown,
): Promise<PreviewResult> {
  const user = await requireUser();
  const issuer = parseIssuer(issuerInput);
  if (!issuer) return { ok: false, error: "지원하지 않는 카드사예요." };
  const parsed = parseImportRows(rowsInput);
  if (!parsed.ok) return parsed;

  try {
    const dates = parsed.rows.map((row) => row.usedOn).sort();
    const [existing, rules] = await Promise.all([
      countExistingByKey(user.id, issuer, dates[0], dates[dates.length - 1]),
      getLabelRules(user.id),
    ]);
    const isNew = markNewRows(issuer, parsed.rows, existing);
    return {
      ok: true,
      items: parsed.rows.map((row, index) => ({
        isNew: isNew[index],
        label: suggestLabel(row.merchant, row.kind, rules),
      })),
    };
  } catch (error) {
    console.error("카드내역 미리보기 실패", error);
    return { ok: false, error: FAILED };
  }
}

export type ImportResult =
  | {
      ok: true;
      inserted: number;
      skipped: number;
      /** 저장한 내역이 속한 청구월("YYYY-MM") */
      billingMonth: string;
      /** 내역(지출)에도 등록하도록 요청했을 때의 결과. 요청하지 않았으면 null */
      expense: ExpenseSync | null;
    }
  | { ok: false; error: string };

/**
 * 새 내역만 저장한다. 내역은 이용일이 아니라 사용자가 정한 청구월("YYYY-MM")에 속한다. 이미 등록된 줄인지는 여기서 다시 계산한다(브라우저의 판단을 믿지 않는다).
 * 같은 파일을 두 번 거의 동시에 올려도 이중으로 들어가지 않도록 사용자별로 잠근 채 확인하고 저장한다.
 */
export async function importCardRows(
  issuerInput: string,
  rowsInput: unknown,
  billingMonthInput: unknown,
  expenseInput: unknown = null,
): Promise<ImportResult> {
  const user = await requireUser();
  const issuer = parseIssuer(issuerInput);
  if (!issuer) return { ok: false, error: "지원하지 않는 카드사예요." };
  if (!isMonth(billingMonthInput)) return { ok: false, error: "청구월이 올바르지 않아요." };
  const billingMonth = billingMonthInput;
  const target = parseExpenseTarget(expenseInput);
  if (target === "invalid") return { ok: false, error: "내역에 등록할 카테고리와 날짜를 확인해 주세요." };
  // 내역에도 등록하는 경우에는 새 줄이 하나도 없어도 된다(이미 등록한 카드내역의 합계만 내역에 올릴 때).
  const parsed =
    target && Array.isArray(rowsInput) && rowsInput.length === 0
      ? ({ ok: true, rows: [] } as { ok: true; rows: ImportRow[] })
      : parseImportRows(rowsInput);
  if (!parsed.ok) return parsed;

  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`card-import:${user.id}`]);

    let fresh: ImportRow[] = [];
    if (parsed.rows.length > 0) {
      const dates = parsed.rows.map((row) => row.usedOn).sort();
      const { rows: existingRows } = await client.query<{
        usedOn: string;
        merchant: string;
        amount: number;
        kind: string;
        n: number;
      }>(
        `SELECT used_on::text AS "usedOn", merchant, amount, kind, COUNT(*)::int AS n
           FROM card_transactions
          WHERE user_id = $1 AND issuer = $2 AND used_on >= $3 AND used_on <= $4
          GROUP BY used_on, merchant, amount, kind`,
        [user.id, issuer, dates[0], dates[dates.length - 1]],
      );
      const existing = new Map(existingRows.map((row) => [cardKey(issuer, row), row.n]));
      const isNew = markNewRows(issuer, parsed.rows, existing);
      fresh = parsed.rows.filter((_, index) => isNew[index]);
    }

    if (fresh.length > 0) {
      await client.query(
        `INSERT INTO card_transactions (user_id, issuer, billing_month, used_on, merchant, amount, kind, label)
         SELECT $1, $2, $8, t.used_on, t.merchant, t.amount, t.kind, t.label
           FROM unnest($3::date[], $4::text[], $5::int[], $6::text[], $7::text[])
                AS t(used_on, merchant, amount, kind, label)`,
        [
          user.id,
          issuer,
          fresh.map((row) => row.usedOn),
          fresh.map((row) => row.merchant),
          fresh.map((row) => row.amount),
          fresh.map((row) => row.kind),
          fresh.map((row) => row.label),
          billingMonth,
        ],
      );

      // 정해 준 분류는 가맹점별로 기억해, 다음 업로드부터 자동으로 붙는다(같은 가맹점이면 마지막 선택이 남는다).
      const rules = new Map<string, string>();
      for (const row of fresh) if (row.label) rules.set(row.merchant, row.label);
      if (rules.size > 0) {
        await client.query(
          `INSERT INTO card_label_rules (user_id, merchant, label)
           SELECT $1, t.merchant, t.label FROM unnest($2::text[], $3::text[]) AS t(merchant, label)
           ON CONFLICT (user_id, merchant) DO UPDATE SET label = EXCLUDED.label`,
          [user.id, [...rules.keys()], [...rules.values()]],
        );
      }
    }

    // 내역(지출)에도 등록: 이 카드사·청구월의 카드내역 합계를 지출 한 건으로 맞춘다.
    const expense = target ? await syncStatementExpense(client, user.id, issuer, billingMonth, target) : null;
    await client.query("COMMIT");

    revalidatePath("/cards");
    if (expense) revalidateExpensePages();
    return {
      ok: true,
      inserted: fresh.length,
      skipped: parsed.rows.length - fresh.length,
      billingMonth,
      expense,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if ((error as { code?: string }).code === PG_FOREIGN_KEY_VIOLATION) {
      return { ok: false, error: "선택한 카테고리를 사용할 수 없어요. 다시 선택해 주세요." };
    }
    console.error("카드내역 저장 실패", error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
}

export type CardResult = { ok: true } | { ok: false; error: string };

/** 한 줄의 분류를 바꾼다. 같은 가맹점의 다음 업로드에도 이 분류가 붙도록 기억해 둔다(비우면 기억도 지운다). */
export async function updateCardLabel(id: number, labelInput: string): Promise<CardResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const label = typeof labelInput === "string" ? labelInput.trim() : "";
  if (label.length > MAX_LABEL_LENGTH) {
    return { ok: false, error: `분류는 ${MAX_LABEL_LENGTH}자 이하로 입력해 주세요.` };
  }

  try {
    const { rows } = await getDb().query<{ merchant: string }>(
      "UPDATE card_transactions SET label = $1 WHERE id = $2 AND user_id = $3 RETURNING merchant",
      [label, id, user.id],
    );
    if (rows.length === 0) return { ok: false, error: NOT_FOUND };
    if (label) {
      await getDb().query(
        `INSERT INTO card_label_rules (user_id, merchant, label) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, merchant) DO UPDATE SET label = EXCLUDED.label`,
        [user.id, rows[0].merchant, label],
      );
    } else {
      await getDb().query("DELETE FROM card_label_rules WHERE user_id = $1 AND merchant = $2", [
        user.id,
        rows[0].merchant,
      ]);
    }
  } catch (error) {
    console.error("카드내역 분류 변경 실패", error);
    return { ok: false, error: FAILED };
  }
  revalidatePath("/cards");
  return { ok: true };
}

/**
 * 한 줄의 비고(카드를 쓴 사람)를 바꾼다. 설정한 선택지 중 하나이거나 빈 값("선택없음")만 받는다.
 * 분류와 달리 가맹점별로 기억하지 않는다.
 */
export async function updateCardNote(id: number, noteInput: string): Promise<CardResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
  const note = typeof noteInput === "string" ? noteInput.trim() : "";
  if (note.length > MAX_NOTE_LENGTH || !(await isAllowedNote(user.id, note))) {
    return { ok: false, error: NOTE_NOT_ALLOWED };
  }

  try {
    const result = await getDb().query(
      "UPDATE card_transactions SET note = $1 WHERE id = $2 AND user_id = $3",
      [note, id, user.id],
    );
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("카드내역 비고 변경 실패", error);
    return { ok: false, error: FAILED };
  }
  revalidatePath("/cards");
  return { ok: true };
}

export type BulkNoteResult = { ok: true; count: number } | { ok: false; error: string };

/**
 * 고른 여러 줄의 비고를 한 번에 바꾼다. 설정한 선택지 중 하나이거나 빈 값("선택없음")만 받고,
 * 내 줄만 바뀐다(다른 사람 줄의 id가 섞여 있어도 건너뛴다).
 */
export async function updateCardNotes(ids: unknown, noteInput: unknown): Promise<BulkNoteResult> {
  const user = await requireUser();
  if (!Array.isArray(ids) || ids.length === 0) return { ok: false, error: "바꿀 내역을 선택해 주세요." };
  if (ids.length > MAX_IMPORT_ROWS) {
    return { ok: false, error: `한 번에 ${MAX_IMPORT_ROWS}건까지 바꿀 수 있어요.` };
  }
  const cleanIds: number[] = [];
  for (const id of ids) {
    if (typeof id !== "number" || parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };
    cleanIds.push(id);
  }
  const note = typeof noteInput === "string" ? noteInput.trim() : "";
  if (note.length > MAX_NOTE_LENGTH || !(await isAllowedNote(user.id, note))) {
    return { ok: false, error: NOTE_NOT_ALLOWED };
  }

  try {
    const result = await getDb().query(
      "UPDATE card_transactions SET note = $1 WHERE user_id = $2 AND id = ANY($3::int[])",
      [note, user.id, cleanIds],
    );
    revalidatePath("/cards");
    return { ok: true, count: result.rowCount ?? 0 };
  } catch (error) {
    console.error("카드내역 비고 일괄 변경 실패", error);
    return { ok: false, error: FAILED };
  }
}

export async function deleteCardTransaction(id: number): Promise<CardResult> {
  const user = await requireUser();
  if (parseId(String(id)) === null) return { ok: false, error: NOT_FOUND };

  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    // 가져오기와 같은 잠금을 써서, 합계를 다시 계산하는 일이 서로 엇갈리지 않게 한다.
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`card-import:${user.id}`]);
    const { rows } = await client.query<{ issuer: string; billing_month: string }>(
      "DELETE FROM card_transactions WHERE id = $1 AND user_id = $2 RETURNING issuer, billing_month",
      [id, user.id],
    );
    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return { ok: false, error: NOT_FOUND };
    }
    // 이 달 카드값이 내역에 지출로 올라가 있으면 새 합계로 금액을 고친다(합계가 0 이하면 그 지출을 지운다).
    const expense = await syncStatementExpense(client, user.id, rows[0].issuer, rows[0].billing_month, null);
    await client.query("COMMIT");
    if (expense.status === "updated" || expense.status === "removed") revalidateExpensePages();
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("카드내역 삭제 실패", error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
  revalidatePath("/cards");
  return { ok: true };
}
