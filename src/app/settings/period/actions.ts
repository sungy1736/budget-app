"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { isMonth, isValidDate, shiftMonth } from "@/lib/date";
import { addDays, getPeriod, isPeriodOrderValid, periodStart, type PeriodOverride, type PeriodSettings } from "@/lib/period";
import { getPeriodSettings } from "@/lib/period-settings";
import { requireUser } from "@/lib/session";
import { MAX_AMOUNT } from "@/lib/transaction-input";

// 서버 액션은 화면 밖에서도 POST로 직접 호출할 수 있으므로,
// 처리 전에 항상 로그인한 사용자를 확인하고 받은 값을 다시 검증한다. 모두 user_id 조건으로 내 설정만 다룬다.

export type PeriodResult = { ok: true } | { ok: false; error: string };

const FAILED = "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

/** 기간이 바뀌면 달라지는 화면을 새로 그린다. */
function refresh() {
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/living");
  revalidatePath("/cards");
  revalidatePath("/settings/period");
}

/** 금액 입력("" = 비움 → null, 숫자(쉼표 허용) → 정수). 올바르지 않으면 "invalid" */
function parseBudget(input: unknown): number | null | "invalid" {
  const text = typeof input === "string" ? input.replace(/[,\s]/g, "") : typeof input === "number" ? String(input) : "";
  if (text === "") return null;
  if (!/^\d+$/.test(text)) return "invalid";
  const value = Number(text);
  return value <= MAX_AMOUNT ? value : "invalid";
}

/** 기본값(월 시작일·한 달 생활비)을 저장한다. */
export async function savePeriodDefaults(startDayInput: unknown, budgetInput: unknown): Promise<PeriodResult> {
  const user = await requireUser();
  const startDay = typeof startDayInput === "number" ? startDayInput : Number(String(startDayInput ?? "").trim());
  if (!Number.isInteger(startDay) || startDay < 1 || startDay > 28) {
    return { ok: false, error: "월 시작일은 1일부터 28일 사이로 입력해 주세요." };
  }
  const budget = parseBudget(budgetInput);
  if (budget === "invalid") return { ok: false, error: "한 달 생활비는 숫자로 입력해 주세요(비워 둘 수도 있어요)." };

  try {
    // 시작일을 바꾸면 이미 정해 둔 달별 시작일과 순서가 어긋날 수 있으니 먼저 확인한다.
    const current = await getPeriodSettings(user.id);
    const next: PeriodSettings = { ...current, startDay, livingBudget: budget };
    const conflict = Object.keys(next.overrides).find((key) => !isPeriodOrderValid(next, key));
    if (conflict) {
      return {
        ok: false,
        error: `이 시작일로 바꾸면 ${conflict.replace("-", "년 ")}월분의 시작일과 순서가 맞지 않아요. 그 달의 예외를 먼저 되돌려 주세요.`,
      };
    }
    await getDb().query(
      `INSERT INTO period_settings (user_id, start_day, living_budget, updated_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (user_id) DO UPDATE
         SET start_day = EXCLUDED.start_day, living_budget = EXCLUDED.living_budget, updated_at = now()`,
      [user.id, startDay, budget],
    );
  } catch (error) {
    console.error("기간 기본값 저장 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}

/**
 * 한 기간의 예외(시작일·종료일·한 달 생활비)를 저장한다. 시작일·생활비가 모두 기본값과 같으면 그 기간의 예외를 지운다.
 * 기간은 빈 날 없이 이어지므로, 종료일을 바꾸면 다음 기간의 시작일이 종료일 다음 날로 함께 바뀐다.
 * 시작일은 그 기간의 달이거나 바로 앞 달의 날짜여야 하고, 앞뒤 기간의 순서가 뒤집히면 저장하지 않는다.
 */
export async function savePeriodOverride(
  keyInput: unknown,
  startDateInput: unknown,
  endDateInput: unknown,
  budgetInput: unknown,
): Promise<PeriodResult> {
  const user = await requireUser();
  if (!isMonth(keyInput)) return { ok: false, error: "기간을 알 수 없어요." };
  const key = keyInput;
  const nextKey = shiftMonth(key, 1);
  const startText = typeof startDateInput === "string" ? startDateInput.trim() : "";
  const endText = typeof endDateInput === "string" ? endDateInput.trim() : "";
  if (startText !== "" && !isValidDate(startText)) return { ok: false, error: "시작일을 올바르게 입력해 주세요." };
  if (startText !== "" && ![key, shiftMonth(key, -1)].includes(startText.slice(0, 7))) {
    return { ok: false, error: "시작일은 그 기간의 달이거나 바로 앞 달의 날짜여야 해요." };
  }
  if (endText !== "" && !isValidDate(endText)) return { ok: false, error: "종료일을 올바르게 입력해 주세요." };
  const budget = parseBudget(budgetInput);
  if (budget === "invalid") return { ok: false, error: "한 달 생활비는 숫자로 입력해 주세요." };

  const client = await getDb().connect();
  try {
    const current = await getPeriodSettings(user.id);
    const defaults = { ...current, overrides: {} };

    // 이 기간의 새 예외
    const startDate = startText === "" || startText === periodStart(defaults, key) ? null : startText;
    const livingBudget = budget !== null && budget === current.livingBudget ? null : budget;
    const overrides: Record<string, PeriodOverride> = { ...current.overrides };
    const put = (target: string, value: PeriodOverride) => {
      if (value.startDate === null && value.livingBudget === null) delete overrides[target];
      else overrides[target] = value;
    };
    put(key, { startDate, livingBudget });

    // 종료일이 지금과 다르면 다음 기간의 시작일을 종료일 다음 날로 옮긴다.
    const currentEnd = getPeriod(current, key).lastDate;
    if (endText !== "" && endText !== currentEnd) {
      const nextStart = addDays(endText, 1);
      if (![nextKey, key].includes(nextStart.slice(0, 7))) {
        return { ok: false, error: "종료일은 그 기간의 달이거나 다음 달 초의 날짜여야 해요." };
      }
      put(nextKey, {
        startDate: nextStart === periodStart(defaults, nextKey) ? null : nextStart,
        livingBudget: current.overrides[nextKey]?.livingBudget ?? null,
      });
    }

    const next: PeriodSettings = { ...current, overrides };
    if (!isPeriodOrderValid(next, key) || !isPeriodOrderValid(next, nextKey)) {
      return {
        ok: false,
        error: "앞뒤 기간과 순서가 맞지 않아요. 시작일은 앞 기간의 시작일 뒤, 종료일은 시작일 뒤이면서 다음 기간이 끝나기 전이어야 해요.",
      };
    }

    // 이 기간과 다음 기간의 예외를 한꺼번에 저장한다(하나만 저장돼 기간에 빈 날이 생기지 않도록).
    await client.query("BEGIN");
    for (const target of [key, nextKey]) {
      const override = overrides[target];
      if (!override) {
        await client.query("DELETE FROM period_overrides WHERE user_id = $1 AND period_key = $2", [user.id, target]);
      } else {
        await client.query(
          `INSERT INTO period_overrides (user_id, period_key, start_date, living_budget)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id, period_key) DO UPDATE
             SET start_date = EXCLUDED.start_date, living_budget = EXCLUDED.living_budget`,
          [user.id, target, override.startDate, override.livingBudget],
        );
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("기간 예외 저장 실패", error);
    return { ok: false, error: FAILED };
  } finally {
    client.release();
  }
  refresh();
  return { ok: true };
}

/** 한 기간의 예외를 지워 기본값으로 되돌린다. */
export async function resetPeriodOverride(keyInput: unknown): Promise<PeriodResult> {
  const user = await requireUser();
  if (!isMonth(keyInput)) return { ok: false, error: "기간을 알 수 없어요." };
  try {
    await getDb().query("DELETE FROM period_overrides WHERE user_id = $1 AND period_key = $2", [user.id, keyInput]);
  } catch (error) {
    console.error("기간 예외 삭제 실패", error);
    return { ok: false, error: FAILED };
  }
  refresh();
  return { ok: true };
}
