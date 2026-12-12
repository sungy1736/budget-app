"use server";

import type { PoolClient } from "pg";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { todayInSeoul } from "@/lib/date";
import type { InvestmentKind } from "@/lib/investment-calc";
import {
  MAX_INVESTMENTS,
  MAX_INVESTMENT_ENTRIES,
  parseEntryInput,
  parseInvestmentInput,
  parseValuationInput,
} from "@/lib/investment-input";
import { createLinkedExpense, deleteLinkedExpense, updateLinkedExpense } from "@/lib/linked-expense";
import { requireUser } from "@/lib/session";
import { parseId } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다. 모두 user_id 조건으로 내 기록만 다룬다.
// 매수·납입은 내역에도 지출('저축&투자')로 함께 기록하고, 고치거나 지우면 그 지출도 함께 바꾼다.

export type InvestResult = { ok: true } | { ok: false; error: string };

const NOT_FOUND = "이미 지워졌거나 없는 항목이에요.";
const FAILED = "처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function refresh() {
  revalidatePath("/invest");
  // 매수·납입은 내역 지출로도 들어가므로 홈·전체 내역도 달라진다.
  revalidatePath("/");
  revalidatePath("/history");
}

function isId(id: unknown): id is number {
  return typeof id === "number" && parseId(String(id)) !== null;
}

async function inTransaction(work: (client: PoolClient) => Promise<InvestResult>, label: string): Promise<InvestResult> {
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query(result.ok ? "COMMIT" : "ROLLBACK");
    if (result.ok) refresh();
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(label, error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
}

type Owned = { kind: InvestmentKind; trackUnits: boolean; name: string };

async function findInvestment(client: PoolClient, id: number, userId: string): Promise<Owned | null> {
  const { rows } = await client.query<Owned>(
    `SELECT kind, track_units AS "trackUnits", name FROM investments WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return rows[0] ?? null;
}

function memoFor(item: Owned): string {
  return item.kind === "usd" ? `${item.name} 납입` : `${item.name} 매수`;
}

// ---- 항목 ----

export async function createInvestment(input: unknown): Promise<InvestResult> {
  const user = await requireUser();
  const parsed = parseInvestmentInput(input);
  if (!parsed.ok) return parsed;
  const value = parsed.value;
  try {
    const { rows } = await getDb().query<{ n: number }>("SELECT COUNT(*)::int AS n FROM investments WHERE user_id = $1", [
      user.id,
    ]);
    if (rows[0].n >= MAX_INVESTMENTS) return { ok: false, error: `투자 항목은 ${MAX_INVESTMENTS}개까지 등록할 수 있어요.` };
    await getDb().query(
      `INSERT INTO investments (user_id, kind, name, company, track_units, monthly_cents)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [user.id, value.kind, value.name, value.company, value.trackUnits, value.monthlyCents],
    );
  } catch (error) {
    console.error("투자 항목 추가 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/** 이름·회사·매달 달러만 고친다(종류와 수량 기록 여부는 바꾸지 않는다). */
export async function updateInvestment(id: unknown, input: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(id)) return { ok: false, error: NOT_FOUND };
  return inTransaction(async (client) => {
    const item = await findInvestment(client, id, user.id);
    if (!item) return { ok: false, error: NOT_FOUND };
    const parsed = parseInvestmentInput({ ...(input as object), kind: item.kind, trackUnits: item.trackUnits });
    if (!parsed.ok) return parsed;
    await client.query(
      `UPDATE investments SET name = $1, company = $2, monthly_cents = $3 WHERE id = $4 AND user_id = $5`,
      [parsed.value.name, parsed.value.company, parsed.value.monthlyCents, id, user.id],
    );
    return { ok: true };
  }, "투자 항목 수정 실패");
}

/** 항목과 기록을 지운다. 내역에 들어간 지출은 실제로 나간 돈이라 그대로 남긴다. */
export async function deleteInvestment(id: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(id)) return { ok: false, error: NOT_FOUND };
  try {
    const result = await getDb().query("DELETE FROM investments WHERE id = $1 AND user_id = $2", [id, user.id]);
    if ((result.rowCount ?? 0) === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("투자 항목 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/** 현재가·평가금액·환율(+해지환급금)을 입력한다. 입력한 날짜(오늘)를 함께 남긴다. */
export async function saveValuation(id: unknown, input: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(id)) return { ok: false, error: NOT_FOUND };
  return inTransaction(async (client) => {
    const item = await findInvestment(client, id, user.id);
    if (!item) return { ok: false, error: NOT_FOUND };
    const parsed = parseValuationInput(item.kind, item.trackUnits, input);
    if (!parsed.ok) return parsed;
    const v = parsed.value;
    await client.query(
      `UPDATE investments
          SET current_price = $1, current_value = $2, usd_rate_x100 = $3, surrender_cents = $4,
              valued_on = $5
        WHERE id = $6 AND user_id = $7`,
      [v.currentPrice, v.currentValue, v.usdRateX100, v.surrenderCents, todayInSeoul(), id, user.id],
    );
    return { ok: true };
  }, "현재가 저장 실패");
}

// ---- 매수·매도·납입 ----

export async function addEntry(investmentId: unknown, input: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(investmentId)) return { ok: false, error: NOT_FOUND };
  return inTransaction(async (client) => {
    const item = await findInvestment(client, investmentId, user.id);
    if (!item) return { ok: false, error: NOT_FOUND };
    const parsed = parseEntryInput(item.kind, item.trackUnits, input);
    if (!parsed.ok) return parsed;
    const entry = parsed.value;
    const { rows } = await client.query<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM investment_entries WHERE investment_id = $1",
      [investmentId],
    );
    if (rows[0].n >= MAX_INVESTMENT_ENTRIES) {
      return { ok: false, error: `기록은 항목마다 ${MAX_INVESTMENT_ENTRIES}건까지 남길 수 있어요.` };
    }
    // 매수·납입은 내역에도 지출로 남긴다(달러 상품은 매달 고정, 주식은 변동). 매도는 남기지 않는다.
    const transactionId =
      entry.side === "buy"
        ? await createLinkedExpense(client, user.id, {
            amount: entry.amount,
            date: entry.tradedOn,
            memo: memoFor(item),
            kind: item.kind === "usd" ? "fixed" : "variable",
          })
        : null;
    await client.query(
      `INSERT INTO investment_entries (investment_id, user_id, side, traded_on, amount, units, usd_cents, transaction_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [investmentId, user.id, entry.side, entry.tradedOn, entry.amount, entry.units, entry.usdCents, transactionId],
    );
    return { ok: true };
  }, "투자 기록 추가 실패");
}

export async function updateEntry(entryId: unknown, input: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(entryId)) return { ok: false, error: NOT_FOUND };
  return inTransaction(async (client) => {
    const { rows } = await client.query<Owned & { transactionId: number | null; investmentId: number }>(
      `SELECT i.kind, i.track_units AS "trackUnits", i.name, e.transaction_id AS "transactionId", i.id AS "investmentId"
         FROM investment_entries e JOIN investments i ON i.id = e.investment_id
        WHERE e.id = $1 AND e.user_id = $2 AND i.user_id = $2`,
      [entryId, user.id],
    );
    const found = rows[0];
    if (!found) return { ok: false, error: NOT_FOUND };
    const parsed = parseEntryInput(found.kind, found.trackUnits, input);
    if (!parsed.ok) return parsed;
    const entry = parsed.value;

    let transactionId = found.transactionId;
    if (entry.side === "buy" && transactionId !== null) {
      await updateLinkedExpense(client, user.id, transactionId, entry.amount, entry.tradedOn);
    } else if (entry.side === "buy") {
      // 매도였던 기록을 매수로 바꾸면 내역 지출을 새로 만든다.
      transactionId = await createLinkedExpense(client, user.id, {
        amount: entry.amount,
        date: entry.tradedOn,
        memo: memoFor(found),
        kind: found.kind === "usd" ? "fixed" : "variable",
      });
    } else if (transactionId !== null) {
      // 매수였던 기록을 매도로 바꾸면 내역 지출을 지운다(먼저 연결을 끊어 이 기록이 함께 지워지지 않게 한다).
      await client.query("UPDATE investment_entries SET transaction_id = NULL WHERE id = $1", [entryId]);
      await deleteLinkedExpense(client, user.id, transactionId);
      transactionId = null;
    }
    await client.query(
      `UPDATE investment_entries
          SET side = $1, traded_on = $2, amount = $3, units = $4, usd_cents = $5, transaction_id = $6
        WHERE id = $7 AND user_id = $8`,
      [entry.side, entry.tradedOn, entry.amount, entry.units, entry.usdCents, transactionId, entryId, user.id],
    );
    return { ok: true };
  }, "투자 기록 수정 실패");
}

/** 기록을 지운다. 연결된 내역 지출도 함께 지운다. */
export async function deleteEntry(entryId: unknown): Promise<InvestResult> {
  const user = await requireUser();
  if (!isId(entryId)) return { ok: false, error: NOT_FOUND };
  return inTransaction(async (client) => {
    const { rows } = await client.query<{ transactionId: number | null }>(
      `DELETE FROM investment_entries WHERE id = $1 AND user_id = $2 RETURNING transaction_id AS "transactionId"`,
      [entryId, user.id],
    );
    if (rows.length === 0) return { ok: false, error: NOT_FOUND };
    if (rows[0].transactionId !== null) await deleteLinkedExpense(client, user.id, rows[0].transactionId);
    return { ok: true };
  }, "투자 기록 삭제 실패");
}

