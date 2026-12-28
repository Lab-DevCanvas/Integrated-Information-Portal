/**
 * Thin fetch client for the `crawling` backend (TACO InfoCroll) — a sibling repo that crawls
 * 공모전/정부정책/대외활동/채용 listings into MongoDB and serves them via FastAPI. No SDK is
 * published to npm yet (`crawling/sdk` is codegen-only and unbuilt), and a `file:` dependency on
 * the sibling repo wouldn't survive a Vercel deploy (only this repo gets checked out), so this
 * hand-written client talks to the REST API directly. See docs/crawling-integration.md.
 */

const DEFAULT_BASE_URL = "https://integrated-info.kro.kr";

/** The VM's external IP is ephemeral (docs/deployment-gcp.md) — override via env if it changes. */
export function getCrawlingApiBaseUrl(): string {
  return process.env.CRAWLING_API_URL?.trim() || process.env.NEXT_PUBLIC_CRAWLING_API_URL?.trim() || DEFAULT_BASE_URL;
}

function apiUrl(path: string): URL {
  return typeof window === "undefined"
    ? new URL(path, getCrawlingApiBaseUrl())
    : new URL(`/api/crawling${path}`, window.location.origin);
}

const REQUEST_TIMEOUT_MS = 8000;

export class CrawlingApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "CrawlingApiError";
    this.status = status;
  }
}

/** Mirrors `ActivityRead` in crawling/openapi.json — the unified cross-source schema. */
export interface ActivityDTO {
  main_category?: string | null;
  sub_categories?: string[];
  id: string;
  opportunity_id?: string;
  title: string | null;
  source: string;
  source_native_id: string;
  category: string;
  detail_url: string | null;
  application_url?: string | null;
  eligibility_confidence?: number | null;
  eligibility_rule?: {
    groups: { conditions: {
      field: string; operator: string; value: unknown[]; negate: boolean; evidence?: string | null;
    }[] }[];
    manual_checks?: string[];
  } | null;
  regions?: string[] | null;
  collected_content?: {
    activity_regions?: string[];
    activity_mode?: "ONLINE" | "OFFLINE" | "HYBRID" | null;
    description: string | null;
    facts: { key: string; label: string; value: string }[];
  } | null;
  summary: string | null;
  period_status: string;
  period_start: string | null;
  period_end: string | null;
  raw_period_text: string | null;
  first_collected_at: string;
  last_seen_at: string;
  also_available_on: { source: string; source_native_id: string; detail_url: string | null }[];
}

export interface ActivityListResponse {
  total: number;
  items: ActivityDTO[];
}

export interface ListActivitiesParams {
  source?: string;
  category?: string;
  mainCategory?: string;
  subCategories?: string[];
  periodStatus?: string;
  page?: number;
  pageSize?: number;
}

async function doFetch(url: string, signal?: AbortSignal): Promise<Response> {
  signal?.throwIfAborted();
  try {
    return await fetch(url, { cache: "no-store", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]) : AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (err) {
    signal?.throwIfAborted();
    throw new CrawlingApiError(`crawling API에 연결할 수 없습니다: ${(err as Error).message}`);
  }
}

export interface CategoryOption { code:string; label:string; count?:number }
export interface CategoryGroup extends CategoryOption { sub_categories:CategoryOption[] }
export async function listCategories(signal: AbortSignal):Promise<CategoryGroup[]> {
  const res=await doFetch(apiUrl("/categories").toString(),signal);
  if (!res.ok) return [];
  const { items } = await res.json() as {items: CategoryGroup[]};
  // While older rows are still unclassified, server filters would silently hide them.
  const covered = items.reduce((sum, group) => sum + (group.count ?? 0), 0);
  if (!covered) return [];
  const { total } = await listActivities({ pageSize: 1 }, signal);
  return covered === total ? items : [];
}

export async function listActivities(params: ListActivitiesParams = {}, signal?: AbortSignal): Promise<ActivityListResponse> {
  const url = apiUrl("/activities");
  if (params.source) url.searchParams.set("source", params.source);
  if (params.mainCategory) url.searchParams.set("main_category", params.mainCategory);
  for (const code of params.subCategories ?? []) url.searchParams.append("sub_categories", code);
  if (params.category) url.searchParams.set("category", params.category);
  if (params.periodStatus) url.searchParams.set("period_status", params.periodStatus);
  url.searchParams.set("page", String(params.page ?? 1));
  url.searchParams.set("page_size", String(params.pageSize ?? 20));

  const res = await doFetch(url.toString(), signal);
  if (!res.ok) {
    throw new CrawlingApiError(`crawling API가 오류를 반환했습니다 (${res.status})`, res.status);
  }
  return (await res.json()) as ActivityListResponse;
}

/** Used for server-side detail-page fallback lookups — returns null on 404 instead of throwing. */
export async function getActivityById(id: string): Promise<ActivityDTO | null> {
  const url = apiUrl(`/activities/${encodeURIComponent(id)}`);
  const res = await doFetch(url.toString());
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new CrawlingApiError(`crawling API가 오류를 반환했습니다 (${res.status})`, res.status);
  }
  return (await res.json()) as ActivityDTO;
}


export interface HomeFeed {
  latest: ActivityListResponse;
  today: ActivityListResponse;
}

export interface BrowsePage extends ActivityListResponse {
  page: number;
  page_size: number;
  categories: Record<string, string>;
}

async function readFeed<T>(url: URL, signal: AbortSignal): Promise<T> {
  const res = await doFetch(url.toString(), signal);
  if (!res.ok) throw new CrawlingApiError(`공고 조회 실패 (${res.status})`, res.status);
  return res.json();
}

export type CalendarRow = Pick<ActivityDTO, "id" | "title" | "source" | "category" | "period_status" | "period_start" | "period_end">;

export function fetchCalendar(signal: AbortSignal) {
  const url = apiUrl("/activities/calendar");
  url.searchParams.set("view", "dates");
  return readFeed<{ total: number; items: CalendarRow[] }>(url, signal);
}

export function fetchHome(signal: AbortSignal) {
  return readFeed<HomeFeed>(apiUrl("/activities/home"), signal);
}

export function browseCards(params: {
  page: number;
  main?: string;
  subs?: string[];
  includeExpired?: boolean;
  todayOnly?: boolean;
  keyword?: string;
}, signal: AbortSignal) {
  const url = apiUrl("/activities/browse");
  url.searchParams.set("page", String(params.page));
  url.searchParams.set("page_size", "20");
  if (params.main) url.searchParams.set("main_category", params.main);
  for (const sub of params.subs ?? []) url.searchParams.append("sub_categories", sub);
  if (params.includeExpired) url.searchParams.set("include_expired", "true");
  if (params.keyword?.trim()) url.searchParams.set("keyword", params.keyword.trim());
  if (params.todayOnly) url.searchParams.set("today_only", "true");
  return readFeed<BrowsePage>(url, signal);
}
