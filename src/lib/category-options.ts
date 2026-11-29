import type { Category } from "@/lib/transactions";
import type { TransactionType } from "@/lib/transaction-input";

/**
 * 입력 칸에 보여 줄 카테고리. 숨긴 카테고리는 빼되,
 * 지금 수정하는 거래가 쓰고 있는 카테고리는 남겨서 선택이 사라지지 않게 한다.
 */
export function selectableCategories(
  categories: Category[],
  type: TransactionType,
  currentCategoryId: string,
): Category[] {
  return categories.filter(
    (category) =>
      category.type === type &&
      (!category.archived || String(category.id) === currentCategoryId),
  );
}
