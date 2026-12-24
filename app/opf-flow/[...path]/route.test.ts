import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

afterEach(() => vi.unstubAllGlobals());

const call = async (handler: typeof POST, path: string, init: RequestInit = {}) => {
  const sent = vi.fn<typeof fetch>(async () => new Response("ok", { headers: { "set-cookie": "x=1" } }));
  vi.stubGlobal("fetch", sent);
  const response = await handler(new Request(`https://site.test${path}`, init));
  const [url, options] = sent.mock.calls[0];
  return { url: String(url), headers: new Headers(options?.headers), response };
};

it("로그인 쿠키와 인증 머리말을 바깥에 넘기지 않는다", async () => {
  const { url, headers, response } = await call(POST, "/opf-flow/e/?ip=0", {
    method: "POST", body: "{}", headers: { cookie: "taco_access=A; taco_refresh=B", authorization: "Bearer A", "content-type": "text/plain" },
  });
  expect(url).toBe("https://us.i.posthog.com/e/?ip=0");
  expect([...headers.keys()]).toEqual(["content-type"]);
  expect(response.headers.has("set-cookie")).toBe(false);
});

it("도구 파일은 파일 주소에서 가져온다", async () => {
  expect((await call(GET, "/opf-flow/static/array.js")).url).toBe("https://us-assets.i.posthog.com/static/array.js");
});
