import { afterEach, expect, it, vi } from "vitest";
import { browseCards, fetchCalendar, fetchHome } from "./crawlingClient";

afterEach(() => vi.unstubAllGlobals());

function mockFeed(body: unknown) {
  vi.stubGlobal("window", { location: { origin: "https://portal.test" } });
  const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
  vi.stubGlobal("fetch", request);
  return request;
}

it("loads today's and latest cards in one request", async () => {
  const feed = { today: { items: [], total: 0 }, latest: { items: [], total: 0 } };
  const request = mockFeed(feed);
  expect(await fetchHome(new AbortController().signal)).toEqual(feed);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toBe("https://portal.test/api/crawling/activities/home");
});

it("requests only the chosen page and preserves repeated filters", async () => {
  const request = mockFeed({});
  const subs = ["CONTEST_IDEA", "CONTEST_DESIGN"];
  await browseCards({ page: 2, main: "CONTEST", subs, includeExpired: true, todayOnly: true }, new AbortController().signal);
  expect(request).toHaveBeenCalledTimes(1);
  const url = new URL(String(request.mock.calls[0][0]));
  expect(url.pathname).toBe("/api/crawling/activities/browse");
  expect(url.searchParams.getAll("sub_categories")).toEqual(subs);
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    main_category: "CONTEST", page: "2", page_size: "20", include_expired: "true", today_only: "true",
  });
});

it("does not start a request after navigation cancels it", async () => {
  const request = mockFeed({});
  await expect(browseCards({ page: 1 }, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
  expect(request).not.toHaveBeenCalled();
});

it("requests the full calendar sample once", async () => {
  const request = mockFeed({ total: 0, items: [] });
  await fetchCalendar(new AbortController().signal);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0]).toBe("https://portal.test/api/crawling/activities/calendar?view=dates");
});

it("passes the keyword with the selected category and page", async () => {
  const request = mockFeed({});
  await browseCards({ page: 2, main: "CONTEST", keyword: " 개발 & AI " }, new AbortController().signal);
  const url = new URL(String(request.mock.calls[0][0]));
  expect(url.searchParams.get("keyword")).toBe("개발 & AI");
  expect(url.searchParams.get("page")).toBe("2");
  expect(url.searchParams.get("main_category")).toBe("CONTEST");
});
