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
  if (action === "view" && existing) return;
  const rows = previous.filter(r => r.id !== id);
  if (action !== "reset") rows.push({id, action, at: now});
  const recent = rows.slice(-100);
  cache.set(owner, recent);
  try { localStorage.setItem(key(owner), JSON.stringify(recent)); } catch { /* Memory only. */ }
  listeners.forEach(fn => fn());
}

export function useFitHistory(owner: string) {
  return useSyncExternalStore(subscribe, () => read(owner), () => empty);
}
