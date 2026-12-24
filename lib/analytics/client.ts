import posthog from "posthog-js";
// 식별자를 붙이는 도구를 묶음에 함께 넣는다. 기본은 나중에 내려받아 첫 화면의 요청에 식별자가 빠진다.
import "posthog-js/dist/tracing-headers";
import type { AnalyticsEventName, AnalyticsEvents } from "./events";
import { maskText, maskValues } from "./mask";

/** 브라우저가 부르는 우리 쪽 경로. app/opf-flow의 경로가 PostHog로 넘긴다 — 광고 차단기가 막지 않게 한다. */
export const ANALYTICS_PATH = "/opf-flow";

const PRODUCTION_HOST = "integrated-information-portal.vercel.app";

/** 프로젝트 키는 이벤트를 **넣기만** 할 수 있는 공개 값이라 브라우저 묶음에 들어가도 된다. */
const DEFAULT_KEY = "phc_khWDbr98zFuRKxnnKLUgtnBWvrtYtYS3yigTbjuWHs2E";

let started = false;

/** 앱이 그려지기 전에 한 번 부른다. 실패해도 화면은 그대로 뜬다. */
export function startAnalytics(): void {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? DEFAULT_KEY;
  const { hostname } = window.location;
  // 개발 중의 클릭이 사용자의 행동에 섞이지 않게 한다. 보려면 키를 직접 넣는다.
  if (!key || (!process.env.NEXT_PUBLIC_POSTHOG_KEY && ["localhost", "127.0.0.1"].includes(hostname))) return;
  try {
    posthog.init(key, {
      api_host: ANALYTICS_PATH,
      ui_host: "https://us.posthog.com",
      defaults: "2026-08-30",
      // 로그인하지 않은 방문자도 한 사람으로 이어 본다. 로그인하면 그 계정에 합쳐진다.
      person_profiles: "always",
      capture_exceptions: true,
      capture_dead_clicks: true,
      capture_heatmaps: true,
      // 우리 API 요청에 방문자·방문 식별자를 붙인다. 서버의 기록이 같은 사람으로 이어진다.
      tracing_headers: [hostname],
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: "*",
        maskTextFn: maskText,
        // 녹화에 적히는 화면 주소와 요청 주소. 검색어가 주소에 들어 있다.
        maskCapturedNetworkRequestFn: (request) => ({ ...request, name: request.name && maskText(request.name) }),
      },
      // 기능 전환(flag)을 쓰지 않는다. 그 요청은 가리는 길을 지나지 않고 첫 화면 주소를 싣는다.
      advanced_disable_flags: true,
      before_send: (event) => {
        // 녹화 조각은 위에서 이미 가렸고, 압축된 글이라 손대면 재생이 깨진다.
        if (!event || event.event === "$snapshot") return event;
        return { ...event, properties: maskValues(event.properties),
          ...(event.$set && { $set: maskValues(event.$set) }),
          ...(event.$set_once && { $set_once: maskValues(event.$set_once) }) };
      },
    });
    posthog.register({ app_environment: hostname === PRODUCTION_HOST ? "production" : "preview" });
    started = true;
  } catch (error) {
    console.error("[analytics] PostHog를 켜지 못했다", error);
  }
}

export function capture<Name extends AnalyticsEventName>(name: Name, properties: AnalyticsEvents[Name]): void {
  if (started) posthog.capture(name, properties);
}

/** 이 브라우저의 행동을 계정에 묶는다. 계정 식별자는 무작위 값이고 이름·메일은 보내지 않는다. */
export function identifyAccount(accountId: string): void {
  if (!started || posthog.get_distinct_id() === accountId) return;
  posthog.identify(accountId);
  capture("login.completed", {});
}

let leaving = false;

/** 이 탭에서 로그아웃을 눌렀다. 세션이 저절로 끝난 것과 다른 탭의 로그아웃은 사용자가 여기서 한 일이 아니다. */
export function noteLogout(started = true): void {
  leaving = started;
}

/** 계정이 사라졌다. 다음 사람의 행동이 앞 사람에게 붙지 않게 새 방문자로 시작한다. */
export function forgetAccount(): void {
  if (!started || posthog.get_property("$user_state") !== "identified") return;
  if (leaving) capture("logout.completed", {});
  leaving = false;
  posthog.reset();
}
