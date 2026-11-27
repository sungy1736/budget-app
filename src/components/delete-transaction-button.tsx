"use client";

import { useActionState, useState } from "react";
import type { FormState } from "@/lib/transaction-input";

// 실수로 지우지 않도록 한 번 더 확인한다.
export function DeleteTransactionButton({
  action,
}: {
  action: () => Promise<FormState>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(action, { error: null });

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-full rounded-xl border border-border py-3.5 text-base font-medium text-expense transition-colors hover:border-expense focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-expense"
      >
        삭제
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="flex flex-col gap-3 rounded-2xl border border-expense p-4"
    >
      <p role="alert" className="text-sm font-medium">
        이 거래를 삭제할까요? 삭제하면 되돌릴 수 없어요.
      </p>
      {state.error && (
        <p role="alert" className="text-sm font-medium text-expense">
          {state.error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          disabled={pending}
          className="rounded-xl border border-border py-3 text-base font-medium transition-colors hover:border-accent disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          취소
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-expense py-3 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-expense"
        >
          {pending ? "삭제하는 중…" : "삭제"}
        </button>
      </div>
    </form>
  );
}
