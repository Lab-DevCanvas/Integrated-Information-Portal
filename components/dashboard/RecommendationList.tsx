"use client";

import { useState } from "react";
import { SearchX } from "lucide-react";
import { OpportunityCard } from "@/components/opportunity/OpportunityCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingState } from "@/components/ui/LoadingState";
import type { PresentedOpportunity } from "@/lib/scoring/presentation";

interface Props {
  items: PresentedOpportunity[];
  pageSize?: number;
  onMore?: () => void;
  isLoading?: boolean;
}

export function RecommendationList({ items, pageSize = 8, onMore, isLoading = false }: Props) {
  const [visible, setVisible] = useState(pageSize);

  if (items.length === 0) {
    if (isLoading) return <LoadingState title="추천 기회를 불러오는 중이에요" />;
    return (
      <EmptyState
        icon={SearchX}
        title="표시할 공고가 없어요"
        description="새 공고가 등록되면 이곳에서 확인할 수 있어요."
      />
    );
  }

  const shown = items.slice(0, visible);

  return (
    <div className="space-y-3">
      {shown.map((item) => (
        <OpportunityCard
          key={item.opportunity.id} {...item}
        />
      ))}
      {visible >= items.length && onMore && (
        <div className="pt-2 text-center">
          <Button variant="secondary" onClick={() => { setVisible(v => v + pageSize); onMore(); }}>더보기</Button>
        </div>
      )}
      {visible < items.length && (
        <div className="pt-2 text-center">
          <Button variant="secondary" onClick={() => setVisible((v) => v + pageSize)}>
            더보기 ({items.length - visible}개 남음)
          </Button>
        </div>
      )}
    </div>
  );
}
