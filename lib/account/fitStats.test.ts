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
