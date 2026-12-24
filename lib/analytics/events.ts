/**
 * 화면이 보내는 제품 이벤트의 이름과 속성.
 *
 * 화면 이동·클릭·머문 시간·오류는 PostHog가 스스로 모은다. 여기에는 **뜻을 아는 사건**만 적는다.
 * 같은 선언이 백엔드 저장소의 `pipelines/product_events.toml`에도 있다(owner = "frontend").
 * 이름이나 속성을 바꾸면 두 곳을 함께 고친다 — 어긋나면 대시보드가 오류 없이 빈다.
 */
export interface AnalyticsEvents {
  "opportunity.viewed": { opportunity_id: string; category: string; deadline_days: number | null };
  "apply.clicked": { opportunity_id: string; category: string; deadline_days: number | null };
  "opportunity.saved": { opportunity_id: string };
  "opportunity.unsaved": { opportunity_id: string };
  "plan.added": { opportunity_id: string };
  "plan.removed": { opportunity_id: string };
  "compare.added": { opportunity_id: string; compare_count: number };
  "compare.removed": { opportunity_id: string; compare_count: number };
  "filter.changed": { filter_count: number; filters: string };
  "chat.sent": { turn_count: number; input_length: number; compare_count: number };
  "results.shown": { status: string; mode: string; result_count: number; wait_ms: number; trace_id: string };
  "chat.failed": { error_code: string; wait_ms: number; trace_id: string };
  "chat.cancelled": { wait_ms: number };
  "login.completed": Record<string, never>;
  "logout.completed": Record<string, never>;
}

export type AnalyticsEventName = keyof AnalyticsEvents;
