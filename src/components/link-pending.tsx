"use client";

import { useLinkStatus } from "next/link";

/**
 * 부모 <Link>로 이동하는 중일 때만 나타나는 표시. 서버에서 화면을 받아 오는 동안
 * 이전 화면이 그대로 멈춰 있는 것처럼 보이지 않게 한다. 링크에 relative를 지정해야 한다.
 * 이동이 아주 빨리 끝나면 깜빡이지 않도록 0.15초 뒤에 나타난다.
 *
 * - bar: 링크 위쪽 가장자리를 따라 흐르는 가는 막대(하단 탭용)
 * - ring: 링크 전체를 감싸는 도는 고리(월 이동 버튼용)
 */
export function LinkPending({ variant }: { variant: "bar" | "ring" }) {
  const { pending } = useLinkStatus();

  if (variant === "ring") {
    return (
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-full border-2 border-accent border-t-transparent transition-opacity duration-150 ${
          pending ? "opacity-100 delay-150 motion-safe:animate-spin [animation-delay:150ms]" : "opacity-0"
        }`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-4 top-0 h-0.5 rounded-full bg-accent transition-opacity duration-150 ${
        pending ? "opacity-100 delay-150 motion-safe:animate-pulse [animation-delay:150ms]" : "opacity-0"
      }`}
    />
  );
}
