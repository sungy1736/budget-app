import Link from "next/link";
import { Suspense } from "react";
import { Narrow } from "@/components/narrow";
import { NoteOptionsManager } from "@/components/note-options-manager";
import { PageHeader } from "@/components/page-header";
import { listNoteOptions } from "@/lib/card-notes";
import { requireUser } from "@/lib/session";

export default function CardNotesPage() {
  return (
    <Narrow>
      <PageHeader title="카드 비고" />
      <p className="mb-4 text-sm text-muted">
        <Link href="/settings" className="font-medium text-accent underline">
          ← 설정
        </Link>
      </p>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-surface" />}>
        <CardNotesContent />
      </Suspense>
    </Narrow>
  );
}

async function CardNotesContent() {
  const user = await requireUser(); // 로그인하지 않았으면 여기서 로그인 화면으로 이동한다.
  const options = await listNoteOptions(user.id);
  return <NoteOptionsManager options={options} />;
}
