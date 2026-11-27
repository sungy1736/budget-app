import Link from "next/link";
import { formatMonthLabel, shiftMonth } from "@/lib/date";
import type { HistoryView } from "@/lib/history-view";

function ChevronLink({
  href,
  label,
  direction,
}: {
  href: string;
  label: string;
  direction: "left" | "right";
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
    >
      <svg
        className="size-5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
      </svg>
    </Link>
  );
}

export function MonthNav({ month, view }: { month: string; view: HistoryView }) {
  return (
    <nav aria-label="월 이동" className="mb-4 flex items-center justify-between">
      <ChevronLink
        href={`/?view=${view}&month=${shiftMonth(month, -1)}`}
        label="이전 달"
        direction="left"
      />
      <p className="text-lg font-semibold">{formatMonthLabel(month)}</p>
      <ChevronLink
        href={`/?view=${view}&month=${shiftMonth(month, 1)}`}
        label="다음 달"
        direction="right"
      />
    </nav>
  );
}
