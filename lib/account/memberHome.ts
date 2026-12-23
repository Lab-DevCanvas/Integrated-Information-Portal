import { getAccount, restoreSession, type Account, type Profile } from "@/lib/auth/client";
import type { ActivityDTO } from "@/lib/api/crawlingClient";
import { mapActivityToOpportunity } from "@/lib/api/mapActivityToOpportunity";

export interface MemberHome {
  account: Account;
  profile: Profile;
  items: ActivityDTO[];
  similarities: Record<string, Record<string, number>>;
  prepared: string[];
}

export interface HomeScores {
  owner: string;
  revision: string;
  covered: Set<string>;
  interests: Set<string>;
  values: MemberHome["similarities"];
}

declare global {
  interface Window {
    memberHomeRequest?: Promise<Response | null>;
  }
}

export function homeState(home: MemberHome) {
  if (home.account.account_id !== home.profile.account_id) throw new Error("회원 정보 불일치");
  return {
    crawledOpportunities: home.items.map(mapActivityToOpportunity),
    crawledStatus: "ready" as const,
    crawledFailures: [],
    homeScores: {
      owner: home.account.account_id, revision: home.profile.updated_at,
      covered: new Set(home.items.map(item => item.id)), interests: new Set(home.prepared),
      values: home.similarities,
    },
  };
}

export async function readMemberHome(response: Response): Promise<MemberHome> {
  if (!response.ok) throw new Error("회원 홈 응답 오류");
  const home = await response.json() as MemberHome;
  if (!home.account?.account_id || home.account.account_id !== home.profile?.account_id ||
    !Array.isArray(home.items) || !Array.isArray(home.prepared) || !home.similarities)
    throw new Error("회원 홈 데이터 오류");
  return home;
}

// Consume the private request only once. Never persist the session or profile to browser storage.
let pending: Promise<{ account: Account | null; home?: MemberHome }> | undefined;
export function initialSession() {
  if (!pending) pending = openSession().finally(() => { pending = undefined; });
  return pending;
}

async function openSession(): Promise<{ account: Account | null; home?: MemberHome }> {
  const early = window.memberHomeRequest;
  delete window.memberHomeRequest;
  const response = await early?.catch(() => null);
  if (response?.status === 204) return { account: null };
  if (response?.ok) {
    const home = await readMemberHome(response).catch(() => undefined);
    if (home) return { account: home.account, home };
  }
  if (!await restoreSession()) return { account: null };
  if (early) {
    const home = await fetch("/api/session/accounts/me/home", {
      cache: "no-store", signal: AbortSignal.timeout(6000),
    }).then(readMemberHome).catch(() => undefined);
    if (home) return { account: home.account, home };
  }
  return { account: await getAccount() };
}
