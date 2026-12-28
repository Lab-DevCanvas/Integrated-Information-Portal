import type { Signal, Times } from "../hooks/useFitHistory";

const day = 86400000;
export function actions(history: Signal[], saved: string[], planned: string[],
  times?:Times, now=Date.now()) {
  const votes = new Map<string,{weight:number; at:number}>();
  function vote(id:string, base:number, at?:number) {
    const previous = votes.get(id);
    const age = at === undefined ? undefined : Math.max(0,now-at);
    const decay = age === undefined ? (times ? .5 : 1) : Math.max(.25,2**(-age/(14*day)));
    const weight = base*decay;
    if (base<0 || !previous || previous.weight<weight) {
      votes.delete(id);
      votes.set(id,{weight,at:at ?? 0});
    }
  }
  for (const id of saved) vote(id,2,times?.savedAt[id]);
  for (const id of planned) vote(id,3,times?.plannedAt[id]);
  for (const row of history) {
    if (times && now-row.at>=30*day) continue;
    vote(row.id,row.action==="dismiss"?-4:row.action==="apply"?3:.5,times?row.at:undefined);
  }
  return new Map([...votes].sort((a,b)=>a[1].at-b[1].at).slice(-50)
    .map(([id,v])=>[id,v.weight] as const));
}

// Each distinct opportunity votes once, for its strongest current interest.
export function learnedPreferences(weights: Map<string, number>, interests: string[],
  scores: Record<string, Record<string, number>>) {
  const totals = new Map<string, number>();
  const votes = new Map<string, string>();
  for (const [id, weight] of weights) {
    let best = "";
    let peak = 0.599999;
    for (const name of interests) {
      const value = scores[id]?.[name];
      if (Number.isFinite(value) && value <= 1 && value > peak) {
        peak = value;
        best = name;
      }
    }
    if (!best) continue;
    votes.set(id, best);
    totals.set(best, (totals.get(best) ?? 0) + weight);
  }
  return (id: string, interest: string) => {
    if ((weights.get(id) ?? 0)<0) return Math.round(2*weights.get(id)!);
    const own = votes.get(id) === interest ? weights.get(id) ?? 0 : 0;
    const value = (totals.get(interest) ?? 0) - own;
    return Math.sign(value) * Math.min(6, Math.floor(Math.abs(value)+.1));
  };
}
