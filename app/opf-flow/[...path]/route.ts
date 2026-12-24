/**
 * 제품 분석(PostHog)을 우리 주소로 받아 넘긴다. 경로는 lib/analytics/client.ts의 ANALYTICS_PATH와 같다.
 *
 * next.config.ts의 rewrites를 쓰지 않는다. 같은 주소라 브라우저가 **로그인 쿠키를 함께 싣고**, rewrites는
 * 받은 머리말을 그대로 바깥에 넘긴다. 여기서는 아래에 적은 머리말만 옮긴다.
 */
const INGEST = "https://us.i.posthog.com";
const ASSETS = "https://us-assets.i.posthog.com";
const SENT = ["content-type", "content-encoding", "user-agent", "accept", "accept-language", "x-forwarded-for"];
const RETURNED = ["content-type", "cache-control", "etag", "last-modified"];

async function forward(request: Request) {
  const { pathname, search } = new URL(request.url);
  const path = pathname.replace(/^\/opf-flow/, "");
  const target = new URL(path + search, /^\/(static|array)\//.test(path) ? ASSETS : INGEST);
  const headers = new Headers();
  for (const name of SENT) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const upstream = await fetch(target, { method: request.method, headers, redirect: "manual", cache: "no-store",
      body: request.method === "GET" ? undefined : await request.arrayBuffer(), signal: AbortSignal.timeout(15000) });
    const out = new Headers();
    for (const name of RETURNED) {
      const value = upstream.headers.get(name);
      if (value) out.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch {
    // 분석이 멈춘 것은 화면의 일이 아니다. 브라우저 도구가 나중에 다시 보낸다.
    return new Response(null, { status: 502 });
  }
}

export { forward as GET, forward as POST };
