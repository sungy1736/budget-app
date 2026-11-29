import Link from "next/link";
import { Suspense } from "react";
import { CategoryManager } from "@/components/category-manager";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/session";
import { listCategories } from "@/lib/transactions";

export default function CategoriesPage() {
  return (
    <Narrow>
      <PageHeader title="카테고리 관리" />
      <Link
        href="/settings"
        className="-mt-3 mb-5 w-fit text-sm font-medium text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        ← 설정으로
      </Link>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface" />}>
        <Categories />
      </Suspense>
    </Narrow>
  );
}

async function Categories() {
  await requireUser();
  const categories = await listCategories();
  return <CategoryManager categories={categories} />;
}
