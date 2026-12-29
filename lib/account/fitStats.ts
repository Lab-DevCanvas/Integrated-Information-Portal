export type Day = Counts & {
  day: string;
  variants?: Record<string, Counts>;
  bands?: Record<string, Counts>;
};
type Counts = {
  viewed: number;
  clicked: number;
  saved: number;
};
export function totals<T extends Counts>(days: T[]) {
  return days.reduce(
    (a, b) => ({
      viewed: a.viewed + b.viewed,
      clicked: a.clicked + b.clicked,
      saved: a.saved + b.saved,
    }),
    { viewed: 0, clicked: 0, saved: 0 },
  );
}
export function rate(count: number, views: number) {
  return views ? ((100 * count) / views).toFixed(1) + "%" : "—";
}

export const bands = Array.from({ length: 10 }, (_, i) => String(i * 10));
export function scoreBand(percent: number) {
  return String(Math.min(9, Math.floor(percent / 10)) * 10);
}
export function bandRows(days: Day[]) {
  return bands
    .map((band) => {
      const values = days.flatMap((day) =>
        day.bands?.[band] ? [day.bands[band]] : [],
      );
      return {
        band,
        label: band + "~" + (band === "90" ? 100 : Number(band) + 9) + "%",
        ...totals(values),
      };
    })
    .reverse();
}

export type SourceCoverage = {
  source: string;
  indexed: number;
  pending: number;
  dead: number;
  missing: number;
};
export type Coverage = {
  checked_at: string;
  used: number;
  limit: number;
  sources: SourceCoverage[];
};
export function coverageSummary(rows: SourceCoverage[]) {
  const sum = rows.reduce(
    (a, r) => ({
      indexed: a.indexed + r.indexed,
      pending: a.pending + r.pending,
      dead: a.dead + r.dead,
      missing: a.missing + r.missing,
    }),
    { indexed: 0, pending: 0, dead: 0, missing: 0 },
  );
  const total = sum.indexed + sum.pending + sum.dead + sum.missing;
  return { ...sum, total, percent: rate(sum.indexed, total) };
}
