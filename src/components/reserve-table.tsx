"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import { deleteReserveEntry, updateReserveEntry } from "@/app/reserve/actions";
import { cellClass } from "@/components/transaction-cells";
import { CELL_DIVIDER, CellIcon, ColumnIcon } from "@/components/transaction-table-columns";
import { formatMonthDay } from "@/lib/date";
import { formatAmountInput, formatNumber, formatWon } from "@/lib/format";
import type { ReserveEntry } from "@/lib/reserve-calc";
import { MAX_RESERVE_MEMO_LENGTH, type ReserveKind } from "@/lib/reserve-input";

// 비상금 기록의 큰 화면 표. 생활비·내역 화면의 표와 같은 모양(머리글 아이콘, 열 구분선, 줄을 눌러 바로 수정)이다.
// 열: 구분(입금/출금) | 내용 | 금액 | 잔액 | 날짜 | (수정 버튼). 내용은 폭을 지정하지 않아 남는 폭을 모두 차지한다.

/** 표 열 폭. 입력 줄도 같은 폭을 써서 세로로 열이 맞는다. */
export const RESERVE_COL_WIDTHS = { kind: "5.5rem", amount: "8rem", balance: "8rem", date: "8.5rem", action: "6.5rem" } as const;
/**
 * CSS grid로 그리는 입력 줄이 표와 같은 열 폭을 쓰도록 하는 칸 구성(큰 화면). 위의 폭과 같아야 한다.
 * Tailwind가 클래스를 찾을 수 있도록 값을 그대로 적는다(문자열을 조립하면 인식하지 못한다).
 */
export const RESERVE_GRID_TEMPLATE = "md:grid-cols-[5.5rem_minmax(0,1fr)_8rem_8rem_8.5rem_6.5rem]";
/** 표 전체의 최소 폭(열 폭 합 + 내용 칸 최소) */
export const RESERVE_TABLE_MIN_WIDTH = "min-w-[44rem]";

export const KIND_LABEL: Record<ReserveKind, string> = { in: "입금", out: "출금" };

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // 선 굵기를 화면 크기와 상관없이 항상 2px로 그려, 작은 아이콘이 흐리거나 깨져 보이지 않게 한다.
      className="size-4 [&_*]:[vector-effect:non-scaling-stroke]"
    >
      {children}
    </svg>
  );
}

const iconButton =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50";

const TABLE_CLASS = "w-full table-fixed border-collapse text-sm";

function ReserveColGroup() {
  return (
    <colgroup>
      <col style={{ width: RESERVE_COL_WIDTHS.kind }} />
      <col />
      <col style={{ width: RESERVE_COL_WIDTHS.amount }} />
      <col style={{ width: RESERVE_COL_WIDTHS.balance }} />
      <col style={{ width: RESERVE_COL_WIDTHS.date }} />
      <col style={{ width: RESERVE_COL_WIDTHS.action }} />
    </colgroup>
  );
}

/** 열 이름(아이콘 + 글자). 입력 줄 위의 머리글이 쓴다. */
export function ReserveHeaderCells() {
  const cell = `${CELL_DIVIDER} px-3 py-1.5 font-medium`;
  return (
    <>
      <span className={cell}>
        <span className="flex items-center gap-1.5">
          <ColumnIcon column="kind" />구분
        </span>
      </span>
      <span className={cell}>
        <span className="flex items-center gap-1.5">
          <ColumnIcon column="memo" />내용
        </span>
      </span>
      <span className={cell}>
        <span className="flex items-center justify-end gap-1.5">
          <ColumnIcon column="amount" />금액
        </span>
      </span>
      <span className={cell}>
        <span className="flex items-center justify-end gap-1.5">
          <ColumnIcon column="account" />잔액
        </span>
      </span>
      <span className={cell}>
        <span className="flex items-center gap-1.5">
          <ColumnIcon column="date" />날짜
        </span>
      </span>
      <span className={cell} />
    </>
  );
}

/** 표 머리글만 있는 표. 맨 위에 한 번만 둔다. */
export function ReserveTableHead() {
  const th = `${CELL_DIVIDER} px-3 py-1.5 font-medium`;
  return (
    <table className={TABLE_CLASS}>
      <ReserveColGroup />
      <thead>
        <tr className="border-b border-border text-left text-sm text-muted">
          <th scope="col" className={th}>
            <span className="flex items-center gap-1.5">
              <ColumnIcon column="kind" />구분
            </span>
          </th>
          <th scope="col" className={th}>
            <span className="flex items-center gap-1.5">
              <ColumnIcon column="memo" />내용
            </span>
          </th>
          <th scope="col" className={`${th} text-right`}>
            <span className="flex items-center justify-end gap-1.5">
              <ColumnIcon column="amount" />금액
            </span>
          </th>
          <th scope="col" className={`${th} text-right`}>
            <span className="flex items-center justify-end gap-1.5">
              <ColumnIcon column="account" />잔액
            </span>
          </th>
          <th scope="col" className={th}>
            <span className="flex items-center gap-1.5">
              <ColumnIcon column="date" />날짜
            </span>
          </th>
          <th scope="col" className={th}>
            <span className="sr-only">수정</span>
          </th>
        </tr>
      </thead>
    </table>
  );
}

/** 입금·출금 구분 글자 모양(배지) */
export function KindPill({ kind }: { kind: ReserveKind }) {
  return (
    <span
      className={`inline-block rounded-md px-1.5 py-0.5 text-xs font-semibold ${
        kind === "in" ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
      }`}
    >
      {KIND_LABEL[kind]}
    </span>
  );
}

/** 한 날짜의 기록 줄들 */
export function ReserveTableBody({ items }: { items: ReserveEntry[] }) {
  return (
    <table className={TABLE_CLASS}>
      <ReserveColGroup />
      <tbody className="divide-y divide-border">
        {items.map((item) => (
          <EditableReserveRow key={`${item.id}|${item.kind}|${item.amount}|${item.occurredOn}|${item.memo}`} item={item} />
        ))}
      </tbody>
    </table>
  );
}

const compactInput =
  "w-full min-w-0 rounded-lg border border-border bg-background px-2 py-1 text-sm font-semibold outline-none transition-colors placeholder:font-normal focus:border-accent";

/**
 * 표의 한 줄. 줄이나 연필 아이콘을 누르면 그 자리에서 입력 칸으로 바뀌고,
 * 저장(Enter)·취소(Esc)·삭제(확인 후)를 줄 안에서 처리한다.
 */
function EditableReserveRow({ item }: { item: ReserveEntry }) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [kind, setKind] = useState<ReserveKind>(item.kind);
  const [memo, setMemo] = useState(item.memo);
  const [amount, setAmount] = useState(formatAmountInput(String(item.amount)));
  const [date, setDate] = useState(item.occurredOn);
  const formId = useId();
  const label = `${item.memo || "내용 없음"} ${KIND_LABEL[item.kind]} ${formatWon(item.amount)}`;
  const isIn = item.kind === "in";

  function startEdit() {
    setKind(item.kind);
    setMemo(item.memo);
    setAmount(formatAmountInput(String(item.amount)));
    setDate(item.occurredOn);
    setError(null);
    setEditing(true);
  }

  function cancel() {
    setEditing(false);
    setConfirmingDelete(false);
    setError(null);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateReserveEntry(item.id, { kind, amount, occurredOn: date, memo });
      if (result.ok) cancel();
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteReserveEntry(item.id);
      // 성공하면 목록이 다시 그려지면서 이 줄이 사라진다.
      if (!result.ok) {
        setError(result.error);
        setConfirmingDelete(false);
      }
    });
  }

  if (!editing) {
    return (
      <tr onClick={startEdit} className="cursor-pointer transition-colors hover:bg-surface">
        <td className={cellClass}>
          <KindPill kind={item.kind} />
        </td>
        <td className={cellClass} title={item.memo}>
          {item.memo && (
            <span className="flex items-center gap-1.5">
              <span className="text-muted">
                <CellIcon kind="memo" />
              </span>
              <span className="truncate">{item.memo}</span>
            </span>
          )}
        </td>
        <td className={`${cellClass} text-right tabular-nums ${isIn ? "text-income" : "text-expense"}`}>
          {isIn ? "+" : "-"}
          {formatNumber(item.amount)}
        </td>
        <td className={`${cellClass} text-right tabular-nums ${item.balanceAfter < 0 ? "text-expense" : ""}`}>
          {formatNumber(item.balanceAfter)}
        </td>
        <td className={cellClass}>{formatMonthDay(item.occurredOn)}</td>
        <td className={`${CELL_DIVIDER} px-1 py-0.5 text-center`}>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              startEdit();
            }}
            aria-label={`${label} 수정`}
            className={`${iconButton} text-muted hover:bg-background hover:text-foreground`}
          >
            <Svg>
              <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
              <path d="m15 5 4 4" />
            </Svg>
          </button>
        </td>
      </tr>
    );
  }

  return (
    <>
      <tr
        onKeyDown={(event) => {
          if (event.key === "Escape") cancel();
        }}
        className="bg-surface/60"
      >
        <td className={`${CELL_DIVIDER} p-1.5`}>
          <select
            form={formId}
            autoFocus
            value={kind}
            onChange={(event) => setKind(event.target.value as ReserveKind)}
            aria-label="구분"
            className={compactInput}
          >
            <option value="in">입금</option>
            <option value="out">출금</option>
          </select>
        </td>
        <td className={`${CELL_DIVIDER} p-1.5`}>
          <input
            type="text"
            form={formId}
            maxLength={MAX_RESERVE_MEMO_LENGTH}
            autoComplete="off"
            placeholder="내용"
            aria-label="내용"
            value={memo}
            onChange={(event) => setMemo(event.target.value)}
            className={compactInput}
          />
        </td>
        <td className={`${CELL_DIVIDER} p-1.5`}>
          <input
            type="text"
            form={formId}
            inputMode="numeric"
            autoComplete="off"
            required
            placeholder="0"
            aria-label="금액"
            value={amount}
            onChange={(event) => setAmount(formatAmountInput(event.target.value))}
            className={`${compactInput} text-right tabular-nums`}
          />
        </td>
        <td className={`${cellClass} text-right font-normal text-muted tabular-nums`}>{formatNumber(item.balanceAfter)}</td>
        <td className={`${CELL_DIVIDER} p-1.5`}>
          <input
            type="date"
            form={formId}
            required
            aria-label="날짜"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={compactInput}
          />
        </td>
        <td className={`${CELL_DIVIDER} p-1.5`}>
          {/* <tr> 안에는 form을 둘 수 없어서, 칸들은 form 속성으로 이 폼에 속하게 했다. */}
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
            className="flex items-center justify-center gap-0.5"
          >
            <button
              type="submit"
              disabled={pending}
              aria-label="저장"
              title="저장 (Enter)"
              className={`${iconButton} bg-accent text-accent-foreground hover:opacity-90`}
            >
              <Svg>
                <path d="m20 6-11 11-5-5" />
              </Svg>
            </button>
            <button
              type="button"
              onClick={cancel}
              aria-label="취소"
              title="취소 (Esc)"
              className={`${iconButton} text-muted hover:bg-background hover:text-foreground`}
            >
              <Svg>
                <path d="M18 6 6 18M6 6l12 12" />
              </Svg>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label="삭제"
              title="삭제"
              className={`${iconButton} text-expense hover:bg-background`}
            >
              <Svg>
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </Svg>
            </button>
          </form>
        </td>
      </tr>

      {confirmingDelete && (
        <tr className="bg-surface/60">
          <td colSpan={6} className="px-3 py-2">
            <div className="flex items-center justify-end gap-2 text-sm">
              <span role="alert" className="font-medium">
                &lsquo;{item.memo || "내용 없음"}&rsquo; {KIND_LABEL[item.kind]} {formatWon(item.amount)}을 삭제할까요? 잔액도 함께 바뀌고 되돌릴 수 없어요.
              </span>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                disabled={pending}
                className="rounded-lg border border-border px-3 py-1.5 font-medium transition-colors hover:border-accent disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent"
              >
                취소
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={remove}
                className="rounded-lg bg-expense px-3 py-1.5 font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-expense"
              >
                {pending ? "삭제하는 중…" : "삭제"}
              </button>
            </div>
          </td>
        </tr>
      )}

      {error && (
        <tr className="bg-surface/60">
          <td colSpan={6} className="px-3 pb-2">
            <p role="alert" className="text-sm font-medium text-expense">
              {error}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
