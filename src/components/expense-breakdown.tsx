"use client";

import Link from "next/link";
import { useState } from "react";
import { formatMonthDay } from "@/lib/date";
import { formatNumber, formatWon } from "@/lib/format";

/** 홈에 넘기는 지출 한 건(화면에 필요한 값만) */
export type ExpenseItem = {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  amount: number;
  occurredOn: string;
  memo: string;
};

type Group = { categoryId: number; name: string; icon: string; total: number; items: ExpenseItem[] };

function groupByCategory(items: ExpenseItem[]): Group[] {
  const groups = new Map<number, Group>();
  for (const item of items) {
    const group = groups.get(item.categoryId) ?? {
      categoryId: item.categoryId,
      name: item.categoryName,
      icon: item.categoryIcon,
      total: 0,
      items: [],
    };
    group.total += item.amount;
    group.items.push(item);
    groups.set(item.categoryId, group);
  }
  // 많이 쓴 카테고리가 위, 그 안에서는 최근 날짜가 위
  return [...groups.values()]
    .map((group) => ({
      ...group,
      items: group.items.sort((a, b) => b.occurredOn.localeCompare(a.occurredOn) || b.id - a.id),
    }))
    .sort((a, b) => b.total - a.total);
}

/**
 * 홈의 '지출 상세'. 처음에는 접혀 있고, 펼치면 카테고리별 합계(비율 막대)가 나오며
 * 카테고리를 누르면 그 안의 지출이 날짜·내용·금액으로 펼쳐진다.
 */
export function ExpenseBreakdown({ items, month }: { items: ExpenseItem[]; month: string }) {
  const [open, setOpen] = useState(false);
  const [openCategory, setOpenCategory] = useState<number | null>(null);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const groups = open ? groupByCategory(items) : [];

  return (
    <section aria-label="지출 상세" className="mb-3 rounded-2xl border border-border bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <span>
          지출 상세 <span className="font-normal text-muted">({items.length}건)</span>
        </span>
        <span className="text-xs font-medium text-accent">{open ? "숨기기 ▲" : "보기 ▼"}</span>
      </button>

      {open && (
        <div className="border-t border-border px-4 pb-3 pt-2">
          {groups.length === 0 ? (
            <p className="py-2 text-sm text-muted">이 기간에는 지출이 없어요.</p>
          ) : (
            <ul className="flex flex-col">
              {groups.map((group) => {
                const percent = total > 0 ? Math.round((group.total / total) * 100) : 0;
                const expanded = openCategory === group.categoryId;
                return (
                  <li key={group.categoryId} className="border-b border-border last:border-b-0">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpenCategory(expanded ? null : group.categoryId)}
                      className="w-full py-2 text-left focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <span className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
                        <span className="min-w-0 truncate">
                          {group.icon && <span className="mr-1">{group.icon}</span>}
                          <span className="font-medium">{group.name}</span>
                          <span className="ml-1 text-xs text-muted">
                            {group.items.length}건 · {percent}%
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold">
                          {formatWon(group.total)}
                          <span aria-hidden="true" className="ml-1 text-xs text-muted">
                            {expanded ? "▲" : "▼"}
                          </span>
                        </span>
                      </span>
                      <span aria-hidden="true" className="mt-1 block h-1.5 overflow-hidden rounded-full bg-border">
                        <span className="block h-full rounded-full bg-expense/70" style={{ width: `${percent}%` }} />
                      </span>
                    </button>
                    {expanded && (
                      <div className="mb-2 rounded-xl bg-background px-3 py-1">
                        <ul className="divide-y divide-border">
                          {group.items.map((item) => (
                            <li key={item.id}>
                              <Link
                                href={`/edit?id=${item.id}`}
                                className="flex items-baseline justify-between gap-3 py-1.5 text-sm tabular-nums hover:text-accent"
                              >
                                <span className="min-w-0 truncate">
                                  <span className="mr-2 text-xs text-muted">{formatMonthDay(item.occurredOn)}</span>
                                  {item.memo || <span className="text-muted">(내용 없음)</span>}
                                </span>
                                <span className="shrink-0">{formatNumber(item.amount)}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href={`/history?month=${month}&type=expense&category=${group.categoryId}`}
                          className="block py-1.5 text-right text-xs font-medium text-accent hover:underline"
                        >
                          전체 내역에서 보기 →
                        </Link>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
