"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/format";
import type { MonthlySavingsRow } from "@/lib/savings-monthly";

/** "2026-12" → "2026.12" */
function monthName(key: string): string {
  return key.replace("-", ".");
}

/** 급여일 기준 기간이면 "11/25~12/24"를 작게 붙인다. */
function rangeText(row: MonthlySavingsRow): string | null {
  if (row.calendar) return null;
  const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
  return `${md(row.start)}~${md(row.lastDate)}`;
}

/** 0원은 '–'로 보여 숫자가 있는 달이 눈에 띄게 한다. */
function cell(amount: number): string {
  return amount === 0 ? "–" : formatNumber(amount);
}

/**
 * 월별 적금·투자 합계 표(최근 12개월, 최신 달이 위). 처음에는 6개월만 보이고 '더 보기'로 펼친다.
 * 저축 탭의 적금·투자 화면에 같은 표를 둔다.
 */
export function MonthlySavingsTable({ rows }: { rows: MonthlySavingsRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? rows : rows.slice(0, 6);
  const sum = rows.reduce(
    (acc, row) => ({ savings: acc.savings + row.savings, invest: acc.invest + row.invest, total: acc.total + row.total }),
    { savings: 0, invest: 0, total: 0 },
  );

  return (
    <section aria-label="월별 적금·투자" className="rounded-2xl border border-border bg-surface px-4 py-3">
      <h2 className="mb-2 font-semibold">월별 적금·투자</h2>
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-muted">
            <th scope="col" className="py-1 text-left font-medium">월</th>
            <th scope="col" className="py-1 text-right font-medium">적금</th>
            <th scope="col" className="py-1 text-right font-medium">투자</th>
            <th scope="col" className="py-1 text-right font-medium">합계</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {visible.map((row, index) => {
            const range = rangeText(row);
            return (
              <tr key={row.key} className={index === 0 ? "font-semibold" : ""}>
                <th scope="row" className="py-1.5 text-left font-medium">
                  {monthName(row.key)}
                  {index === 0 && <span className="ml-1 text-xs font-normal text-accent">이번 달</span>}
                  {range && <span className="block text-[0.7rem] font-normal text-muted">{range}</span>}
                </th>
                <td className={`py-1.5 text-right ${row.savings === 0 ? "text-muted" : ""}`}>{cell(row.savings)}</td>
                <td className={`py-1.5 text-right ${row.invest === 0 ? "text-muted" : ""}`}>{cell(row.invest)}</td>
                <td className={`py-1.5 text-right font-semibold ${row.total === 0 ? "text-muted" : ""}`}>{cell(row.total)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-border font-bold">
            <th scope="row" className="pt-2 text-left">12개월</th>
            <td className="pt-2 text-right">{formatNumber(sum.savings)}</td>
            <td className="pt-2 text-right">{formatNumber(sum.invest)}</td>
            <td className="pt-2 text-right">{formatNumber(sum.total)}</td>
          </tr>
        </tfoot>
      </table>
      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted">
        <span>단위: 원 · 투자는 매수·달러 납입 금액</span>
        {rows.length > 6 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
            className="font-medium text-accent hover:underline"
          >
            {expanded ? "접기" : "12개월 모두 보기"}
          </button>
        )}
      </div>
    </section>
  );
}
