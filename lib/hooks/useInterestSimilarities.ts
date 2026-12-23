import { useAppStore } from "../store/useAppStore";
import { useEffect, useMemo, useState } from "react";
import { selectedInterests } from "../scoring/contestFit";
import type { Opportunity, UserProfile } from "../types";

type Scores = Record<string, Record<string, number>>;
const cache = new Map<string, {expires: number; request: Promise<Scores>}>();

function load(interests: string[], ids: string[], owner: string): Promise<Scores> {
  const key = JSON.stringify([owner, interests, ids]);
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.request;
  const request = fetch("/api/ai/interest-similarities", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({interests, ids}), signal: AbortSignal.timeout(35000),
  }).then(async response => {
    if (!response.ok) throw new Error("similarity unavailable");
    const body = await response.json();
    const result: Scores = {};
    for (const id of ids) {
      for (const interest of interests) {
        const value = body.similarities?.[id]?.[interest];
        if (typeof value === "number" && Number.isFinite(value) && value >= -1 && value <= 1) {
          (result[id] ??= {})[interest] = value;
        }
      }
    }
    return result;
  }).catch(error => {
    cache.delete(key);
    throw error;
  });
  if (cache.size >= 100) cache.delete(cache.keys().next().value!);
  cache.set(key, {expires: Date.now() + 60000, request});
  return request;
}

export function useInterestSimilarities(items: Opportunity[], profile: UserProfile | null) {
  const interestsKey = JSON.stringify(selectedInterests(profile).sort());
  const idsKey = JSON.stringify(items.filter(x => x.dataOrigin === "crawling" && /^[a-f0-9]{24}$/.test(x.id)).map(x => x.id).sort());
  const stored = useAppStore(s => s.homeScores);
  const prepared = stored && profile?.accountProfile?.account_id === stored.owner &&
    profile.accountProfile.updated_at === stored.revision ? stored : null;
  const owner = JSON.stringify([profile?.accountProfile?.account_id, profile?.updatedAt]);
  const key = JSON.stringify([owner, interestsKey, idsKey]);
  const [state, setState] = useState<{key: string; scores: Scores}>({key: "", scores: {}});
  useEffect(() => {
    const interests: string[] = JSON.parse(interestsKey);
    const ids: string[] = JSON.parse(idsKey);
    if (!interests.length || !ids.length) return;
    const requests = prepared ? [
      { fields: interests.filter(x => !prepared.interests.has(x)), ids },
      { fields: interests.filter(x => prepared.interests.has(x)), ids: ids.filter(id => !prepared.covered.has(id)) },
    ] : [{ fields: interests, ids }];
    let active = true;
    void (async () => {
      let scores: Scores = {};
      for (const request of requests) {
        if (!request.fields.length) continue;
        for (let offset = 0; offset < request.ids.length && active; offset += 100) {
          try {
            const batch = await load(request.fields, request.ids.slice(offset, offset + 100), owner);
            if (!active) return;
            scores = { ...scores };
            for (const [id, values] of Object.entries(batch)) scores[id] = { ...scores[id], ...values };
            setState({key, scores});
          } catch { break; }
        }
      }
    })();
    return () => { active = false; };
  }, [interestsKey, idsKey, key, owner, prepared]);
  return useMemo(() => items.map(item => ({
    ...item, interestSimilarities: {
      ...(state.key === key ? state.scores[item.id] : undefined),
      ...prepared?.values[item.id],
    },
  })), [items, state, key, prepared]);
}
