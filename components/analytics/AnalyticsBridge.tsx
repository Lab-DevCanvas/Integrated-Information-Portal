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

/** 사용자가 고른 필터만. 쪽 번호와 비어 있거나 기본인 값은 필터가 아니다. */
function chosen(query: string): Record<string, string> {
  const found: Record<string, string> = {};
  // 여러 개를 고른 필터는 같은 이름이 되풀이된다.
  for (const [name, value] of [...new URLSearchParams(query)].sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y)))
    if (name !== "page" && value && value !== "all") found[name] = found[name] ? `${found[name]},${value}` : value;
  return found;
}

/** 분류·지역·마감·검색어 필터는 모두 주소에 있다. 주소가 바뀐 것을 필터를 바꾼 것으로 적는다. */
function FilterEvents() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const last = useRef({ pathname, filters: chosen(query) });
  const typing = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);

  useEffect(() => {
    const flush = () => { if (typing.current) { clearTimeout(typing.current.timer); typing.current.send(); } };
    const before = last.current;
    const filters = chosen(query);
    last.current = { pathname, filters };
    // 검색어를 적고 바로 결과를 누르면 기다리던 것을 지금 보낸다.
    if (before.pathname !== pathname) return flush();
    const changed = [...new Set([...Object.keys(before.filters), ...Object.keys(filters)])]
      .filter((name) => before.filters[name] !== filters[name]);
    if (!changed.length || !pathname.startsWith("/categories")) return;
    const send = () => {
      typing.current = null;
      capture("filter.changed", { filter_count: Object.keys(filters).length,
        filters: Object.entries(filters).map(([name, value]) => `${name}=${value}`).join("&").slice(0, 500) });
    };
    // 검색어는 글자마다 주소가 바뀐다. 멈춘 뒤의 것 하나만 남긴다.
    if (changed.every((name) => name === "q")) {
      if (typing.current) clearTimeout(typing.current.timer);
      typing.current = { send, timer: setTimeout(send, 1200) };
    } else {
      flush();
      send();
    }
  }, [pathname, query]);

  return null;
}
