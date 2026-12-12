"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { importCardRows, previewCardImport, type ImportResult } from "@/app/cards/actions";
import {
  defaultBillingMonth,
  MAX_IMPORT_ROWS,
  MAX_LABEL_LENGTH,
  type CardRow,
  type ParsedStatement,
} from "@/lib/card-import";
import { issuerCardName } from "@/lib/card-issuers";
import { readStatementFile } from "@/lib/card-parsers/read-file";
import { formatMonthLabel, isMonth, isValidDate } from "@/lib/date";
import { periodKeyForDate, periodStart, type PeriodSettings } from "@/lib/period";
import { formatWon } from "@/lib/format";

// 엑셀 파일 크기 제한. 카드사 파일은 보통 수십~수백 KB라서 넉넉하다.
const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** 내역(지출)에 등록할 때 고를 수 있는 지출 카테고리 */
export type ExpenseCategoryOption = { id: number; name: string; icon: string };

/** 카드값 지출의 기본 카테고리: 이름이 '카드값', 없으면 '카드'가 들어간 것, 그것도 없으면 새로 만들기 */
function defaultExpenseCategory(categories: ExpenseCategoryOption[]): string {
  const found =
    categories.find((category) => category.name === "카드값") ??
    categories.find((category) => category.name.includes("카드"));
  return found ? String(found.id) : "new";
}

type Item = { row: CardRow; isNew: boolean; include: boolean; label: string };

type Stage =
  | { kind: "idle" }
  | { kind: "busy"; message: string }
  | {
      kind: "preview";
      fileName: string;
      statement: ParsedStatement;
      items: Item[];
      /** 이 명세서가 청구되는 달("YYYY-MM"). 이 달의 카드내역으로 저장한다. */
      billingMonth: string;
      /** 이 카드사·청구월 카드값 합계를 내역에 지출 한 건으로도 등록할지 */
      expenseOn: boolean;
      /** 지출 카테고리: 카테고리 id 또는 "new"('카드값' 카테고리를 새로 만든다) */
      expenseCategory: string;
      /** 지출 날짜(카드값이 빠져나가는 날) "YYYY-MM-DD" */
      payDate: string;
      saving: boolean;
    }
  | { kind: "done"; issuer: string; result: Extract<ImportResult, { ok: true }> };

const buttonClass =
  "rounded-xl border border-border bg-background px-4 py-2.5 text-base font-medium transition-colors hover:border-accent disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primaryClass =
  "rounded-xl bg-accent px-4 py-2.5 text-base font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** "2026-10-12" → "10/12" */
function shortDate(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}/${day}`;
}

/**
 * 카드사 엑셀을 올려 카드 사용 내역을 만든다.
 * 파일은 이 브라우저 안에서만 읽고 버린다(서버로 보내지도, 저장하지도 않는다). 서버에는 확인을 마친 줄만 보낸다.
 */
/**
 * 카드값 지출 날짜의 기본값: 그 기간의 시작일(급여일). 기간을 따로 정하지 않았다면(달력 월) 예전처럼 그 달 25일로 한다.
 */
function defaultPayDate(settings: PeriodSettings, billingMonth: string): string {
  const custom = settings.startDay !== 1 || settings.overrides[billingMonth]?.startDate;
  return custom ? periodStart(settings, billingMonth) : `${billingMonth}-25`;
}

export function CardImport({
  categories,
  settings,
}: {
  categories: ExpenseCategoryOption[];
  /** 기간 설정. 카드값 지출 날짜의 기본값(그 기간의 시작일 = 급여일)과 이동 링크에 쓴다. */
  settings: PeriodSettings;
}) {
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 고를 수 있게 비운다.
    event.target.value = "";
    if (!file) return;
    setError(null);

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setError("카드사에서 받은 이용내역 파일(.xlsx 또는 .xls)만 올릴 수 있어요.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("파일이 너무 커요. 5MB 이하의 카드 이용내역 파일을 올려 주세요.");
      return;
    }

    setStage({ kind: "busy", message: "파일을 읽는 중…" });
    // 파일 형식(엑셀/HTML 표)과 카드사는 파일 내용으로 알아낸다.
    const parsed = await readStatementFile(file);
    if (!parsed.ok) {
      setStage({ kind: "idle" });
      setError(parsed.error);
      return;
    }
    const { statement } = parsed;
    if (statement.rows.length > MAX_IMPORT_ROWS) {
      setStage({ kind: "idle" });
      setError(`한 번에 ${MAX_IMPORT_ROWS}건까지 가져올 수 있어요.`);
      return;
    }

    setStage({ kind: "busy", message: "이미 등록된 내역인지 확인하는 중…" });
    const preview = await previewCardImport(statement.issuer, statement.rows);
    if (!preview.ok) {
      setStage({ kind: "idle" });
      setError(preview.error);
      return;
    }
    setStage({
      kind: "preview",
      fileName: file.name,
      statement,
      saving: false,
      billingMonth: defaultBillingMonth(statement),
      expenseOn: true,
      expenseCategory: defaultExpenseCategory(categories),
      // 카드값은 보통 급여일(기간의 시작일)에 빠져나간다. 날짜는 미리보기에서 고친다.
      payDate: defaultPayDate(settings, defaultBillingMonth(statement)),
      items: statement.rows.map((row, index) => ({
        row,
        isNew: preview.items[index].isNew,
        include: preview.items[index].isNew,
        label: preview.items[index].label,
      })),
    });
  }

  function updateItems(update: (items: Item[]) => Item[]) {
    setStage((current) =>
      current.kind === "preview" ? { ...current, items: update(current.items) } : current,
    );
  }

  /** 같은 가맹점은 같은 분류가 되도록 한 줄을 고치면 같은 가맹점의 다른 줄도 함께 바꾼다. */
  function changeLabel(merchant: string, label: string) {
    updateItems((items) =>
      items.map((item) => (item.row.merchant === merchant ? { ...item, label } : item)),
    );
  }

  async function save() {
    if (stage.kind !== "preview") return;
    const chosen = stage.items.filter((item) => item.include && item.isNew);
    if (!isMonth(stage.billingMonth)) {
      setError("청구월을 선택해 주세요.");
      return;
    }
    if (stage.expenseOn && !isValidDate(stage.payDate)) {
      setError("내역에 등록할 날짜를 확인해 주세요.");
      return;
    }
    // 새 줄이 없어도, 내역에 카드값을 올리는 경우에는 저장할 수 있다.
    if (chosen.length === 0 && !stage.expenseOn) return;
    setError(null);
    setStage({ ...stage, saving: true });
    const result = await importCardRows(
      stage.statement.issuer,
      chosen.map((item) => ({ ...item.row, label: item.label.trim() })),
      stage.billingMonth,
      stage.expenseOn
        ? {
            categoryId: stage.expenseCategory === "new" ? "new" : Number(stage.expenseCategory),
            date: stage.payDate,
          }
        : null,
    );
    if (!result.ok) {
      setStage({ ...stage, saving: false });
      setError(result.error);
      return;
    }
    setStage({ kind: "done", issuer: stage.statement.issuer, result });
  }

  const errorMessage = error && (
    <p role="alert" className="mt-3 text-sm font-medium text-expense">
      {error}
    </p>
  );

  if (stage.kind === "done") {
    const { inserted, skipped, billingMonth, expense } = stage.result;
    const cardName = issuerCardName(stage.issuer);
    return (
      <section aria-label="가져오기 결과" className="mb-6 rounded-2xl border border-border bg-surface p-4">
        <p role="status" className="font-bold">
          {inserted}건을 저장했어요.
          {skipped > 0 && (
            <span className="ml-1 font-normal text-muted">이미 등록된 {skipped}건은 건너뛰었어요.</span>
          )}
        </p>
        {expense && (expense.status === "created" || expense.status === "updated") && (
          <p className="mt-2 text-sm">
            {expense.status === "created"
              ? `내역에 ${cardName} ${formatMonthLabel(billingMonth)} 청구분 ${formatWon(expense.amount)}을 지출로 등록했어요(${shortDate(expense.date)}).`
              : `내역에 이미 있는 ${cardName} ${formatMonthLabel(billingMonth)} 청구분 지출의 금액을 ${formatWon(expense.amount)}으로 맞췄어요.`}{" "}
            <Link href={`/history?month=${periodKeyForDate(settings, expense.date)}`} className="font-medium text-accent hover:underline">
              내역에서 보기
            </Link>
          </p>
        )}
        {expense?.status === "skipped" && (
          <p role="alert" className="mt-2 text-sm font-medium text-expense">
            {expense.reason === "no-total"
              ? "카드값 합계가 0원 이하라 내역에는 등록하지 않았어요."
              : "카드값 합계가 너무 커서 내역에는 등록하지 않았어요."}
          </p>
        )}
        <p className="mt-2 text-sm">
          <Link
            href={`/cards?month=${billingMonth}`}
            className="rounded-full border border-border bg-background px-3 py-1 font-medium text-accent hover:border-accent"
          >
            {formatMonthLabel(billingMonth)} 카드내역 보기
          </Link>
        </p>
        <button type="button" className={`${buttonClass} mt-4`} onClick={() => setStage({ kind: "idle" })}>
          다른 파일 올리기
        </button>
      </section>
    );
  }

  if (stage.kind === "preview") {
    const { statement, items, saving, fileName, billingMonth, expenseOn, expenseCategory, payDate } = stage;
    const cardName = issuerCardName(statement.issuer);
    const selectedCategory = categories.find((category) => String(category.id) === expenseCategory);
    const expenseValid = isValidDate(payDate);
    const total = statement.rows.reduce((sum, row) => sum + row.amount, 0);
    const newCount = items.filter((item) => item.isNew).length;
    const chosenCount = items.filter((item) => item.include && item.isNew).length;
    const countMatches = statement.expectedCount === null || statement.expectedCount === statement.rows.length;
    const totalMatches = statement.expectedTotal === null || statement.expectedTotal === statement.billedTotal;
    const hasExpected = statement.expectedCount !== null || statement.expectedTotal !== null;

    // 파일 안의 이용기간(가장 이른 이용일 ~ 가장 늦은 이용일)
    const dates = statement.rows.map((row) => row.usedOn).sort();
    const period = `${shortDate(dates[0])} ~ ${shortDate(dates[dates.length - 1])}`;

    return (
      <section aria-label="가져오기 미리보기" className="mb-6 rounded-2xl border border-border bg-surface/50 p-4">
        <h2 className="font-bold">미리보기 · {fileName}</h2>
        <p className="mt-1 text-sm text-muted">
          {statement.rows.length}건을 읽었어요(합계 {formatWon(total)}). 새 내역 {newCount}건,
          이미 등록된 내역 {statement.rows.length - newCount}건이에요.
        </p>

        {hasExpected && (
          <p
            role="status"
            className={`mt-2 text-sm font-medium ${countMatches && totalMatches ? "text-income" : "text-expense"}`}
          >
            {countMatches && totalMatches
              ? `✓ 파일 맨 아래의 합계(${statement.expectedCount ?? "?"}건, ${formatWon(statement.expectedTotal ?? statement.billedTotal)})와 일치해요.`
              : `파일 맨 아래의 합계(${statement.expectedCount ?? "?"}건, ${statement.expectedTotal === null ? "금액 없음" : formatWon(statement.expectedTotal)})와 읽은 결과(${statement.rows.length}건, ${formatWon(statement.billedTotal)})가 달라요. 파일을 확인해 주세요.`}
          </p>
        )}
        {statement.notes.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {statement.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
        {statement.warnings.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-expense">
            {statement.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          <label htmlFor="billing-month" className="font-medium">
            청구월
          </label>
          <input
            id="billing-month"
            type="month"
            value={billingMonth}
            disabled={saving}
            onChange={(event) =>
              setStage((current) => {
                if (current.kind !== "preview") return current;
                const next = event.target.value;
                // 지출 날짜를 아직 바꾸지 않았으면(기본값이면) 새 청구월 기간의 시작일로 옮긴다.
                const payDate =
                  isMonth(next) && current.payDate === defaultPayDate(settings, current.billingMonth)
                    ? defaultPayDate(settings, next)
                    : current.payDate;
                return { ...current, billingMonth: next, payDate };
              })
            }
            className="rounded-lg border border-border bg-background px-2.5 py-1.5 outline-none focus:border-accent disabled:opacity-60"
          />
          <span className="text-muted">
            이용기간 {period} · 이 달 카드내역으로 저장돼요(이전 달에 쓴 내역도 포함).
          </span>
        </div>

        <div className="relative mt-3 overflow-x-auto rounded-xl border border-border bg-background">
          <table className="w-full min-w-[40rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border text-left text-muted">
                <th scope="col" className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="새 내역 모두 선택"
                    checked={newCount > 0 && chosenCount === newCount}
                    disabled={newCount === 0 || saving}
                    onChange={(event) =>
                      updateItems((list) =>
                        list.map((item) => (item.isNew ? { ...item, include: event.target.checked } : item)),
                      )
                    }
                    className="size-4"
                  />
                </th>
                <th scope="col" className="px-3 py-2 font-medium">이용일</th>
                <th scope="col" className="px-3 py-2 font-medium">가맹점</th>
                <th scope="col" className="px-3 py-2 font-medium">구분</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">금액</th>
                <th scope="col" className="w-36 px-3 py-2 font-medium">분류</th>
                <th scope="col" className="px-3 py-2 font-medium">상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item, index) => (
                <tr key={index} className={item.isNew ? "" : "text-muted"}>
                  <td className="px-3 py-1.5">
                    <input
                      type="checkbox"
                      aria-label={`${item.row.usedOn} ${item.row.merchant} 등록`}
                      checked={item.include && item.isNew}
                      disabled={!item.isNew || saving}
                      onChange={(event) =>
                        updateItems((list) =>
                          list.map((other, i) => (i === index ? { ...other, include: event.target.checked } : other)),
                        )
                      }
                      className="size-4"
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{item.row.usedOn.slice(5).replace("-", "/")}</td>
                  <td className="px-3 py-1.5">{item.row.merchant}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{item.row.kind}</td>
                  <td
                    className={`whitespace-nowrap px-3 py-1.5 text-right font-semibold tabular-nums ${item.row.amount < 0 ? "text-income" : ""}`}
                  >
                    {formatWon(item.row.amount)}
                  </td>
                  <td className="px-3 py-1">
                    <input
                      type="text"
                      value={item.label}
                      maxLength={MAX_LABEL_LENGTH}
                      autoComplete="off"
                      disabled={!item.isNew || saving}
                      placeholder="분류"
                      aria-label={`${item.row.merchant} 분류`}
                      onChange={(event) => changeLabel(item.row.merchant, event.target.value)}
                      className="w-full min-w-0 rounded-lg border border-border bg-background px-2 py-1 text-sm outline-none focus:border-accent disabled:opacity-60"
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5">
                    {item.isNew ? (
                      <span className="rounded-full bg-income/10 px-2 py-0.5 text-xs font-medium text-income">새 내역</span>
                    ) : (
                      <span className="rounded-full bg-border px-2 py-0.5 text-xs font-medium">이미 등록됨</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">
          분류는 가맹점별로 기억해서 다음 업로드부터 자동으로 붙어요. 같은 가맹점은 한 번에 같은 분류가 돼요. 비고(카드를 쓴 사람)는 등록한 뒤 목록에서 골라요.
        </p>

        <fieldset
          aria-label="내역에 지출로 등록"
          disabled={saving}
          className="mt-4 rounded-xl border border-border bg-background p-3 text-sm"
        >
          <label className="flex items-start gap-2 font-medium">
            <input
              type="checkbox"
              checked={expenseOn}
              onChange={(event) =>
                setStage((current) =>
                  current.kind === "preview" ? { ...current, expenseOn: event.target.checked } : current,
                )
              }
              className="mt-0.5 size-4"
            />
            <span>
              내역에 {cardName} {formatMonthLabel(billingMonth)} 카드값을 지출 한 건으로도 등록
              <span className="mt-0.5 block font-normal text-muted">
                이 달 {cardName} 카드내역의 합계가 지출 한 건으로 들어가요. 같은 달 파일을 다시 올리거나 카드내역을 지우면 그
                지출의 금액이 자동으로 맞춰져요(이미 있는 지출은 금액만 바뀌고, 날짜·카테고리는 그대로예요).
              </span>
            </span>
          </label>
          {expenseOn && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="flex items-center gap-2">
                <span className="font-medium">카테고리</span>
                <select
                  value={expenseCategory}
                  onChange={(event) =>
                    setStage((current) =>
                      current.kind === "preview" ? { ...current, expenseCategory: event.target.value } : current,
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 outline-none focus:border-accent"
                >
                  {!categories.some((category) => category.name === "카드값") && (
                    <option value="new">💳 카드값 (새로 만들기)</option>
                  )}
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.icon ? `${category.icon} ` : ""}
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2">
                <span className="font-medium">날짜</span>
                <input
                  type="date"
                  value={payDate}
                  onChange={(event) =>
                    setStage((current) =>
                      current.kind === "preview" ? { ...current, payDate: event.target.value } : current,
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 outline-none focus:border-accent"
                />
                <span className="text-muted">카드값이 빠져나가는 날</span>
              </label>
              {selectedCategory?.name === "생활비" && (
                <p className="basis-full text-expense">
                  &lsquo;생활비&rsquo; 카테고리에 넣으면 한 달 생활비 예산에 카드값이 더해져요. 다른 카테고리를 권해요.
                </p>
              )}
            </div>
          )}
        </fieldset>

        {errorMessage}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={
              saving ||
              !isMonth(billingMonth) ||
              (chosenCount === 0 && !(expenseOn && expenseValid))
            }
            onClick={save}
            className={primaryClass}
          >
            {saving
              ? "저장하는 중…"
              : chosenCount === 0 && expenseOn
                ? "카드값만 내역에 등록하기"
                : `${chosenCount}건 등록하기`}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setError(null);
              setStage({ kind: "idle" });
            }}
            className={buttonClass}
          >
            취소
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="카드 엑셀 올리기" className="mb-6 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-bold">카드 이용내역 엑셀 올리기</h2>
      <p className="mt-1 text-sm text-muted">
        KB국민카드(.xlsx)나 현대카드(.xls)에서 받은 이용내역 파일을 고르면 이 브라우저에서 읽어 내역을 만들어요.
        파일은 저장하지 않고, 서버로 보내지도 않아요. 올린 뒤 미리보기에서 확인하고 등록해요.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        onChange={onFileChange}
        disabled={stage.kind === "busy"}
        aria-label="카드 이용내역 엑셀 파일"
        className="sr-only"
      />
      <button
        type="button"
        disabled={stage.kind === "busy"}
        onClick={() => inputRef.current?.click()}
        className={`${primaryClass} mt-3`}
      >
        {stage.kind === "busy" ? stage.message : "이용내역 파일 선택"}
      </button>
      {errorMessage}
    </section>
  );
}
