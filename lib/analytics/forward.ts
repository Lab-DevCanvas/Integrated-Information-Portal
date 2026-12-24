/**
 * 브라우저의 요청을 백엔드에 넘길 때 함께 넘기는 머리말.
 *
 * 화면 서버가 대신 부르면 백엔드에는 모든 요청이 같은 프로그램에서 온 것처럼 보인다. 방문자·방문
 * 식별자와 브라우저 이름을 넘겨야 서버의 기록이 화면의 행동과 한 사람으로 이어진다.
 */
const FORWARDED = ["x-posthog-distinct-id", "x-posthog-session-id", "user-agent"];

export function visitorHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of FORWARDED) {
    const value = request.headers.get(name);
    if (value && value.length <= 512) headers[name] = value;
  }
  // 화면이 켜지기 전에 나가는 첫 요청에는 머리말이 없다. 도구가 남긴 쿠키에서 같은 값을 읽는다.
  if (!headers["x-posthog-distinct-id"]) Object.assign(headers, visitorCookie(request.headers.get("cookie") ?? ""));
  return headers;
}

function visitorCookie(cookies: string): Record<string, string> {
  const raw = cookies.match(/(?:^|;\s*)ph_\w+_posthog=([^;]{1,4096})/)?.[1];
  if (!raw) return {};
  try {
    const found = JSON.parse(decodeURIComponent(raw)) as { distinct_id?: unknown };
    // 방문은 넘기지 않는다. 쿠키의 방문은 이미 끝난 것일 수 있다.
    return typeof found.distinct_id === "string" && /^[\w-]{1,64}$/.test(found.distinct_id)
      ? { "x-posthog-distinct-id": found.distinct_id } : {};
  } catch {
    return {};
  }
}
