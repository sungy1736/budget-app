import "server-only";
import type { PoolClient } from "pg";
import { shiftMonth } from "@/lib/date";
import { createLinkedExpense } from "@/lib/linked-expense";

// 데모 사용자에게 채워 넣는 가짜 데이터. 오늘을 기준으로 지난 두 달과 이번 달(오늘까지)을 채운다.
// 실제 사람·카드번호와 무관한 예시 값만 쓴다. 호출하는 쪽이 DB 트랜잭션 안에서 부른다.

type Category = { id: number; name: string; type: "income" | "expense" };

/** 데모에 필요한 카테고리. 없으면 만든다(있으면 그대로 쓴다). */
const NEEDED: { type: "income" | "expense"; name: string; icon: string }[] = [
  { type: "income", name: "급여", icon: "💼" },
  { type: "income", name: "부수입", icon: "💵" },
  { type: "expense", name: "생활비", icon: "💰" },
  { type: "expense", name: "주거/통신", icon: "🏠" },
  { type: "expense", name: "교통", icon: "🚌" },
  { type: "expense", name: "경조사", icon: "🔗" },
  { type: "expense", name: "카드값", icon: "💳" },
  { type: "expense", name: "식비", icon: "🍚" },
  { type: "expense", name: "카페/간식", icon: "☕" },
  { type: "expense", name: "문화/여가", icon: "🎬" },
];

async function ensureCategories(client: PoolClient): Promise<Map<string, number>> {
  for (const category of NEEDED) {
    await client.query(
      `INSERT INTO categories (type, name, icon, sort_order)
       VALUES ($1, $2, $3, COALESCE((SELECT max(sort_order) FROM categories WHERE type = $1), 0) + 1)
       ON CONFLICT (type, name) DO NOTHING`,
      [category.type, category.name, category.icon],
    );
  }
  const { rows } = await client.query<Category>(`SELECT id, name, type FROM categories`);
  return new Map(rows.map((row) => [`${row.type}:${row.name}`, row.id]));
}

/** "2026-12" + 5 → "2026-12-05" (그 달에 없는 날이면 마지막 날) */
function day(month: string, date: number): string {
  const [year, mm] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mm, 0)).getUTCDate();
  return `${month}-${String(Math.min(date, last)).padStart(2, "0")}`;
}

export async function seedDemoData(client: PoolClient, userId: string, today: string): Promise<void> {
  const categories = await ensureCategories(client);
  const cat = (type: "income" | "expense", name: string) => {
    const id = categories.get(`${type}:${name}`);
    if (id === undefined) throw new Error(`데모 카테고리 없음: ${name}`);
    return id;
  };

  const current = today.slice(0, 7);
  const months = [shiftMonth(current, -2), shiftMonth(current, -1), current];
  /** 오늘 이후 날짜는 넣지 않는다(미래 기록이 보이면 어색하다). */
  const past = (date: string) => date <= today;

  // ---- 기간 설정: 달력 월, 한 달 생활비 60만 원 ----
  await client.query(`INSERT INTO period_settings (user_id, start_day, living_budget) VALUES ($1, 1, 600000)`, [userId]);

  // ---- 내역: 급여·부수입·고정 지출 ----
  const insertTx = (
    type: "income" | "expense",
    amount: number,
    categoryId: number,
    date: string,
    memo: string,
    kind: "fixed" | "variable" | null,
    account = "",
  ) =>
    client.query<{ id: number }>(
      `INSERT INTO transactions (user_id, type, amount, category_id, occurred_on, memo, kind, account, fund_route)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '') RETURNING id`,
      [userId, type, amount, categoryId, date, memo, kind, account],
    );

  for (const [index, month] of months.entries()) {
    const entries: [type: "income" | "expense", amount: number, category: string, date: number, memo: string, kind: "fixed" | "variable" | null][] = [
      ["income", 3_200_000, "급여", 10, "월급", "fixed"],
      ["expense", 600_000, "생활비", 10, "이번 달 생활비", "fixed"],
      ["expense", 450_000, "주거/통신", 11, "월세", "fixed"],
      ["expense", 55_000, "주거/통신", 20, "휴대폰 요금", "fixed"],
      ["expense", 62_000, "교통", 3, "교통카드 충전", "variable"],
    ];
    if (index === 0) entries.push(["income", 150_000, "부수입", 18, "중고 거래", "variable"]);
    if (index === 1) entries.push(["expense", 100_000, "경조사", 22, "친구 결혼식 축의금", "variable"]);
    for (const [type, amount, category, date, memo, kind] of entries) {
      const occurredOn = day(month, date);
      if (past(occurredOn)) await insertTx(type, amount, cat(type, category), occurredOn, memo, kind, "주거래 통장");
    }
  }

  // ---- 생활비 사용 내역 ----
  const living: [date: number, amount: number, memo: string, category: string][] = [
    [2, 12_500, "점심", "식비"],
    [4, 4_800, "커피", "카페/간식"],
    [6, 38_900, "장보기", "식비"],
    [9, 9_000, "점심", "식비"],
    [12, 27_000, "친구 저녁", "식비"],
    [15, 15_400, "생필품", "생활비"],
    [19, 6_200, "커피·빵", "카페/간식"],
    [23, 42_000, "장보기", "식비"],
    [27, 18_000, "영화", "문화/여가"],
  ];
  for (const month of months) {
    for (const [date, amount, memo, category] of living) {
      const spentOn = day(month, date);
      if (past(spentOn)) {
        await client.query(
          `INSERT INTO living_expenses (user_id, spent_on, amount, memo, category_id) VALUES ($1, $2, $3, $4, $5)`,
          [userId, spentOn, amount, memo, cat("expense", category)],
        );
      }
    }
  }

  // ---- 카드 사용 내역(청구월 = 사용한 다음 달) + 지난달 카드값 지출 ----
  await client.query(
    `INSERT INTO card_note_options (user_id, name, sort_order) VALUES ($1, '본인', 1), ($1, '가족', 2), ($1, '본인 + 가족', 3)`,
    [userId],
  );
  const cardRows: [issuer: string, date: number, merchant: string, amount: number, label: string, note: string][] = [
    ["hyundai", 5, "온라인쇼핑", 54_000, "쇼핑", "본인"],
    ["hyundai", 14, "주유소", 70_000, "교통", "본인 + 가족"],
    ["kb", 8, "OTT 구독", 13_500, "구독", "본인"],
    ["kb", 21, "약국", 8_700, "건강", "가족"],
  ];
  for (const month of months.slice(0, 2)) {
    for (const [issuer, date, merchant, amount, label, note] of cardRows) {
      await client.query(
        `INSERT INTO card_transactions (user_id, issuer, used_on, merchant, amount, kind, label, note, billing_month)
         VALUES ($1, $2, $3, $4, $5, '일시불', $6, $7, $8)`,
        [userId, issuer, day(month, date), merchant, amount, label, note, shiftMonth(month, 1)],
      );
    }
  }
  const billPaid = day(months[1], 15);
  if (past(billPaid)) {
    for (const issuer of ["hyundai", "kb"]) {
      const total = cardRows.filter((row) => row[0] === issuer).reduce((sum, row) => sum + row[3], 0);
      const name = issuer === "kb" ? "국민카드" : "현대카드";
      const { rows } = await insertTx("expense", total, cat("expense", "카드값"), billPaid, `${name} ${Number(months[1].slice(5))}월 청구`, "variable", name);
      await client.query(
        `INSERT INTO card_statement_expenses (user_id, issuer, billing_month, transaction_id) VALUES ($1, $2, $3, $4)`,
        [userId, issuer, months[1], rows[0].id],
      );
    }
  }

  // ---- 고정지출 목록 ----
  await client.query(
    `INSERT INTO fixed_expenses (user_id, name, amount, pay_method, category_id, account, pay_day, issuer, keyword) VALUES
       ($1, '월세', 450000, 'account', $2, '주거래 통장', 11, '', ''),
       ($1, '휴대폰 요금', 55000, 'account', $2, '주거래 통장', 20, '', ''),
       ($1, 'OTT 구독', 13500, 'card', NULL, '', NULL, 'kb', 'OTT')`,
    [userId, cat("expense", "주거/통신")],
  );

  // ---- 비상금 ----
  await client.query(
    `INSERT INTO reserve_settings (user_id, start_amount, start_date, goal) VALUES ($1, 3000000, $2, 10000000)`,
    [userId, day(months[0], 1)],
  );
  for (const [month, kind, amount, memo] of [
    [months[0], "in", 300_000, "월급날 적립"],
    [months[1], "in", 300_000, "월급날 적립"],
    [months[1], "out", 120_000, "병원비"],
    [months[2], "in", 300_000, "월급날 적립"],
  ] as const) {
    const occurredOn = day(month, 10);
    if (past(occurredOn)) {
      await client.query(
        `INSERT INTO reserve_entries (user_id, kind, amount, occurred_on, memo) VALUES ($1, $2, $3, $4, $5)`,
        [userId, kind, amount, occurredOn, memo],
      );
    }
  }

  // ---- 적금(납입은 내역 지출과 연결) ----
  const { rows: savings } = await client.query<{ id: number }>(
    `INSERT INTO savings_accounts (user_id, name, bank, monthly_amount, rate_bp, tax_type, start_date, months, prior_count)
     VALUES ($1, '청년 적금', '예시은행', 300000, 450, 'normal', $2, 12, 3) RETURNING id`,
    [userId, day(shiftMonth(current, -5), 10)],
  );
  for (const month of months) {
    const paidOn = day(month, 10);
    if (!past(paidOn)) continue;
    const txId = await createLinkedExpense(client, userId, { amount: 300_000, date: paidOn, memo: "청년 적금 납입", kind: "fixed" });
    await client.query(`INSERT INTO savings_payments (savings_id, transaction_id) VALUES ($1, $2)`, [savings[0].id, txId]);
  }

  // ---- 투자: ETF(수량 기록) + 달러 상품 ----
  const { rows: etf } = await client.query<{ id: number }>(
    `INSERT INTO investments (user_id, kind, name, company, track_units, current_price, valued_on)
     VALUES ($1, 'stock', '미국 S&P500 ETF', '예시증권', true, 21350, $2) RETURNING id`,
    [userId, today],
  );
  const { rows: usd } = await client.query<{ id: number }>(
    `INSERT INTO investments (user_id, kind, name, company, track_units, usd_rate_x100, monthly_cents, valued_on)
     VALUES ($1, 'usd', '달러 저축보험', '예시생명', false, 138500, 20000, $2) RETURNING id`,
    [userId, today],
  );
  const buys: [month: string, units: number, price: number][] = [
    [months[0], 10, 20_100],
    [months[1], 10, 20_650],
    [months[2], 9, 21_020],
  ];
  const rates = [136_200, 137_400, 139_100];
  for (const [index, [month, units, price]] of buys.entries()) {
    const tradedOn = day(month, 12);
    if (!past(tradedOn)) continue;
    const amount = units * price;
    const etfTx = await createLinkedExpense(client, userId, { amount, date: tradedOn, memo: "미국 S&P500 ETF 매수", kind: "variable" });
    await client.query(
      `INSERT INTO investment_entries (investment_id, user_id, side, traded_on, amount, units, transaction_id)
       VALUES ($1, $2, 'buy', $3, $4, $5, $6)`,
      [etf[0].id, userId, tradedOn, amount, units, etfTx],
    );
    const won = Math.round((200 * rates[index]) / 100); // $200 × 환율
    const usdTx = await createLinkedExpense(client, userId, { amount: won, date: tradedOn, memo: "달러 저축보험 납입", kind: "fixed" });
    await client.query(
      `INSERT INTO investment_entries (investment_id, user_id, side, traded_on, amount, usd_cents, transaction_id)
       VALUES ($1, $2, 'buy', $3, $4, 20000, $5)`,
      [usd[0].id, userId, tradedOn, won, usdTx],
    );
  }
}
