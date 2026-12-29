import { it, expect } from "vitest";
import { totals, rate } from "./fitStats";
it("weights daily rates by exposure and distinguishes missing denominators", () => {
  const all = totals([
    { day: "a", viewed: 1, clicked: 1, saved: 0 },
    { day: "b", viewed: 99, clicked: 3, saved: 2 },
  ]);
  expect(rate(all.clicked, all.viewed)).toBe("4.0%");
  expect(rate(all.saved, all.viewed)).toBe("2.0%");
  expect(rate(0, 0)).toBe("—");
  expect(rate(0, 3)).toBe("0.0%");
});
import { scoreBand, bandRows } from "./fitStats";
it("includes 100, separates boundaries and excludes legacy counts", () => {
  expect([0, 9, 10, 59, 60, 79, 80, 90, 100].map(scoreBand)).toEqual([
    "0",
    "0",
    "10",
    "50",
    "60",
    "70",
    "80",
    "90",
    "90",
  ]);
  const row = { viewed: 2, clicked: 1, saved: 0 };
  const result = bandRows([
    { day: "1", ...row },
    { day: "2", ...row, bands: { "80": row } },
    { day: "3", ...row, bands: { "80": row } },
  ]);
  expect(result[1]).toMatchObject({ band: "80", viewed: 4, clicked: 2 });
  expect(result[0].viewed).toBe(0);
});
import { coverageSummary } from "./fitStats";
it("counts queued, dead and untracked targets exactly once", () => {
  expect(coverageSummary([]).percent).toBe("—");
  expect(
    coverageSummary([
      { source: "a", indexed: 7, pending: 1, dead: 1, missing: 1 },
    ]),
  ).toMatchObject({ percent: "70.0%", total: 10 });
});
