import { EmptyState } from "@/components/empty-state";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";

export default function StatsPage() {
  return (
    <Narrow>
      <PageHeader title="통계" />
      <EmptyState
        title="통계를 준비하고 있어요"
        description="거래가 쌓이면 월별 지출과 카테고리별 비율이 여기에 보여요."
      />
    </Narrow>
  );
}
