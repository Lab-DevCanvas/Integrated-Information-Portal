import {variant} from "../scoring/related";
import { actions, learnedPreferences } from "../scoring/behavior";
import { useFitHistory, useFitTimes } from "./useFitHistory";
import { useAppStore } from "../store/useAppStore";
import { useEffect, useMemo, useState } from "react";
import { selectedInterests } from "../scoring/contestFit";
import type { Opportunity, UserProfile } from "../types";

type Scores = Record<string, Record<string, number>>;
const cache = new Map<string, {expires: number; request: Promise<Scores>}>();

function load(interests: string[], ids: string[], owner: string,seeds:string[]=[]): Promise<Scores> {
  const key = JSON.stringify([owner, interests, ids,seeds]);
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.request;
  const request = fetch("/api/ai/interest-similarities", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({interests, ids,seeds}), signal: AbortSignal.timeout(35000),
  }).then(async response => {
    if (!response.ok) throw new Error("similarity unavailable");
    const body = await response.json();
    const result: Scores = {};
    for (const id of ids) {
      for (const interest of seeds.length?seeds:interests) {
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
  const account = useAppStore(s => s.accountId);
  const ownerId = account && profile?.accountProfile?.account_id === account ? account : "";
  const history = useFitHistory(ownerId);
  const times = useFitTimes(ownerId);
  const saved = useAppStore(s => s.savedIds);
  const planned = useAppStore(s => s.applyPlanIds);
  const weights = useMemo(() => ownerId ? actions(history, saved, planned, times) : new Map<string, number>(),
    [ownerId, history, saved, planned, times]);
  const idsKey = JSON.stringify([...new Set([
    ...items.filter(x => x.dataOrigin === "crawling").map(x => x.id),
    ...weights.keys(),
  ].filter(id => /^[a-f0-9]{24}$/.test(id)))].sort());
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
  const experiment=ownerId?variant(ownerId):undefined;
  const seedKey=JSON.stringify(experiment==="B"?saved.filter(id=>/^[a-f0-9]{24}$/.test(id) && !history.some(h=>h.id===id && h.action==="dismiss")).slice(-5):[]);
  const relatedKey=JSON.stringify([owner,idsKey,seedKey]);
  const [related,setRelated]=useState<{key:string;values:Record<string,number>}>({key:"",values:{}});
  useEffect(()=>{
    const seeds:string[]=JSON.parse(seedKey), ids:string[]=JSON.parse(idsKey);
    if(!seeds.length||!ids.length)return;
    let active=true;
    void (async()=>{
      const values:Record<string,number>={};
      for(let i=0;i<ids.length && active;i+=100){
        try{
          const batch=await load([],ids.slice(i,i+100),owner,seeds);
          for(const [id,row] of Object.entries(batch)) values[id]=Math.max(0,...Object.values(row));
        }catch{break;}
      }
      if(active)setRelated({key:relatedKey,values});
    })();
    return ()=>{active=false;};
  },[owner,idsKey,seedKey,relatedKey]);
  return useMemo(() => {
    const interests: string[] = JSON.parse(interestsKey);
    const values: Scores = {};
    for (const id of JSON.parse(idsKey)) {
      values[id] = {
        ...(state.key === key ? state.scores[id] : undefined),
        ...prepared?.values[id],
      };
    }
    const adjust = learnedPreferences(weights, interests, values);
    return items.map(item => ({
      ...item, experiment,
      relatedSimilarity:related.key===relatedKey && !saved.includes(item.id) && (weights.get(item.id)??0)>=0 ? related.values[item.id]:undefined,
      interestSimilarities: values[item.id] ?? {},
      behaviorAdjustments: Object.fromEntries(interests.map(name => [name, adjust(item.id, name)])),
    }));
  }, [items, state, key, prepared, weights, interestsKey, idsKey, experiment,related,relatedKey,saved]);
}
