import Link from "next/link";

const TABS = [
  { href: "/savings", label: "적금" },
  { href: "/invest", label: "투자" },
  { href: "/reserve", label: "비상금" },
] as const;

export type SavingsTabHref = (typeof TABS)[number]["href"];

/** 저축 탭 안에서 적금·투자·비상금 화면을 고르는 전환 버튼 */
export function SavingsTabs({ current }: { current: SavingsTabHref }) {
  return (
    <nav aria-label="저축 종류" className="mb-5 inline-flex self-start rounded-lg bg-surface p-0.5">
      {TABS.map((tab) => {
        const active = tab.href === current;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-9 items-center whitespace-nowrap rounded-md px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              active ? "bg-background text-foreground shadow-sm" : "text-muted hover:text-foreground"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
