"use client";

import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavItem = { href: string; label: string; icon: ReactNode };

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="size-5.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const historyTab: NavItem = {
  href: "/",
  label: "내역",
  icon: (
    <Icon>
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </Icon>
  ),
};

const livingTab: NavItem = {
  href: "/living",
  label: "생활비",
  icon: (
    <Icon>
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </Icon>
  ),
};

const cardsTab: NavItem = {
  href: "/cards",
  label: "카드",
  icon: (
    <Icon>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <path d="M2 10h20" />
    </Icon>
  ),
};

const statsTab: NavItem = {
  href: "/stats",
  label: "통계",
  icon: (
    <Icon>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="M18 17V9" />
      <path d="M13 17V5" />
      <path d="M8 17v-3" />
    </Icon>
  ),
};

const settingsTab: NavItem = {
  href: "/settings",
  label: "설정",
  icon: (
    <Icon>
      <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />
    </Icon>
  ),
};

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
        active ? "text-accent" : "text-muted hover:text-foreground"
      }`}
    >
      {item.icon}
      {item.label}
      <LinkPending variant="bar" />
    </Link>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  // 로그인 화면에서는 탭을 숨긴다(로그인 전에는 갈 곳이 없다).
  if (pathname === "/login") return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav
      aria-label="주 메뉴"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center md:max-w-xl">
        <TabLink item={historyTab} active={isActive(historyTab.href)} />
        <TabLink item={livingTab} active={isActive(livingTab.href)} />
        <TabLink item={cardsTab} active={isActive(cardsTab.href)} />
        <TabLink item={statsTab} active={isActive(statsTab.href)} />
        <TabLink item={settingsTab} active={isActive(settingsTab.href)} />
      </div>
    </nav>
  );
}
