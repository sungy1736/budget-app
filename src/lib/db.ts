import "server-only";
import { Pool } from "pg";

// PostgreSQL 오류 코드: 외래 키 위반(카테고리가 없거나 거래 유형과 다름)
export const PG_FOREIGN_KEY_VIOLATION = "23503";

// 개발 중 핫 리로드로 연결이 계속 늘어나지 않도록 풀을 전역에 보관한다.
const globalForPg = globalThis as unknown as { pgPool?: Pool };

// 요청 시점에 만든다. 모듈을 불러오는 것만으로는 DATABASE_URL이 필요하지 않다.
export function getDb(): Pool {
  if (!globalForPg.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL이 설정되지 않았습니다. .env.local을 확인하세요.");
    }
    const pool = new Pool({
      connectionString,
      max: 5,
      // 기본값(10초)에서는 잠깐만 쉬어도 연결을 닫아, 화면을 옮길 때마다 연결을 처음부터 다시 맺느라
      // 0.5초 가까이 더 걸린다(원격 DB 기준). 5분 동안 유지해 이미 맺은 연결을 재사용한다.
      idleTimeoutMillis: 5 * 60 * 1000,
      keepAlive: true,
      connectionTimeoutMillis: 15_000,
    });
    // DB가 오래 쉬다가 연결을 끊으면 사용 중이 아닌 연결에서 오류가 올라온다. 처리하지 않으면 서버가 종료되므로
    // 기록만 남긴다(끊어진 연결은 풀이 알아서 버리고, 다음 요청에서 새로 맺는다).
    pool.on("error", (error) => {
      console.error("DB 유휴 연결 오류", error.message);
    });
    globalForPg.pgPool = pool;
  }
  return globalForPg.pgPool;
}
