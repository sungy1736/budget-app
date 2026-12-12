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

// 홈: 요약 화면. 전체 내역(/history)과 입력·수정 화면(/new, /edit)도 이 탭에 속한다.
const homeTab: NavItem = {
  href: "/",
  label: "홈",
  icon: (
    <Icon>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </Icon>
  ),
};

const HOME_PATHS = ["/history", "/new", "/edit"];
const SAVINGS_PATHS = ["/invest", "/reserve"];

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

// 저축 탭: 적금(/savings)·투자(/invest)·비상금(/reserve)을 화면 위의 전환 버튼으로 오간다.
const savingsTab: NavItem = {
  href: "/savings",
  label: "저축",
  icon: (
    <Icon>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="M12 8v5" />
      <path d="M12 16h.01" />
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
    href === "/"
      ? pathname === "/" || HOME_PATHS.some((path) => pathname.startsWith(path))
      : pathname.startsWith(href) || (href === savingsTab.href && SAVINGS_PATHS.some((path) => pathname.startsWith(path)));

  return (
    <nav
      aria-label="주 메뉴"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-center md:max-w-xl">
        <TabLink item={homeTab} active={isActive(homeTab.href)} />
        <TabLink item={livingTab} active={isActive(livingTab.href)} />
        <TabLink item={cardsTab} active={isActive(cardsTab.href)} />
        <TabLink item={savingsTab} active={isActive(savingsTab.href)} />
        <TabLink item={settingsTab} active={isActive(settingsTab.href)} />
      </div>
    </nav>
  );
}
