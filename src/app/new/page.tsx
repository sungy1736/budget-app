import { Suspense } from "react";
import { connection } from "next/server";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { TransactionForm } from "@/components/transaction-form";
import { todayInSeoul } from "@/lib/date";
import { requireUser } from "@/lib/session";
import { listCategories, listSuggestions } from "@/lib/transactions";
import { createTransaction } from "./actions";

export default function NewTransactionPage() {
  return (
    <Narrow>
      <PageHeader title="거래 등록" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
        <NewTransactionForm />
      </Suspense>
    </Narrow>
  );
}

async function NewTransactionForm() {
  // 오늘 날짜는 요청마다 달라지므로 요청 시점에 계산한다.
  const user = await requireUser();
  await connection();
  const [categories, suggestions] = await Promise.all([
    listCategories(),
    listSuggestions(user.id),
  ]);
  return (
    <TransactionForm
      categories={categories}
      suggestions={suggestions}
      action={createTransaction}
      initial={{
        type: "expense",
        categoryId: "",
        amount: "",
        occurredOn: todayInSeoul(),
        memo: "",
        kind: "",
        account: "",
        fundRoute: "",
      }}
    />
  );
}
