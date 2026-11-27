import Link from "next/link";
import {
  HISTORY_VIEWS,
  VIEW_LABELS,
  isMonthScoped,
  type HistoryView,
} from "@/lib/history-view";

/** 월 이동이 의미 있는 보기에서는 보고 있던 달을 유지한다. */
export function viewHref(view: HistoryView, month: string): string {
  return isMonthScoped(view) ? `/?view=${view}&month=${month}` : `/?view=${view}`;
}

export function ViewTabs({ view, month }: { view: HistoryView; month: string }) {
  return (
    // 폰에서 탭이 넘치면 옆으로 밀어서 보게 하고, 스크롤바는 숨긴다.
    <nav
      aria-label="보기 전환"
      className="-mx-4 mb-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex w-max gap-1.5">
        {HISTORY_VIEWS.map((item) => {
          const active = item === view;
          return (
            <li key={item}>
              <Link
                href={viewHref(item, month)}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  active
                    ? "bg-surface text-foreground"
                    : "text-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                {VIEW_LABELS[item]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
