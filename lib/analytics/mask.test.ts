import { describe, expect, it } from "vitest";
import { maskText, maskValues } from "./mask";

describe("바깥으로 나가는 글 가리기", () => {
  it.each(["010-1234-5678", "990101-1234567", "me@example.com", "me%40example.com", "1234 5678 1234 5678"])(
    "%s를 지운다",
    (secret) => expect(maskText(`앞 ${secret} 뒤`)).toBe("앞 *** 뒤"),
  );

  it("평범한 글과 날짜·금액은 그대로 둔다", () => {
    const text = "2026-12-25 마감, 월 200,000원 지원 (27살)";
    expect(maskText(text)).toBe(text);
  });

  it("겹쳐 있는 값까지 가리고 식별자는 바꾸지 않는다", () => {
    const id = "0193f1d2-0101-7000-8000-010123456789";
    expect(maskValues({ distinct_id: id, $elements: [{ text: "a@b.co" }], count: 3, none: null })).toEqual({
      distinct_id: id, $elements: [{ text: "***" }], count: 3, none: null,
    });
  });
});
