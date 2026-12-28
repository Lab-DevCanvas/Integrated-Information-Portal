import type { Signal } from "../hooks/useFitHistory";

export function actions(history: Signal[], saved: string[], planned: string[]) {
  const weights = new Map<string, number>();
  for (const id of saved) weights.set(id, 2);
  for (const id of planned) weights.set(id, 3);
  for (const row of history) {
    const weight = row.action === "dismiss" ? -4 : row.action === "apply" ? 3 : 0.5;
    const previous = weights.get(row.id) ?? 0;
    weights.delete(row.id);
    weights.set(row.id, weight < 0 ? weight : Math.max(weight, previous));
  }
  return weights;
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
    if (weights.get(id) === -4) return -8;
    const own = votes.get(id) === interest ? weights.get(id) ?? 0 : 0;
    const value = (totals.get(interest) ?? 0) - own;
    return Math.sign(value) * Math.min(6, Math.floor(Math.abs(value)));
  };
}
