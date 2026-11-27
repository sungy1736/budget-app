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
    globalForPg.pgPool = new Pool({ connectionString, max: 5 });
  }
  return globalForPg.pgPool;
}
