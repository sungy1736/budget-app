import "server-only";
import { getDb } from "@/lib/db";
import { DEMO_HOURLY_LIMIT, DEMO_TTL_DAYS } from "@/lib/demo";
import { seedDemoData } from "@/lib/demo-seed";

// 데모 임시 사용자 관리. 데모 모드(DEMO_MODE=true)에서만 호출한다.

/** 만든 지 DEMO_TTL_DAYS일이 지난 임시 사용자를 지운다. 데이터는 ON DELETE CASCADE로 함께 지워진다. */
export async function deleteExpiredDemoUsers(): Promise<number> {
  const { rowCount } = await getDb().query(
    `DELETE FROM "user" WHERE "isAnonymous" AND "createdAt" < now() - make_interval(days => $1)`,
    [DEMO_TTL_DAYS],
  );
  return rowCount ?? 0;
}

/** 최근 한 시간 동안 만든 임시 사용자가 한도를 넘었는지 */
export async function demoLimitReached(): Promise<boolean> {
  const { rows } = await getDb().query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM "user" WHERE "isAnonymous" AND "createdAt" > now() - interval '1 hour'`,
  );
  return rows[0].count >= DEMO_HOURLY_LIMIT;
}

/** 새 임시 사용자에게 예시 데이터를 채운다(한 트랜잭션). 실패하면 사용자도 지운다. */
export async function fillDemoUser(userId: string, today: string): Promise<void> {
  const client = await getDb().connect();
  try {
    await client.query("BEGIN");
    await seedDemoData(client, userId, today);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    await getDb().query(`DELETE FROM "user" WHERE id = $1 AND "isAnonymous"`, [userId]);
    throw error;
  } finally {
    client.release();
  }
}
