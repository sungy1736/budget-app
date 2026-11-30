"use client";

import Link from "next/link";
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
      className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
        active ? "text-accent" : "text-muted hover:text-foreground"
      }`}
    >
      {item.icon}
      {item.label}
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
      <div className="mx-auto grid max-w-md grid-cols-4 items-center md:max-w-xl md:grid-cols-3">
        <TabLink item={historyTab} active={isActive(historyTab.href)} />
        <TabLink item={statsTab} active={isActive(statsTab.href)} />
        {/* 폰에서는 거래를 등록하는 유일한 입구다. 큰 화면은 내역 화면의 입력 행이 있어 숨긴다. */}
        <div className="flex justify-center md:hidden">
          <Link
            href="/new"
            aria-label="거래 등록"
            className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <svg
              className="size-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M12 5v14" />
            </svg>
          </Link>
        </div>
        <TabLink item={settingsTab} active={isActive(settingsTab.href)} />
      </div>
    </nav>
  );
}
