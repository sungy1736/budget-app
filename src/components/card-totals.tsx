import Link from "next/link";
import { issuerName } from "@/lib/card-issuers";
import type { BillingTotal, CardTransaction } from "@/lib/cards";
import { NO_NOTE_LABEL } from "@/lib/card-import";
import { totalsByPerson } from "@/lib/card-list-view";
import { formatMonthLabel } from "@/lib/date";
import { formatNumber, formatWon } from "@/lib/format";

/**
 * 내역 아래의 합계. 이 달(청구월)의 총합계와 카드사별 합계, 그리고 월별 카드값 총합계(카드사별 칸 포함)를 보여 준다.
 * 목록의 필터와 상관없이 그 달 전체 기준이다.
 */
export function CardTotals({
  month,
  transactions,
  totals,
}: {
  month: string;
  transactions: CardTransaction[];
  totals: BillingTotal[];
}) {
  if (transactions.length === 0 && totals.length === 0) return null;

  // 이 달: 지금 불러온 내역에서 카드사별로 더한다(목록과 항상 같은 값).
  const byIssuer = new Map<string, { total: number; count: number }>();
  for (const item of transactions) {
    const entry = byIssuer.get(item.issuer) ?? { total: 0, count: 0 };
    entry.total += item.amount;
    entry.count += 1;
    byIssuer.set(item.issuer, entry);
  }
  const monthTotal = transactions.reduce((sum, item) => sum + item.amount, 0);
  const issuerRows = [...byIssuer.entries()].sort((a, b) => b[1].total - a[1].total);
  const maxAmount = Math.max(1, ...issuerRows.map(([, entry]) => Math.abs(entry.total)));

  // 비고(예: 카드를 쓴 사람)별 합계
  const noteRows = totalsByPerson(transactions);
  const hasNotes = noteRows.some((row) => row.person !== "");
  const hasShared = noteRows.some((row) => row.sharedCount > 0);
  const maxNoteAmount = Math.max(1, ...noteRows.map((row) => Math.abs(row.total)));

  // 월별: 달마다 카드사별 합계를 한 줄로 모은다(최근 달이 먼저).
  const issuers = [...new Set(totals.map((row) => row.issuer))].sort((a, b) =>
    issuerName(a).localeCompare(issuerName(b), "ko"),
  );
  const months: { month: string; byIssuer: Map<string, number>; total: number }[] = [];
  for (const row of totals) {
    let entry = months.find((item) => item.month === row.month);
    if (!entry) {
      entry = { month: row.month, byIssuer: new Map(), total: 0 };
      months.push(entry);
    }
    entry.byIssuer.set(row.issuer, row.total);
    entry.total += row.total;
  }

  return (
    <section aria-label="카드값 합계" className="mb-6 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-bold">{formatMonthLabel(month)} 카드값 합계</h2>
      <p className="mt-2 text-2xl font-bold tabular-nums">{formatWon(monthTotal)}</p>
      <p className="mt-1 text-sm text-muted">{transactions.length}건</p>

      {issuerRows.length > 0 && (
        <ul aria-label="카드사별 합계" className="mt-4 flex flex-col gap-2.5">
          {issuerRows.map(([issuer, entry]) => (
            <li key={issuer}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  {issuerName(issuer)} <span className="font-normal text-muted">{entry.count}건</span>
                </span>
                <span className="font-semibold tabular-nums">{formatWon(entry.total)}</span>
              </div>
              <div
                role="img"
                aria-label={`${issuerName(issuer)} ${formatWon(entry.total)}`}
                className="h-2 overflow-hidden rounded-full bg-border"
              >
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${(Math.abs(entry.total) / maxAmount) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-2 mt-6 flex items-baseline justify-between gap-2 text-sm font-bold">
        비고별 합계
        {hasShared && <span className="text-xs font-normal text-muted">&lsquo;A + B&rsquo; 같은 비고는 똑같이 나눠 더했어요</span>}
      </h3>
      {hasNotes ? (
        <ul aria-label="비고별 합계" className="flex flex-col gap-2.5">
          {noteRows.map((row) => (
            <li key={row.person || "(없음)"}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className={`font-medium ${row.person === "" ? "text-muted" : ""}`}>
                  {row.person || NO_NOTE_LABEL} <span className="font-normal text-muted">{row.count}건</span>
                  {row.sharedCount > 0 && (
                    <span className="ml-1 text-xs font-normal text-muted">(나눠 쓴 {row.sharedCount}건 포함)</span>
                  )}
                </span>
                <span className="font-semibold tabular-nums">{formatWon(row.total)}</span>
              </div>
              <div
                role="img"
                aria-label={`${row.person || NO_NOTE_LABEL} ${formatWon(row.total)}`}
                className="h-2 overflow-hidden rounded-full bg-border"
              >
                <div
                  className={`h-full rounded-full ${row.person === "" ? "bg-muted" : "bg-accent"}`}
                  style={{ width: `${(Math.abs(row.total) / maxNoteAmount) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          목록의 비고 칸에서 카드를 쓴 사람을 고르면 여기에서 사람별로 합계를 볼 수 있어요.
        </p>
      )}

      {months.length > 0 && (
        <>
          <h3 className="mb-2 mt-6 flex items-baseline justify-between text-sm font-bold">
            월별 카드값 총합계 <span className="text-xs font-normal text-muted">(단위: 원)</span>
          </h3>
          <div className="overflow-x-auto rounded-xl border border-border bg-background">
            <table className="w-full border-collapse text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th scope="col" className="px-2 py-2 text-left font-medium sm:px-3">
                    청구월
                  </th>
                  <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">
                    합계
                  </th>
                  {issuers.map((issuer) => (
                    <th key={issuer} scope="col" className="whitespace-nowrap px-2 py-2 text-right font-medium sm:px-3">
                      {issuerName(issuer)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {months.map((item) => {
                  const current = item.month === month;
                  return (
                    <tr key={item.month} className={current ? "bg-accent/10 font-semibold" : ""}>
                      <th scope="row" className="whitespace-nowrap px-2 py-2 text-left font-medium sm:px-3">
                        <Link
                          href={`/cards?month=${item.month}`}
                          aria-current={current ? "page" : undefined}
                          className="text-accent hover:underline"
                        >
                          {formatMonthLabel(item.month)}
                        </Link>
                      </th>
                      <td className="whitespace-nowrap px-2 py-2 text-right font-semibold sm:px-3">
                        {formatNumber(item.total)}
                      </td>
                      {issuers.map((issuer) => (
                        <td key={issuer} className="whitespace-nowrap px-2 py-2 text-right sm:px-3">
                          {item.byIssuer.has(issuer) ? formatNumber(item.byIssuer.get(issuer) ?? 0) : "-"}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted">내역이 있는 달만 보여요(최근 12개월까지). 달을 누르면 그 달 내역으로 가요.</p>
        </>
      )}
    </section>
  );
}
