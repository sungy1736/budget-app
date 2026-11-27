import { EmptyState } from "@/components/empty-state";
import { Narrow } from "@/components/narrow";
import { PageHeader } from "@/components/page-header";

export default function SettingsPage() {
  return (
    <Narrow>
      <PageHeader title="설정" />
      <EmptyState
        title="설정을 준비하고 있어요"
        description="카테고리 관리가 여기에 들어올 예정이에요."
      />
    </Narrow>
  );
}
