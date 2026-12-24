import { expect, it } from "vitest";
import { visitorHeaders } from "./forward";

it("방문자를 잇는 머리말만 넘기고 쿠키나 인증은 넘기지 않는다", () => {
  const request = new Request("https://x.example", { headers: {
    "X-POSTHOG-DISTINCT-ID": "d", "X-POSTHOG-SESSION-ID": "s", "User-Agent": "Mozilla/5.0",
    Authorization: "Bearer secret", "X-Other": "1",
  } });
  expect(visitorHeaders(request)).toEqual({
    "x-posthog-distinct-id": "d", "x-posthog-session-id": "s", "user-agent": "Mozilla/5.0",
  });
  expect(visitorHeaders(new Request("https://x.example"))).toEqual({});
});

it("머리말이 없는 첫 요청은 도구가 남긴 쿠키에서 방문자를 읽는다", () => {
  const cookie = (value: string) => new Request("https://x.example", { headers: { cookie: `taco_access=A; ph_phc_x_posthog=${value}` } });
  expect(visitorHeaders(cookie(encodeURIComponent('{"distinct_id":"d-1"}')))).toEqual({ "x-posthog-distinct-id": "d-1" });
  expect(visitorHeaders(cookie("broken"))).toEqual({});
  expect(visitorHeaders(cookie(encodeURIComponent('{"distinct_id":"a\\r\\nb"}')))).toEqual({});
});
