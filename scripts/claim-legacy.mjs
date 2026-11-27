// 로그인 도입 전에 만든 거래(user_id가 NULL)를 지금 가입된 사용자에게 연결한다.
// 사용자가 정확히 한 명일 때만 실행한다. 사용법: npm run db:claim
import pg from "pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL이 없습니다. .env.local을 확인하세요.");
  process.exit(1);
}

const client = new pg.Client({ connectionString });
try {
  await client.connect();
  const users = (await client.query('SELECT id, email FROM "user"')).rows;
  if (users.length !== 1) {
    console.error(
      `사용자가 ${users.length}명입니다. 한 명일 때만 실행할 수 있어요. 먼저 로그인으로 가입해 주세요.`,
    );
    process.exitCode = 1;
  } else {
    const legacy = (
      await client.query("SELECT count(*)::int AS n FROM transactions WHERE user_id IS NULL")
    ).rows[0].n;
    if (legacy === 0) {
      console.log("연결할 이전 거래가 없습니다.");
    } else {
      await client.query("UPDATE transactions SET user_id = $1 WHERE user_id IS NULL", [users[0].id]);
      console.log(`이전 거래 ${legacy}건을 ${users[0].email} 계정에 연결했습니다.`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
