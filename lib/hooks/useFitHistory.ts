import { useSyncExternalStore } from "react";

export type Action = "view" | "apply" | "dismiss";
export type Signal = { id: string; at: number; action: Action };
const empty: Signal[] = [];
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
const cache = new Map<string, Signal[]>();
const key = (owner: string) => "fit-v1:" + owner;
const ttl = 30 * 86400000;

function read(owner: string): Signal[] {
  if (!owner) return empty;
  const prior = cache.get(owner);
  if (prior) return prior;
  let rows = empty;
  try {
    const data = JSON.parse(localStorage.getItem(key(owner)) ?? "[]");
    rows = data.filter((r: Signal) => typeof r?.id === "string" && ["view","apply","dismiss"].includes(r.action)
      && Number.isFinite(r.at) && r.at > Date.now() - ttl && r.at <= Date.now()).slice(-100);
  } catch { /* Storage may be disabled. */ }
  cache.set(owner, rows);
  return rows;
}

export function recordFit(owner: string, id: string, action: Action | "reset") {
  if (!owner) return;
  const now = Date.now();
  const previous = read(owner).filter(r => r.at > now - ttl);
  const existing = previous.find(r => r.id === id);
  if (action === "view" && existing && (existing.action !== "view" || now-existing.at<3600000)) return;
  const rows = previous.filter(r => r.id !== id);
  if (action !== "reset") rows.push({id, action, at: now});
  const recent = rows.slice(-100);
  cache.set(owner, recent);
  if (connection?.owner === owner) connection.sync({id,action,at:now});
  try { localStorage.setItem(key(owner), JSON.stringify(recent)); } catch { /* Memory only. */ }
  listeners.forEach(fn => fn());
}

export function useFitHistory(owner: string) {
  return useSyncExternalStore(subscribe, () => read(owner), () => empty);
}

export type Times = { savedAt: Record<string, number>; plannedAt: Record<string, number> };
const noTimes: Times = {savedAt:{}, plannedAt:{}};
const times = new Map<string, Times>();
export function useFitTimes(owner: string) {
  return useSyncExternalStore(subscribe, () => times.get(owner) ?? noTimes, () => noTimes);
}

type Change = {id:string; action:Action | "reset"; at:number};
type Remote = Times & {rows:Signal[]};
type Send = (change?:Change) => Promise<Remote>;
let connection: {owner:string; sync:(change?:Change)=>void} | undefined;

export function connectFit(owner:string, send:Send, signal:AbortSignal) {
  const pendingKey = "fit-pending:" + owner;
  let queue: Change[] = [];
  try {
    const items = JSON.parse(localStorage.getItem(pendingKey) ?? "[]");
    queue = items.filter((r:Change) => /^[a-zA-Z0-9_-]{1,100}$/.test(r?.id) &&
      ["view","apply","dismiss","reset"].includes(r.action) && r.at > Date.now()-86400000).slice(-100);
  } catch { /* Memory only. */ }
  const persist = () => {
    try { localStorage.setItem(pendingKey, JSON.stringify(queue)); } catch { /* Memory only. */ }
  };
  let busy = false;
  let refresh = false;
  async function drain() {
    if (busy || signal.aborted) return;
    busy = true;
    try {
      while (!signal.aborted && (queue.length || refresh)) {
        const change = queue[0];
        refresh = false;
        const result = await send(change);
        if (signal.aborted) return;
        if (change && queue[0] === change) { queue.shift(); persist(); }
        if (queue.length || refresh) continue;
        cache.set(owner, result.rows);
        times.set(owner, result);
        try { localStorage.setItem(key(owner), JSON.stringify(result.rows)); } catch { /* Memory only. */ }
        listeners.forEach(fn => fn());
      }
    } catch { /* Retry pending writes on focus or the next action. */ }
    finally { busy = false; }
  }
  const sync = (change?:Change) => {
    if (change) { queue.push(change); queue = queue.slice(-100); persist(); }
    else refresh = true;
    void drain();
  };
  connection = {owner,sync};
  const refreshHistory = () => sync();
  window.addEventListener("focus",refreshHistory);
  signal.addEventListener("abort",() => {
    window.removeEventListener("focus",refreshHistory);
    if (connection?.sync === sync) connection = undefined;
    cache.delete(owner);
    times.delete(owner);
  },{once:true});
  sync();
}

export function refreshFit(owner:string) {
  if (connection?.owner === owner) connection.sync();
}
