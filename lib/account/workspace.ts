import {connectMetrics,confirmedSaves} from "./recommendationMetrics";
import {connectFit, refreshFit} from "../hooks/useFitHistory";
import { accountRequest, getProfile, type Account } from "@/lib/auth/client";
import { useAppStore } from "@/lib/store/useAppStore";
import { homeState, readMemberHome, type MemberHome } from "./memberHome";
import { projectProfile } from "./profile";
import type { ChatConversation } from "@/lib/types";
interface WorkspaceData { savedIds: string[]; applyPlanIds: string[]; conversations: ChatConversation[] }
interface Workspace { revision: number; data: WorkspaceData }
let retry: (() => Promise<void>) | null = null;
export async function retryWorkspaceSave() { await retry?.(); }
let operations = new AbortController();
let epoch = 0;
let unsubscribe: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let stopSync: (() => void) | null = null;
function clear() {
  epoch++; stopSync?.(); stopSync = null; operations.abort(); operations = new AbortController(); retry = null; unsubscribe?.(); unsubscribe = null; clearTimeout(timer);
  for (const controller of Object.values(useAppStore.getState().pendingChats)) controller.abort();
  useAppStore.setState({ homeScores: null, profile: null, savedIds: [], applyPlanIds: [], compareIds: [], conversations: [], activeConversationId: null, pendingChats: {}, pendingProgress: {}, accountId: null, workspaceStatus: "idle", workspaceError: null });
}
export function disconnectWorkspace() { clear(); }
function snapshot(): WorkspaceData {
  const state = useAppStore.getState();
  return { savedIds: state.savedIds, applyPlanIds: state.applyPlanIds, conversations: state.conversations };
}
export async function refreshRecommendations(account: Account, revision: string) {
  const current = epoch;
  try {
    const home = await readMemberHome(await accountRequest("/accounts/me/home", { signal: operations.signal }));
    const state = useAppStore.getState();
    if (epoch !== current || home.account.account_id !== account.account_id || state.accountId !== account.account_id ||
      home.profile.updated_at !== revision || state.profile?.accountProfile?.updated_at !== revision) return;
    const next = homeState(home);
    useAppStore.setState({ homeScores: next.homeScores });
    await state.loadCrawledOpportunities(true, next.crawledOpportunities);
  } catch { /* Live scoring remains available if the warm-up failed. */ }
}

export async function connectWorkspace(account: Account, home?: MemberHome) {
  clear(); const current = epoch; const signal = operations.signal;
  const seed = home && home.account.account_id === account.account_id ? home : undefined;
  const initial = seed ? homeState(seed) : undefined;
  useAppStore.setState({ accountId: account.account_id, workspaceStatus: "loading",
    ...(seed ? { ...initial, profile: projectProfile(seed.profile, account) } : {}) });
  let channel: BroadcastChannel | null = null;
  let refresh: (() => Promise<void>) | null = null;
  let refreshPending = false;
  const requestRefresh = () => { refreshPending = true; void refresh?.(); };
  if (typeof window !== "undefined") {
    connectMetrics(async data => {
      await accountRequest("/accounts/me/fit-counts", {method:"POST",body:JSON.stringify(data),signal,keepalive:true});
    },signal);
    if (typeof document !== "undefined") connectFit(account.account_id, async change => {
      const init = change ? {method:"POST",body:JSON.stringify({id:change.id,action:change.action})} : {};
      const result = await accountRequest("/accounts/me/fit-history", {...init,signal});
      return result.json();
    },signal);
    try {
      channel = new BroadcastChannel("opfinde-workspace-sync");
      channel.onmessage = ({ data }) => {
        if (data?.type === "workspace-updated" && data.accountId === account.account_id) requestRefresh();
      };
    } catch { /* Focus refresh also works when BroadcastChannel is unavailable. */ }
    window.addEventListener("focus", requestRefresh);
    stopSync = () => { channel?.close(); window.removeEventListener("focus", requestRefresh); };
  }
  try {
    const [profile, response] = await Promise.all([seed?.profile ?? getProfile(), accountRequest("/accounts/me/workspace", { signal })]);
    const workspace: Workspace = await response.json();
    if (current !== epoch) return;
    let revision = workspace.revision;
    let acknowledged = JSON.stringify(workspace.data);
    let writing = false;
    let failed = false;
    let refreshing = false;
    let applyingRemote = false;
    let editVersion = 0;
    const canRefresh = () => current === epoch && !writing && !failed
      && Object.keys(useAppStore.getState().pendingChats).length === 0
      && JSON.stringify(snapshot()) === acknowledged;
    refresh = async () => {
      if (!refreshPending || refreshing || !canRefresh()) return;
      refreshing = true;
      refreshPending = false;
      const startedAt = editVersion;
      const startedRevision = revision;
      let succeeded = false;
      try {
        const response = await accountRequest("/accounts/me/workspace", { signal });
        const latest: Workspace = await response.json();
        if (!canRefresh() || startedAt !== editVersion || startedRevision !== revision) {
          refreshPending = true;
          return;
        }
        if (latest.revision < revision) return;
        revision = latest.revision;
        refreshFit(account.account_id);
        acknowledged = JSON.stringify(latest.data);
        applyingRemote = true;
        try {
          const activeId = useAppStore.getState().activeConversationId;
          useAppStore.setState({ ...latest.data,
            activeConversationId: latest.data.conversations.some(c => c.id === activeId) ? activeId : null,
            workspaceStatus: "ready", workspaceError: null });
        } finally { applyingRemote = false; }
        void useAppStore.getState().loadCrawledOpportunities(true);
        succeeded = true;
      } catch {
        // Keep the visible data; retry on the next notification/focus or successful save.
        refreshPending = true;
      } finally {
        refreshing = false;
        if (succeeded && refreshPending) void refresh?.();
      }
    };
    useAppStore.setState({ ...workspace.data, profile: projectProfile(profile, account), workspaceStatus: "ready" });
    if (!initial || workspace.data.savedIds.length || workspace.data.applyPlanIds.length)
      void useAppStore.getState().loadCrawledOpportunities(true, initial?.crawledOpportunities);
    async function flush() {
      if (writing || failed || current !== epoch) return;
      const data = snapshot(); const encoded = JSON.stringify(data);
      if (encoded === acknowledged) return;
      writing = true; useAppStore.setState({ workspaceStatus: "saving" });
      try {
        const response = await accountRequest("/accounts/me/workspace", { method: "PUT", signal, body: JSON.stringify({ revision, data }) });
        const saved: Workspace = await response.json();
        if (current !== epoch) return;
        confirmedSaves(JSON.parse(acknowledged).savedIds, data.savedIds);
        revision = saved.revision; acknowledged = encoded;
        refreshFit(account.account_id);
        try { channel?.postMessage({ type: "workspace-updated", accountId: account.account_id }); }
        catch { /* A notification failure must not turn a successful save into an error. */ }
        useAppStore.setState({ workspaceStatus: "ready", workspaceError: null });
      } catch (error) {
        if (current !== epoch) return;
        failed = true;
        const conflict = error instanceof Error && "status" in error && error.status === 409;
        useAppStore.setState({ workspaceStatus: "error", workspaceError: conflict ? "다른 화면에서 변경되었습니다. 다시 불러온 뒤 수정해주세요." : "변경 내용을 서버에 저장하지 못했습니다. 이 화면을 닫지 말고 다시 시도해주세요." });
      } finally {
        writing = false;
        if (!failed && current === epoch) {
          if (acknowledged !== JSON.stringify(snapshot())) void flush();
          else void refresh?.();
        }
      }
    }
    retry = async () => { failed = false; await flush(); };
    unsubscribe = useAppStore.subscribe((state, previous) => {
      if (applyingRemote) return;
      if (state.savedIds === previous.savedIds && state.applyPlanIds === previous.applyPlanIds && state.conversations === previous.conversations) return;
      editVersion++;
      if (!failed) useAppStore.setState({ workspaceStatus: "saving" });
      clearTimeout(timer); timer = setTimeout(() => void flush(), 250);
    });
    void refresh();
  } catch {
    if (current === epoch) useAppStore.setState({ workspaceStatus: "error", workspaceError: "개인 정보를 불러오지 못했습니다. 다시 연결해주세요." });
  }
}
