export type Day = {
  day: string;
  viewed: number;
  clicked: number;
  saved: number;
};
export function totals(days: Day[]) {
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
