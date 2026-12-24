import type { ChatConversation } from "@/lib/types";
import type { AnalyticsEventName, AnalyticsEvents } from "./events";

/** 저장소에서 보는 칸만. 화면 코드가 이벤트를 부르지 않아도 되도록 **상태의 변화**에서 사건을 읽는다. */
export interface WatchedState {
  accountId: string | null;
  savedIds: string[];
  applyPlanIds: string[];
  compareIds: string[];
  conversations: ChatConversation[];
  pendingChats: Record<string, unknown>;
}

export type AnalyticsEvent = { [Name in AnalyticsEventName]: { name: Name; properties: AnalyticsEvents[Name] } }[AnalyticsEventName];

const without = (from: string[], other: string[]) => from.filter((id) => !other.includes(id));

/** 앞뒤 상태를 견줘 사용자가 한 일을 돌려준다. 서버에서 불러온 값으로 바뀐 것은 사용자의 일이 아니다. */
export function eventsBetween(previous: WatchedState, next: WatchedState): AnalyticsEvent[] {
  if (previous.accountId !== next.accountId) return [];
  const events: AnalyticsEvent[] = [];

  // 서버에서 불러올 때는 대화 목록도 새것으로 함께 바뀐다. 사용자가 누를 때는 그 목록 하나만 바뀐다.
  if (previous.conversations === next.conversations) {
    for (const [key, added, removed] of [
      ["savedIds", "opportunity.saved", "opportunity.unsaved"],
      ["applyPlanIds", "plan.added", "plan.removed"],
    ] as const) {
      if (previous[key] === next[key]) continue;
      for (const id of without(next[key], previous[key])) events.push({ name: added, properties: { opportunity_id: id } });
      for (const id of without(previous[key], next[key])) events.push({ name: removed, properties: { opportunity_id: id } });
    }
    if (previous.compareIds !== next.compareIds) {
      const compare_count = next.compareIds.length;
      for (const id of without(next.compareIds, previous.compareIds))
        events.push({ name: "compare.added", properties: { opportunity_id: id, compare_count } });
      for (const id of without(previous.compareIds, next.compareIds))
        events.push({ name: "compare.removed", properties: { opportunity_id: id, compare_count } });
    }
  }

  if (previous.pendingChats !== next.pendingChats) {
    const messagesOf = (id: string) => next.conversations.find((one) => one.id === id)?.messages ?? [];
    for (const id of without(Object.keys(next.pendingChats), Object.keys(previous.pendingChats))) {
      const messages = messagesOf(id);
      const asked = messages.at(-1);
      if (asked?.role !== "user") continue;
      events.push({ name: "chat.sent", properties: {
        turn_count: messages.filter((one) => one.role === "user").length,
        // 질문의 글은 보내지 않는다. 가린 글이 서버의 검색 이벤트에 있고, 같은 방문으로 이어진다.
        input_length: asked.text.length,
        compare_count: asked.comparisonTargetIds?.length ?? 0,
      } });
    }
    for (const id of without(Object.keys(previous.pendingChats), Object.keys(next.pendingChats))) {
      const messages = messagesOf(id);
      const answer = messages.at(-1);
      if (answer?.role !== "assistant") continue;
      const asked = messages.at(-2);
      const wait_ms = asked ? Math.max(0, Date.parse(answer.createdAt) - Date.parse(asked.createdAt)) : 0;
      const trace_id = answer.requestId ?? "";
      if ((previous.pendingChats[id] as Partial<AbortController> | undefined)?.signal?.aborted)
        events.push({ name: "chat.cancelled", properties: { wait_ms } });
      else if (answer.error)
        events.push({ name: "chat.failed", properties: { error_code: answer.errorCode || "UNKNOWN", wait_ms, trace_id } });
      else
        events.push({ name: "results.shown", properties: {
          status: answer.aiResult?.status ?? "ok", mode: answer.aiResult?.mode ?? "recommend",
          result_count: answer.resultIds?.length ?? 0, wait_ms, trace_id,
        } });
    }
  }
  return events;
}
