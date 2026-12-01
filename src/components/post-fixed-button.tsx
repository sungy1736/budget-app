"use client";

import { useState, useTransition } from "react";
import { postFixedExpenses } from "@/app/settings/fixed/actions";

/**
 * 아직 내역에 입력하지 않은 계좌 출금 고정지출을 한꺼번에 입력하는 버튼.
 * 이미 입력한 항목은 건너뛰므로 여러 번 눌러도 중복되지 않는다.
 */
export function PostFixedButton({ periodKey, pendingCount }: { periodKey: string; pendingCount: number }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function run() {
    setResult(null);
    startTransition(async () => {
      const response = await postFixedExpenses(periodKey);
      setResult(response.ok ? { ok: true, text: response.message ?? "입력했어요." } : { ok: false, text: response.error });
    });
  }

  return (
    <div className="mt-3">
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={run}
          disabled={pending}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {pending ? "입력하는 중…" : `미입력 ${pendingCount}건 한꺼번에 입력`}
        </button>
      )}
      {result && (
        <p role={result.ok ? "status" : "alert"} className={`mt-2 text-sm font-medium ${result.ok ? "text-income" : "text-expense"}`}>
          {result.text}
        </p>
      )}
    </div>
  );
}
