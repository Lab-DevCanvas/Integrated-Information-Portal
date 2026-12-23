import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ request: vi.fn(), profile: vi.fn(), state: {} as Record<string, unknown>, listener: null as null | ((s: Record<string, unknown>, p: Record<string, unknown>) => void) }));
vi.mock("@/lib/auth/client", () => ({ accountRequest: mocks.request, getProfile: mocks.profile }));
vi.mock("@/lib/store/useAppStore", () => ({ useAppStore: { getState: () => mocks.state, setState: (patch: Record<string, unknown>) => { const previous = mocks.state; mocks.state = { ...previous, ...patch }; mocks.listener?.(mocks.state, previous); }, subscribe: (fn: typeof mocks.listener) => { mocks.listener = fn; return () => { mocks.listener = null; }; } } }));
import { connectWorkspace, disconnectWorkspace, retryWorkspaceSave } from "./workspace";
import type { Account } from "@/lib/auth/client";
const account = { account_id: "a", email: null } as Account;
const data = { savedIds: [], applyPlanIds: [], conversations: [] };
function response(revision: number, value: { savedIds: string[]; applyPlanIds: string[]; conversations: never[] } = data) { return { json: async () => ({ revision, data: value }) }; }
function change(savedIds: string[]) { const previous = mocks.state; mocks.state = { ...previous, savedIds }; mocks.listener?.(mocks.state, previous); }
beforeEach(() => { vi.useFakeTimers(); mocks.request.mockReset(); mocks.profile.mockReset(); mocks.state = { pendingChats: {}, loadCrawledOpportunities: vi.fn() }; mocks.profile.mockResolvedValue({ eligibility_facts: {}, preferences: {}, updated_at: "now" }); mocks.request.mockResolvedValue(response(0)); });
afterEach(() => { disconnectWorkspace(); vi.unstubAllGlobals(); vi.useRealTimers(); });
class TestChannel {
  static latest: TestChannel;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  postMessage = vi.fn();
  close = vi.fn();
  constructor() { TestChannel.latest = this; }
  notify(accountId = "a") { this.onmessage?.({ data: { type: "workspace-updated", accountId } }); }
}
function enableSync() {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("BroadcastChannel", TestChannel);
}
describe("account workspace", () => {
  it("does not save merely because the workspace is opened", async () => {
    await connectWorkspace(account);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.state.workspaceStatus).toBe("ready");
  });
  it("keeps a stale revision after another client saves, including on retry", async () => {
    let serverRevision = 3;
    mocks.request.mockImplementation(async (_path, init) => {
      if (init.method !== "PUT") return response(serverRevision);
      const body = JSON.parse(init.body);
      if (body.revision !== serverRevision) throw Object.assign(new Error("conflict"), { status: 409 });
      return response(++serverRevision, body.data);
    });
    await connectWorkspace(account);
    serverRevision++; // Simulate a successful write from another tab/device.
    change(["one"]);
    await vi.advanceTimersByTimeAsync(300);
    expect(mocks.state.workspaceError).toBe("다른 화면에서 변경되었습니다. 다시 불러온 뒤 수정해주세요.");
    expect(mocks.state.savedIds).toEqual(["one"]);
    await retryWorkspaceSave();
    expect(mocks.state.workspaceStatus).toBe("error");
    expect(mocks.request).toHaveBeenCalledTimes(3);
    expect(JSON.parse(mocks.request.mock.calls[2][1].body).revision).toBe(3);
  });
  it("loads only the current account data and clears private data on disconnect", async () => {
    await connectWorkspace(account); change(["one"]); disconnectWorkspace();
    expect(mocks.state.savedIds).toEqual([]); expect(mocks.state.accountId).toBeNull();
  });
  it("marks edits dirty immediately and saves with the loaded revision", async () => {
    mocks.request.mockResolvedValueOnce(response(3)).mockResolvedValue(response(4)); await connectWorkspace(account);
    change(["one"]); expect(mocks.state.workspaceStatus).toBe("saving"); await vi.advanceTimersByTimeAsync(300);
    expect(JSON.parse(mocks.request.mock.calls[1][1].body)).toMatchObject({ revision: 3, data: { savedIds: ["one"] } });
    expect(mocks.state.workspaceStatus).toBe("ready");
  });
  it("aborts requests when an account is disconnected", async () => {
    await connectWorkspace(account); const signal = mocks.request.mock.calls[0][1].signal;
    disconnectWorkspace(); expect(signal.aborted).toBe(true);
  });
  it("preserves edits on failure and can retry them", async () => {
    await connectWorkspace(account); mocks.request.mockRejectedValueOnce(new Error("offline")); change(["one"]);
    await vi.advanceTimersByTimeAsync(300); expect(mocks.state.workspaceStatus).toBe("error"); expect(mocks.state.savedIds).toEqual(["one"]);
    mocks.request.mockResolvedValue(response(1)); await retryWorkspaceSave(); expect(mocks.state.workspaceStatus).toBe("ready");
  });
});

describe("workspace tab synchronization", () => {
  beforeEach(enableSync);
  it("refreshes remote data without writing it back and uses its revision for the next edit", async () => {
    await connectWorkspace(account);
    mocks.request.mockResolvedValue(response(4, { ...data, savedIds: ["remote"] }));
    TestChannel.latest.notify();
    await vi.advanceTimersByTimeAsync(300);
    expect(mocks.state.savedIds).toEqual(["remote"]);
    expect(mocks.state.workspaceStatus).toBe("ready");
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(TestChannel.latest.postMessage).not.toHaveBeenCalled();
    change(["remote", "local"]);
    await vi.advanceTimersByTimeAsync(300);
    expect(JSON.parse(mocks.request.mock.calls[2][1].body).revision).toBe(4);
    expect(TestChannel.latest.postMessage).toHaveBeenCalledWith({ type: "workspace-updated", accountId: "a" });
  });
  it("ignores other accounts and defers notifications while edits are unsaved", async () => {
    await connectWorkspace(account);
    TestChannel.latest.notify("other");
    expect(mocks.request).toHaveBeenCalledTimes(1);
    change(["local"]);
    TestChannel.latest.notify();
    expect(mocks.request).toHaveBeenCalledTimes(1);
    mocks.request.mockImplementation(async (_path, init) => response(1, init.method === "PUT" ? JSON.parse(init.body).data : { ...data, savedIds: ["local"] }));
    await vi.advanceTimersByTimeAsync(300);
    expect(mocks.request).toHaveBeenCalledTimes(3);
    expect(mocks.state.savedIds).toEqual(["local"]);
  });
  it("does not overwrite edits made during a refresh or issue overlapping refreshes", async () => {
    await connectWorkspace(account);
    let resolve!: (value: ReturnType<typeof response>) => void;
    mocks.request.mockReturnValueOnce(new Promise(r => { resolve = r; }));
    TestChannel.latest.notify();
    TestChannel.latest.notify();
    expect(mocks.request).toHaveBeenCalledTimes(2);
    change(["local"]);
    resolve(response(4, { ...data, savedIds: ["remote"] }));
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.state.savedIds).toEqual(["local"]);
    expect(mocks.state.workspaceStatus).toBe("saving");
  });
  it("preserves failed edits and sends no success notification", async () => {
    await connectWorkspace(account);
    mocks.request.mockRejectedValue(new Error("offline"));
    change(["local"]);
    await vi.advanceTimersByTimeAsync(300);
    TestChannel.latest.notify();
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.state.savedIds).toEqual(["local"]);
    expect(TestChannel.latest.postMessage).not.toHaveBeenCalled();
  });
  it("retries a failed refresh on focus and cleans up on disconnect", async () => {
    await connectWorkspace(account);
    mocks.request.mockRejectedValueOnce(new Error("offline"));
    TestChannel.latest.notify();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.state.workspaceStatus).toBe("ready");
    mocks.request.mockResolvedValue(response(2));
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.request).toHaveBeenCalledTimes(3);
    disconnectWorkspace();
    expect(TestChannel.latest.close).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event("focus"));
    expect(mocks.request).toHaveBeenCalledTimes(3);
  });
  it("discards refresh results after disconnect", async () => {
    await connectWorkspace(account);
    let resolve!: (value: ReturnType<typeof response>) => void;
    mocks.request.mockReturnValueOnce(new Promise(r => { resolve = r; }));
    TestChannel.latest.notify();
    disconnectWorkspace();
    resolve(response(4, { ...data, savedIds: ["remote"] }));
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.state.savedIds).toEqual([]);
    expect(mocks.state.accountId).toBeNull();
  });
});

it("renders the authenticated profile and matrix before the workspace, and clears them on disconnect", async () => {
  const home = {
    account, profile: {account_id:"a", eligibility_facts:{}, preferences:{interest_categories:["개발"]}, updated_at:"v1"},
    items: [], prepared:["개발"], similarities:{},
  } as unknown as import("./memberHome").MemberHome;
  const loading = connectWorkspace(account, home);
  expect(mocks.state.profile).toMatchObject({ interests: ["개발"] });
  expect(mocks.state.homeScores).toMatchObject({ owner:"a", revision:"v1" });
  await loading;
  expect(mocks.profile).not.toHaveBeenCalled();
  expect(mocks.state.loadCrawledOpportunities).not.toHaveBeenCalled();
  disconnectWorkspace();
  expect(mocks.state.homeScores).toBeNull();
  expect(mocks.state.profile).toBeNull();
});

it("does not apply a previous account's home after an account switch", async () => {
  const seed = {account:{account_id:"other"},profile:{account_id:"other"}} as unknown as import("./memberHome").MemberHome;
  await connectWorkspace(account, seed);
  expect(mocks.profile).toHaveBeenCalledOnce();
  expect(mocks.state.homeScores).toBeNull();
});

it("ignores a previous profile revision arriving late", async () => {
  const { refreshRecommendations } = await import("./workspace");
  mocks.state.accountId = "a";
  mocks.state.profile = {accountProfile:{updated_at:"v2"}};
  mocks.request.mockResolvedValue(Response.json({account,profile:{account_id:"a",updated_at:"v1"},items:[],prepared:[],similarities:{}}));
  await refreshRecommendations(account, "v1");
  expect(mocks.state.loadCrawledOpportunities).not.toHaveBeenCalled();
});
