import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { DEFAULT_PERIOD_SETTINGS, type PeriodSettings } from "@/lib/period";

/**
 * 그 사용자의 기간 설정(시작일·기본 한 달 생활비·달별 예외). 설정이 없으면 달력 월(시작일 1일)이다.
 * 같은 요청 안에서는 한 번만 읽는다(cache). userId는 로그인 세션에서 얻은 값만 넘긴다.
 */
export const getPeriodSettings = cache(async (userId: string): Promise<PeriodSettings> => {
  const db = getDb();
  const [base, overrides] = await Promise.all([
    db.query<{ start_day: number; living_budget: number | null }>(
      "SELECT start_day, living_budget FROM period_settings WHERE user_id = $1",
      [userId],
    ),
    db.query<{ period_key: string; start_date: string | null; living_budget: number | null }>(
      `SELECT period_key, start_date::text AS start_date, living_budget
         FROM period_overrides WHERE user_id = $1`,
      [userId],
    ),
  ]);
  return {
    startDay: base.rows[0]?.start_day ?? DEFAULT_PERIOD_SETTINGS.startDay,
    livingBudget: base.rows[0]?.living_budget ?? null,
    overrides: Object.fromEntries(
      overrides.rows.map((row) => [row.period_key, { startDate: row.start_date, livingBudget: row.living_budget }]),
    ),
  };
});
