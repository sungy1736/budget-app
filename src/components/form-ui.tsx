import type { ReactNode } from "react";
import { formatDayLabel } from "@/lib/date";

// 적금·투자 화면이 함께 쓰는 입력 칸·버튼 모양.
// 폰에서 입력 칸을 눌러도 화면이 확대되지 않도록 글자를 16px(text-base)로 둔다.
export const inputClass =
  "w-full min-w-0 rounded-lg border border-border bg-background px-2.5 py-1.5 text-base outline-none focus:border-accent disabled:opacity-60 md:text-sm";
export const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const primaryButton =
  "shrink-0 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function Field({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

/** "2026-12-02" → "2026년 12월 2일 (수)". 해가 바뀌어도 알아볼 수 있게 연도를 붙인다. */
export function fullDate(date: string): string {
  return `${date.slice(0, 4)}년 ${formatDayLabel(date)}`;
}

/** 오류·완료 문구 */
export function FormMessage({ error, notice }: { error?: string | null; notice?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="text-sm font-medium text-expense">
        {error}
      </p>
    );
  }
  if (notice) {
    return (
      <p role="status" className="text-sm font-medium text-income">
        {notice}
      </p>
    );
  }
  return null;
}
