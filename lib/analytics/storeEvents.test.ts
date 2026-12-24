import { describe, expect, it } from "vitest";
import type { ChatConversation, ChatMessage } from "@/lib/types";
import { eventsBetween, type WatchedState } from "./storeEvents";

const base: WatchedState = { accountId: "a", savedIds: ["1"], applyPlanIds: [], compareIds: [], conversations: [], pendingChats: {} };
const names = (next: Partial<WatchedState>, previous = base) =>
  eventsBetween(previous, { ...previous, ...next }).map((one) => [one.name, one.properties]);

const ask = { id: "m1", role: "user", text: "서울 월세 지원", createdAt: "2026-12-25T00:00:00Z" } as ChatMessage;
const talk = (...messages: ChatMessage[]) =>
  [{ id: "c", title: "t", messages, updatedAt: "" }] as ChatConversation[];

describe("상태 변화에서 사용자가 한 일을 읽는다", () => {
  it("저장·계획·비교를 넣고 뺀 것을 구별한다", () => {
    expect(names({ savedIds: ["1", "2"] })).toEqual([["opportunity.saved", { opportunity_id: "2" }]]);
    expect(names({ savedIds: [] })).toEqual([["opportunity.unsaved", { opportunity_id: "1" }]]);
    expect(names({ applyPlanIds: ["3"] })).toEqual([["plan.added", { opportunity_id: "3" }]]);
    expect(names({ compareIds: ["4"] })).toEqual([["compare.added", { opportunity_id: "4", compare_count: 1 }]]);
  });

  it("서버에서 불러온 값은 사용자가 한 일이 아니다", () => {
    expect(names({ savedIds: ["7", "8"], conversations: [] })).toEqual([]);
    expect(names({ accountId: null, savedIds: [], compareIds: [] })).toEqual([]);
  });

  it("보낸 질문은 글자 수로만 적는다", () => {
    const sent = names({ conversations: talk(ask), pendingChats: { c: {} } });
    expect(sent).toEqual([["chat.sent", { turn_count: 1, input_length: 8, compare_count: 0 }]]);
    expect(JSON.stringify(sent)).not.toContain("월세");
  });

  it("답이 온 것과 실패한 것을 서버의 식별자와 함께 남긴다", () => {
    const waiting = { ...base, conversations: talk(ask), pendingChats: { c: {} } };
    const answer = { id: "m2", role: "assistant", text: "", requestId: "r-1", resultIds: ["1", "2"],
      aiResult: { status: "ok", mode: "recommend" }, createdAt: "2026-12-25T00:00:03Z" } as unknown as ChatMessage;
    expect(names({ conversations: talk(ask, answer), pendingChats: {} }, waiting)).toEqual([
      ["results.shown", { status: "ok", mode: "recommend", result_count: 2, wait_ms: 3000, trace_id: "r-1" }],
    ]);
    const controller = new AbortController(); controller.abort();
    expect(names({ conversations: talk(ask, { ...answer, error: true }), pendingChats: {} }, { ...waiting, pendingChats: { c: controller } }))
      .toEqual([["chat.cancelled", { wait_ms: 3000 }]]);
    const failed = { ...answer, error: true, errorCode: "AI_SEARCH_BUSY" } as ChatMessage;
    expect(names({ conversations: talk(ask, failed), pendingChats: {} }, waiting)).toEqual([
      ["chat.failed", { error_code: "AI_SEARCH_BUSY", wait_ms: 3000, trace_id: "r-1" }],
    ]);
  });
});
