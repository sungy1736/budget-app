import { KIND_LABELS, type TransactionKind } from "@/lib/transaction-input";

/** 구분(고정/변동) 표시. 선택하지 않은 거래는 아무것도 그리지 않는다. */
export function KindBadge({ kind }: { kind: TransactionKind | null }) {
  if (!kind) return null;
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${
        kind === "fixed"
          ? "bg-fixed-bg text-fixed-fg"
          : "bg-variable-bg text-variable-fg"
      }`}
    >
      {KIND_LABELS[kind]}
    </span>
  );
}
