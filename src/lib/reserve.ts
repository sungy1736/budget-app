import "server-only";
import { getDb } from "@/lib/db";
import { summarizeReserve, type ReserveEntry, type ReserveSettings, type ReserveSummary } from "@/lib/reserve-calc";

// 비상금 조회. 모두 user_id 조건으로 실행한다.
// userId는 화면에서 받지 않고, 로그인 세션(requireUser)에서 얻은 값만 넘겨야 한다.

/** 화면에 보여 주는 최근 기록 개수(합계·잔액은 전체 기록으로 계산한다) */
export const RESERVE_LIST_LIMIT = 300;

export type ReserveData = {
  settings: ReserveSettings;
  summary: ReserveSummary;
  /** 최신 날짜 순 */
  entries: ReserveEntry[];
  /** 전체 기록 수(화면에는 최근 RESERVE_LIST_LIMIT개만 담긴다) */
  entryCount: number;
};

/** 비상금 설정과 기록을 가져온다. 아직 시작 금액을 정하지 않았으면 null */
export async function getReserve(userId: string): Promise<ReserveData | null> {
  const { rows: settingRows } = await getDb().query<{ startAmount: number; startDate: string; goal: number | null }>(
    `SELECT start_amount AS "startAmount", start_date::text AS "startDate", goal
       FROM reserve_settings WHERE user_id = $1`,
    [userId],
  );
  if (settingRows.length === 0) return null;
  const settings: ReserveSettings = settingRows[0];

  const [totals, list] = await Promise.all([
    getDb().query<{ totalIn: string; totalOut: string; n: number }>(
      `SELECT COALESCE(SUM(amount) FILTER (WHERE kind = 'in'), 0)::bigint AS "totalIn",
              COALESCE(SUM(amount) FILTER (WHERE kind = 'out'), 0)::bigint AS "totalOut",
              COUNT(*)::int AS n
         FROM reserve_entries WHERE user_id = $1`,
      [userId],
    ),
    // 잔액은 날짜·입력 순서대로 쌓아 계산하고(창 함수), 화면에는 최신 순으로 보여 준다.
    getDb().query<{ id: number; kind: "in" | "out"; amount: number; occurredOn: string; memo: string; balanceAfter: string }>(
      `SELECT * FROM (
         SELECT id, kind, amount, occurred_on::text AS "occurredOn", memo,
                ($2::bigint + SUM(CASE WHEN kind = 'in' THEN amount ELSE -amount END)
                                OVER (ORDER BY occurred_on, id))::bigint AS "balanceAfter"
           FROM reserve_entries WHERE user_id = $1
       ) t
       ORDER BY "occurredOn" DESC, id DESC
       LIMIT $3`,
      [userId, settings.startAmount, RESERVE_LIST_LIMIT],
    ),
  ]);

  // bigint는 문자열로 오므로 숫자로 바꾼다(금액 상한 20억 × 기록 수 상한이라도 안전한 정수 범위 안이다).
  const total = totals.rows[0];
  return {
    settings,
    summary: summarizeReserve(settings, Number(total.totalIn), Number(total.totalOut)),
    entries: list.rows.map((row) => ({ ...row, balanceAfter: Number(row.balanceAfter) })),
    entryCount: total.n,
  };
}
