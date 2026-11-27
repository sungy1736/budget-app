import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DeleteTransactionButton } from "@/components/delete-transaction-button";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { TransactionForm } from "@/components/transaction-form";
import { formatNumber } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getTransaction, listCategories, listSuggestions } from "@/lib/transactions";
import { parseId } from "@/lib/transaction-input";
import { deleteTransaction, updateTransaction } from "./actions";

export default function EditTransactionPage({ searchParams }: PageProps<"/edit">) {
  return (
    <Narrow>
      <PageHeader title="거래 수정" />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-surface" />}>
        <EditTransaction searchParams={searchParams} />
      </Suspense>
    </Narrow>
  );
}

async function EditTransaction({
  searchParams,
}: Pick<PageProps<"/edit">, "searchParams">) {
  const user = await requireUser();
  const { id: rawId } = await searchParams;
  const id = parseId(rawId);
  if (id === null) notFound();

  const [transaction, categories, suggestions] = await Promise.all([
    getTransaction(id, user.id), // 내 거래가 아니면 없는 것과 똑같이 404
    listCategories(),
    listSuggestions(user.id),
  ]);
  if (!transaction) notFound();

  return (
    <div className="flex flex-col gap-8">
      <TransactionForm
        key={transaction.id}
        categories={categories}
        suggestions={suggestions}
        action={updateTransaction.bind(null, transaction.id)}
        submitLabel="수정 저장"
        initial={{
          type: transaction.type,
          categoryId: String(transaction.categoryId),
          amount: formatNumber(transaction.amount),
          occurredOn: transaction.occurredOn,
          memo: transaction.memo,
          kind: transaction.kind ?? "",
          account: transaction.account,
          fundRoute: transaction.fundRoute,
        }}
      />
      <DeleteTransactionButton action={deleteTransaction.bind(null, transaction.id)} />
    </div>
  );
}
