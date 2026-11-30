"use client";

import { useId, useState, type ReactNode } from "react";
import { TABLE_MIN_WIDTH } from "@/components/transaction-table-columns";

export type GroupItem = {
  key: string;
  /** 예: "11월 27일 (금)" */
  label: string;
  /** 제목 옆에 흐리게 보여 주는 그날의 합계 */
  meta: string;
  /** 접고 펼 내용(서버에서 그려 넘긴다) */
  body: ReactNode;
};

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={`size-3.5 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none ${
        open ? "" : "-rotate-90"
      }`}
    >
      <path d="M3 7h18l-9 11z" />
    </svg>
  );
}

/**
 * 날짜별 묶음. 제목을 누르면 그날의 거래가 위아래로 슬라이드하며 접히고 펼쳐진다.
 * 처음에는 모두 펼쳐 둔다. variant가 table이면 가로로 넓은 표용(옆으로 스크롤)이다.
 */
export function CollapsibleGroups({
  items,
  variant,
  before,
  minWidth = TABLE_MIN_WIDTH,
}: {
  items: GroupItem[];
  variant: "cards" | "table";
  /** 첫 묶음 위에 한 번만 보여 줄 내용(표 머리글) */
  before?: ReactNode;
  /** table일 때 표의 최소 폭(Tailwind min-w 클래스). 열이 적은 표는 더 좁게 줄 수 있다. */
  minWidth?: string;
}) {
  const baseId = useId();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const allCollapsed = items.length > 0 && items.every((item) => collapsed.has(item.key));

  function toggle(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setCollapsed(allCollapsed ? new Set() : new Set(items.map((item) => item.key)));
  }

  const isTable = variant === "table";

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button
          type="button"
          onClick={toggleAll}
          className="rounded-lg px-2.5 py-1 text-sm font-medium text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {allCollapsed ? "모두 펼치기" : "모두 접기"}
        </button>
      </div>

      {/* relative: 표 안의 sr-only(절대 위치) 요소가 스크롤 영역 밖으로 나가 페이지 폭을 늘리지 않게 한다. */}
      <div className={isTable ? "relative overflow-x-auto" : ""}>
        <div className={isTable ? minWidth : "flex flex-col gap-5"}>
          {before}
          {items.map((item) => {
            const open = !collapsed.has(item.key);
            const bodyId = `${baseId}-${item.key}`;
            return (
              <section key={item.key} aria-label={item.label}>
                <h2>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() => toggle(item.key)}
                    className={
                      isTable
                        ? "flex w-full items-center gap-2 border-b border-border bg-surface/60 px-3 py-1.5 text-left font-semibold transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                        : "mb-2 flex w-full items-center gap-2 rounded-lg py-1 text-left font-bold focus-visible:outline-2 focus-visible:outline-accent"
                    }
                  >
                    <Caret open={open} />
                    {item.label}
                    {item.meta && (
                      <span className="text-sm font-normal text-muted">{item.meta}</span>
                    )}
                  </button>
                </h2>
                {/* grid-rows 0fr↔1fr로 높이를 부드럽게 줄이고 늘린다. 접힌 동안은 inert로 탭 이동·읽기도 막는다. */}
                <div
                  id={bodyId}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="min-h-0 overflow-hidden" inert={!open}>
                    {item.body}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
