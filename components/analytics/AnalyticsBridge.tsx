"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { capture, forgetAccount, identifyAccount } from "@/lib/analytics/client";
import { eventsBetween } from "@/lib/analytics/storeEvents";
import { useAppStore } from "@/lib/store/useAppStore";

/** 로그인 상태·저장소·주소의 변화를 제품 이벤트로 옮긴다. 화면을 그리지 않는다. */
export function AnalyticsBridge() {
  const { account, loading, error } = useAuth();
  const accountId = account?.account_id;

  useEffect(() => {
    if (accountId) identifyAccount(accountId);
    // 불러오는 중이거나 확인에 실패한 것은 로그아웃이 아니다.
    else if (!loading && !error) forgetAccount();
  }, [accountId, loading, error]);

  useEffect(() => useAppStore.subscribe((state, previous) => {
    for (const { name, properties } of eventsBetween(previous, state)) capture(name, properties);
  }), []);

  return <Suspense fallback={null}><FilterEvents /></Suspense>;
}

/** 분류·지역·마감·검색어 필터는 모두 주소에 있다. 주소가 바뀐 것을 필터를 바꾼 것으로 적는다. */
function FilterEvents() {
  const pathname = usePathname();
  const filters = useSearchParams().toString();
  const last = useRef({ pathname, filters });

  useEffect(() => {
    const before = last.current;
    last.current = { pathname, filters };
    if (before.pathname !== pathname || before.filters === filters || !pathname.startsWith("/categories")) return;
    // 검색어는 글자마다 주소가 바뀐다. 멈춘 뒤의 것 하나만 남긴다.
    const timer = setTimeout(() => capture("filter.changed", {
      filter_count: new Set(new URLSearchParams(filters).keys()).size, filters: decodeURIComponent(filters).slice(0, 500),
    }), 1200);
    return () => clearTimeout(timer);
  }, [pathname, filters]);

  return null;
}
