"use client";

import { LoadingState } from "@/components/ui/LoadingState";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { presentOpportunity } from "@/lib/scoring/presentation";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { RecommendationList } from "@/components/dashboard/RecommendationList";
import { Card } from "@/components/ui/Card";
import { fetchHome, browseCards, type HomeFeed, type ActivityListResponse } from "@/lib/api/crawlingClient";
import { mapActivityToOpportunity } from "@/lib/api/mapActivityToOpportunity";
import { catalog } from "@/lib/discovery";
import { useScoredOpportunities } from "@/lib/hooks/useScoredOpportunities";
import { useAppStore } from "@/lib/store/useAppStore";
import type { UserProfile } from "@/lib/types";

function TodayCards({ first, category, profile }: {
  first: ActivityListResponse;
  category: string;
  profile: UserProfile | null;
}) {
  const local = category === "all" || first.items.length === first.total;
  const [page, setPage] = useState(1);
  const [attempt, retry] = useState(0);
  const [data, setData] = useState<ActivityListResponse | null>(() => local ? first : null);
  const [failed, setFailed] = useState(false);
  const [loadedPage, setLoadedPage] = useState(local ? 1 : 0);
  useEffect(() => {
    if (page === loadedPage) return;
    const controller = new AbortController();
    browseCards({ page, todayOnly: true, includeExpired: true, main: category === "all" ? "" : category }, controller.signal)
      .then(next => {
        if (controller.signal.aborted) return;
        setData(prev => ({
          total: next.total,
          items: [...new Map([...(prev?.items ?? []), ...next.items].map(item => [item.id, item])).values()],
        }));
        setLoadedPage(page);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [category, page, attempt, loadedPage]);

  const items = (data?.items ?? []).map(mapActivityToOpportunity)
    .filter(item => category === "all" || item.mainCategory === category);
  if (!data && !failed) return <LoadingState title="오늘 공고를 확인하고 있어요" />;
  return <>
    {items.length > 0
      ? <RecommendationList pageSize={3} items={items.map(item => presentOpportunity(item, profile))}
          onMore={data && page * 20 < data.total && page === loadedPage ? () => setPage(p => p + 1) : undefined} />
      : !failed && <p className="py-5 text-sm text-slate-500">오늘 이 분야에 새로 등록된 공고가 없어요.</p>}
    {failed ? <button onClick={() => { setFailed(false); retry(v => v + 1); }}>오늘 공고 다시 불러오기</button>
      : page !== loadedPage && <p role="status">추가 공고를 불러오는 중이에요.</p>}
  </>;
}

export default function DashboardPage() {
  const { account, loading } = useAuth();
  const storedProfile = useAppStore((s) => s.profile);
  const profile = account ? storedProfile : null;
  const scored = useScoredOpportunities();
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [category, select] = useState<string>("all");

  useEffect(() => {
    const controller = new AbortController();
    fetchHome(controller.signal)
      .then(result => { if (!controller.signal.aborted) setFeed(result); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [attempt]);

  if (loading) return <LoadingState layout="panel" title="홈 화면을 불러오는 중이에요" />;
  const recommended = profile ? scored.filter(row => row.crawled ? (row.fit?.percent ?? 0) > 0 : (row.percent ?? 0) >= 70) : [];
  return (
    <div className="space-y-8">
      <DashboardHero signedIn={!!account} profile={profile} scored={profile ? scored : []} total={feed?.latest.total ?? null} newTodayCount={feed?.today.total ?? null} />
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">오늘 올라온 공고</h2>
        <p className="text-sm text-slate-500">한국시간 기준 오늘 처음 수집된 공고예요.</p>
        <div aria-label="오늘 공고 카테고리" role="group" className="flex flex-wrap gap-2">
          {[{ id: "all" as const, label: "전체" }, ...catalog.map(g=>({id:g.code,label:g.label}))].map(({ id, label }) => (
            <button key={id} onClick={() => select(id)} aria-pressed={category === id}
              className="rounded-full border px-3 py-1.5 text-sm aria-pressed:border-indigo-600 aria-pressed:bg-indigo-600 aria-pressed:text-white">
              {label}
            </button>
          ))}
        </div>
        {error ? <p role="alert">공고를 불러오지 못했어요. <button className="underline" onClick={() => { setError(false); retry(attempt + 1); }}>다시 시도</button></p>
          : feed ? <TodayCards key={category} first={feed.today} category={category} profile={profile} />
          : <LoadingState title="오늘 공고를 확인하고 있어요" />}
      </Card>
      <section id="recommendations" className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold">{recommended.length ? `추천 기회 ${recommended.length}건` : "최근 공고"}</h2>
        <RecommendationList key={recommended.length ? "recommended" : "latest"}
          items={recommended.length ? recommended : (feed?.latest.items ?? []).map(mapActivityToOpportunity).map(opportunity => presentOpportunity(opportunity, profile))}
          isLoading={!feed && !error} />
      </section>
    </div>
  );
}
