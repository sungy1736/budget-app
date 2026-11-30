"use client";

import { useState, useTransition } from "react";
import {
  MAX_CATEGORY_ICON_LENGTH,
  MAX_CATEGORY_NAME_LENGTH,
} from "@/lib/category-input";
import type { Category } from "@/lib/transactions";
import type { TransactionType } from "@/lib/transaction-input";
import {
  createCategory,
  moveCategory,
  removeCategory,
  restoreCategory,
  updateCategory,
  type CategoryResult,
} from "@/app/settings/categories/actions";

const SECTIONS: { type: TransactionType; title: string }[] = [
  { type: "expense", title: "지출 카테고리" },
  { type: "income", title: "수입 카테고리" },
];

const smallButton =
  "shrink-0 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-accent disabled:opacity-40 disabled:hover:border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const textInput =
  "min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError: boolean } | null>(null);

  /** 서버 액션을 실행하고 결과 문구를 화면에 보여 준다. 성공하면 onSuccess를 부른다. */
  function run(action: () => Promise<CategoryResult>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setNotice(result.message ? { text: result.message, isError: false } : null);
        onSuccess?.();
      } else {
        setNotice({ text: result.error, isError: true });
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <p
        role="status"
        className={`text-sm font-medium empty:hidden ${notice?.isError ? "text-expense" : "text-muted"}`}
      >
        {notice?.text}
      </p>

      {SECTIONS.map(({ type, title }) => {
        const all = categories.filter((category) => category.type === type);
        const active = all.filter((category) => !category.archived);
        const archived = all.filter((category) => category.archived);

        return (
          <section key={type} aria-label={title} className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">{title}</h2>

            {active.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
                보이는 카테고리가 없어요. 아래에서 추가해 주세요.
              </p>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {active.map((category, index) => (
                  <li key={category.id} className="px-3 py-2.5">
                    {editingId === category.id ? (
                      <EditRow
                        category={category}
                        pending={pending}
                        onCancel={() => setEditingId(null)}
                        onSave={(icon, name) =>
                          run(
                            () => updateCategory(category.id, icon, name),
                            () => setEditingId(null),
                          )
                        }
                      />
                    ) : deletingId === category.id ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-medium">
                          &lsquo;{category.name}&rsquo;을(를) 삭제할까요? 이 카테고리로 입력한
                          거래나 생활비 사용 내역이 있으면 삭제하지 않고 숨겨요.
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={smallButton}
                            disabled={pending}
                            onClick={() => setDeletingId(null)}
                          >
                            취소
                          </button>
                          <button
                            type="button"
                            className={`${smallButton} border-expense text-expense`}
                            disabled={pending}
                            onClick={() =>
                              run(
                                () => removeCategory(category.id),
                                () => setDeletingId(null),
                              )
                            }
                          >
                            {pending ? "처리하는 중…" : "삭제"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-base">
                          <span aria-hidden="true" className="inline-block w-7">
                            {category.icon}
                          </span>
                          {category.name}
                        </span>
                        <button
                          type="button"
                          aria-label={`${category.name} 위로 이동`}
                          className={smallButton}
                          disabled={pending || index === 0}
                          onClick={() => run(() => moveCategory(category.id, "up"))}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`${category.name} 아래로 이동`}
                          className={smallButton}
                          disabled={pending || index === active.length - 1}
                          onClick={() => run(() => moveCategory(category.id, "down"))}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className={smallButton}
                          disabled={pending}
                          onClick={() => {
                            setNotice(null);
                            setDeletingId(null);
                            setEditingId(category.id);
                          }}
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          className={`${smallButton} text-expense`}
                          disabled={pending}
                          onClick={() => {
                            setNotice(null);
                            setEditingId(null);
                            setDeletingId(category.id);
                          }}
                        >
                          삭제
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <AddRow
              pending={pending}
              onAdd={(icon, name, reset) =>
                run(() => createCategory(type, icon, name), reset)
              }
            />

            {archived.length > 0 && (
              <details className="rounded-2xl border border-border bg-surface px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium text-muted">
                  숨긴 카테고리 {archived.length}개
                </summary>
                <ul className="mt-2 divide-y divide-border">
                  {archived.map((category) => (
                    <li key={category.id} className="flex items-center gap-2 py-2">
                      <span className="min-w-0 flex-1 truncate text-base text-muted">
                        <span aria-hidden="true" className="inline-block w-7">
                          {category.icon}
                        </span>
                        {category.name}
                      </span>
                      <button
                        type="button"
                        className={smallButton}
                        disabled={pending}
                        onClick={() => run(() => restoreCategory(category.id))}
                      >
                        다시 보이기
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

function EditRow({
  category,
  pending,
  onSave,
  onCancel,
}: {
  category: Category;
  pending: boolean;
  onSave: (icon: string, name: string) => void;
  onCancel: () => void;
}) {
  const [icon, setIcon] = useState(category.icon);
  const [name, setName] = useState(category.name);

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(icon, name);
      }}
    >
      <input
        value={icon}
        onChange={(event) => setIcon(event.target.value)}
        maxLength={MAX_CATEGORY_ICON_LENGTH}
        aria-label="아이콘(이모지)"
        placeholder="🙂"
        className={`${textInput} w-14 text-center`}
      />
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={MAX_CATEGORY_NAME_LENGTH}
        aria-label="카테고리 이름"
        required
        autoFocus
        className={`${textInput} flex-1`}
      />
      <button type="button" className={smallButton} disabled={pending} onClick={onCancel}>
        취소
      </button>
      <button
        type="submit"
        disabled={pending}
        className="shrink-0 whitespace-nowrap rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        저장
      </button>
    </form>
  );
}

function AddRow({
  pending,
  onAdd,
}: {
  pending: boolean;
  onAdd: (icon: string, name: string, reset: () => void) => void;
}) {
  const [icon, setIcon] = useState("");
  const [name, setName] = useState("");

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(icon, name, () => {
          setIcon("");
          setName("");
        });
      }}
    >
      <input
        value={icon}
        onChange={(event) => setIcon(event.target.value)}
        maxLength={MAX_CATEGORY_ICON_LENGTH}
        aria-label="새 카테고리 아이콘(이모지)"
        placeholder="🙂"
        className={`${textInput} w-14 text-center`}
      />
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={MAX_CATEGORY_NAME_LENGTH}
        aria-label="새 카테고리 이름"
        placeholder="새 카테고리 이름"
        required
        className={`${textInput} flex-1`}
      />
      <button
        type="submit"
        disabled={pending}
        className="shrink-0 whitespace-nowrap rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        추가
      </button>
    </form>
  );
}
