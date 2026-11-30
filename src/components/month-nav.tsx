import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { formatMonthLabel, shiftMonth } from "@/lib/date";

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
      className="relative inline-flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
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
      <LinkPending variant="ring" />
    </Link>
  );
}

/** hrefForMonth: 이동할 달의 주소를 만든다(예: 내역 화면은 걸어 둔 필터 조건을 유지한다). */
export function MonthNav({
  month,
  hrefForMonth,
}: {
  month: string;
  hrefForMonth: (month: string) => string;
}) {
  return (
    <nav aria-label="월 이동" className="mb-4 flex items-center justify-between">
      <ChevronLink href={hrefForMonth(shiftMonth(month, -1))} label="이전 달" direction="left" />
      <p className="text-lg font-semibold">{formatMonthLabel(month)}</p>
      <ChevronLink href={hrefForMonth(shiftMonth(month, 1))} label="다음 달" direction="right" />
    </nav>
  );
}
