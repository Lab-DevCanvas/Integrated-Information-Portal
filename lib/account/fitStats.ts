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
