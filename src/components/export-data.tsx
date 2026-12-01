"use client";

import { useState } from "react";
import { issuerName } from "@/lib/card-issuers";
import { isMonth } from "@/lib/date";
import type { ExportData } from "@/lib/export-data";
import { KIND_LABELS, type TransactionKind } from "@/lib/transaction-input";

const inputClass =
  "rounded-lg border border-border bg-background px-2.5 py-1.5 text-base outline-none focus:border-accent md:text-sm";

/** "2026-11-30" → 엑셀 날짜 칸(서식 yyyy-mm-dd). 시간대와 상관없이 같은 날짜가 되도록 UTC로 만든다. */
function dateCell(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { value: new Date(Date.UTC(year, month - 1, day)), type: Date, format: "yyyy-mm-dd" } as const;
}
const moneyCell = (value: number) => ({ value, type: Number, format: "#,##0" }) as const;
const head = (label: string) => ({ value: label, fontWeight: "bold" }) as const;

/**
 * 내 데이터를 엑셀(.xlsx) 파일 하나로 받는다. 내역·생활비 사용·카드내역이 시트로 나뉜다.
 * 서버는 데이터(JSON)만 주고, 엑셀 파일은 이 브라우저에서 만들어 바로 저장한다(서버에 파일이 남지 않는다).
 */
export function ExportData() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function download() {
    setMessage(null);
    if ((from && !isMonth(from)) || (to && !isMonth(to)) || (from && to && from > to)) {
      setMessage({ kind: "error", text: "기간을 올바르게 입력해 주세요(시작 달이 끝 달보다 늦을 수 없어요)." });
      return;
    }
    setBusy(true);
    try {
      const query = new URLSearchParams();
      if (from) query.set("from", from);
      if (to) query.set("to", to);
      const response = await fetch(`/api/export?${query}`, { cache: "no-store" });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setMessage({ kind: "error", text: body?.error ?? "내보내지 못했어요. 잠시 후 다시 시도해 주세요." });
        return;
      }
      const data = (await response.json()) as ExportData;

      // 엑셀을 만드는 도구는 버튼을 누를 때만 내려받는다(다른 화면의 로딩에 영향이 없다).
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const today = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD
      await writeXlsxFile(
        [
          {
            sheet: "내역",
            data: [
              ["날짜", "구분", "카테고리", "성격", "내용", "계좌", "자금행방", "금액"].map(head),
              ...data.transactions.map((row) => [
                dateCell(row.date),
                { value: row.type === "income" ? "수입" : "지출" },
                { value: row.category },
                { value: row.kind ? KIND_LABELS[row.kind as TransactionKind] ?? "" : "" },
                { value: row.memo },
                { value: row.account },
                { value: row.fundRoute },
                moneyCell(row.amount),
              ]),
            ],
            columns: [{ width: 12 }, { width: 6 }, { width: 14 }, { width: 8 }, { width: 28 }, { width: 14 }, { width: 14 }, { width: 14 }],
            stickyRowsCount: 1,
          },
          {
            sheet: "생활비 사용",
            data: [
              ["날짜", "카테고리", "사용처", "금액"].map(head),
              ...data.living.map((row) => [
                dateCell(row.date),
                { value: row.category },
                { value: row.memo },
                moneyCell(row.amount),
              ]),
            ],
            columns: [{ width: 12 }, { width: 14 }, { width: 28 }, { width: 14 }],
            stickyRowsCount: 1,
          },
          {
            sheet: "카드내역",
            data: [
              ["이용일", "청구월", "카드사", "사용처", "구분", "금액", "분류", "비고"].map(head),
              ...data.cards.map((row) => [
                dateCell(row.usedOn),
                { value: row.billingMonth },
                { value: issuerName(row.issuer) },
                { value: row.merchant },
                { value: row.kind },
                moneyCell(row.amount),
                { value: row.label },
                { value: row.note },
              ]),
            ],
            columns: [{ width: 12 }, { width: 10 }, { width: 8 }, { width: 30 }, { width: 14 }, { width: 14 }, { width: 12 }, { width: 12 }],
            stickyRowsCount: 1,
          },
        ],
      ).toFile(`가계부_${today}.xlsx`);
      setMessage({
        kind: "ok",
        text: `내역 ${data.transactions.length}건, 생활비 사용 ${data.living.length}건, 카드내역 ${data.cards.length}건을 저장했어요.`,
      });
    } catch (error) {
      console.error("엑셀 내보내기 실패", error);
      setMessage({ kind: "error", text: "엑셀 파일을 만들지 못했어요. 잠시 후 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="데이터 내보내기" className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-semibold">데이터 내보내기</h2>
      <p className="mt-1 text-sm text-muted">
        내 내역·생활비 사용 내역·카드내역을 엑셀 파일 하나(시트 3개)로 받아요. 백업하거나 따로 정리할 때 쓰세요. 파일은
        이 기기에만 저장되고 서버에 남지 않아요.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <span className="font-medium">시작 기간</span>
          <input
            type="month"
            value={from}
            disabled={busy}
            onChange={(event) => setFrom(event.target.value)}
            aria-label="시작 기간"
            className={inputClass}
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="font-medium">끝 기간</span>
          <input
            type="month"
            value={to}
            disabled={busy}
            onChange={(event) => setTo(event.target.value)}
            aria-label="끝 기간"
            className={inputClass}
          />
        </label>
        <span className="text-muted">달을 고르면 설정한 월 시작일 기준 그 기간이에요. 비워 두면 전체예요.</span>
      </div>
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="mt-3 rounded-xl bg-accent px-4 py-2.5 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {busy ? "만드는 중…" : "엑셀로 내보내기"}
      </button>
      {message && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`mt-3 text-sm font-medium ${message.kind === "error" ? "text-expense" : "text-income"}`}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
