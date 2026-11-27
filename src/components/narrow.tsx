import type { ReactNode } from "react";

/**
 * 폼·요약처럼 좁은 열이 읽기 좋은 내용을 감싼다.
 * 레이아웃 기본 폭은 표를 위해 넓게 잡혀 있어서, 큰 화면에서 폭을 제한한다.
 */
export function Narrow({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full flex-1 flex-col md:max-w-xl">{children}</div>
  );
}
