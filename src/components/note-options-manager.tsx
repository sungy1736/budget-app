"use client";

import { useState, useTransition } from "react";
import { addNoteOption, removeNoteOption } from "@/app/settings/card-notes/actions";
import { FormMessage, inputClass, primaryButton, smallButton } from "@/components/form-ui";
import { MAX_NOTE_OPTION_LENGTH, MAX_NOTE_OPTIONS, NOTE_SPLIT_SEPARATOR, splitNote } from "@/lib/card-import";

/** 설정 > 카드 비고: 카드내역의 비고(쓴 사람) 선택지를 추가·삭제한다. */
export function NoteOptionsManager({ options }: { options: string[] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, onDone?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) onDone?.();
      else setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-border bg-surface p-4">
        <h2 className="mb-1 font-semibold">선택지 ({options.length}/{MAX_NOTE_OPTIONS})</h2>
        <p className="mb-3 text-sm text-muted">
          카드내역의 비고에서 고를 이름이에요. 이름에 &lsquo;{NOTE_SPLIT_SEPARATOR.trim()}&rsquo;를 넣으면(예: A
          {NOTE_SPLIT_SEPARATOR}B) 여러 사람이 나눠 쓴 것으로 보고 비고별 합계에서 금액을 똑같이 나눠요.
        </p>
        {options.length === 0 ? (
          <p className="text-sm text-muted">아직 선택지가 없어요. 아래에서 추가해 주세요.</p>
        ) : (
          <ul className="divide-y divide-border">
            {options.map((option) => {
              const people = splitNote(option);
              return (
                <li key={option} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    {option}
                    {people && <span className="ml-2 text-xs text-muted">{people.length}명이 나눠 씀</span>}
                  </span>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => removeNoteOption(option))}
                    className={`${smallButton} text-expense`}
                  >
                    삭제
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">지워도 이미 그 비고를 적어 둔 카드내역은 그대로 남아요.</p>
      </section>

      <form
        className="flex gap-2 rounded-2xl border border-border bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => addNoteOption(name), () => setName(""));
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NOTE_OPTION_LENGTH}
          placeholder="예: 본인, 가족"
          aria-label="추가할 비고 이름"
          disabled={pending}
          className={inputClass}
        />
        <button type="submit" disabled={pending || name.trim() === ""} className={primaryButton}>
          추가
        </button>
      </form>
      <FormMessage error={error} />
    </div>
  );
}
