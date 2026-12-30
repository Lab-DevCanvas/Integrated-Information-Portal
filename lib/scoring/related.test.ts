import { it, expect } from "vitest";
import { variant, bonus, diversify } from "./related";
it("keeps group assignment stable and bonus bounded", () => {
  expect(variant("abc")).toBe(variant("abc"));
  expect(
    new Set(Array.from({ length: 1000 }, (_, i) => variant(String(i)))).size,
  ).toBe(2);
  expect([0, 0.879, 0.88, 0.90, 0.92, 1].map(bonus)).toEqual([0, 0, 2, 4, 6, 6]);
});
it("only promotes equal-score eligible alternatives", () => {
  const item = (organizer: string, percent: number, failed = false) => ({
    opportunity: { organizer, title: "모집" },
    fit: { percent },
    age: { failed },
  });
  const rows = [item("a", 80), item("a", 79), item("a", 78), item("b", 78)];
  expect(diversify(rows)[2]).toBe(rows[3]);
  expect(diversify([...rows.slice(0, 3), item("b", 77)])[2]).toBe(rows[2]);
  expect(diversify([...rows.slice(0, 3), item("b", 78, true)])[2]).toBe(
    rows[2],
  );
});
