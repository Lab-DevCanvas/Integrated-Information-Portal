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
  return headers;
}
