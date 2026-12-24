import { describe, expect, it } from "vitest";
import { maskText, maskValues } from "./mask";

describe("바깥으로 나가는 글 가리기", () => {
  it.each(["010-1234-5678", "010+1234+5678", "010%201234%205678", "+82 10-1234-5678", "990101-1234567", "me@example.com", "me%40example.com", "1234 5678 1234 5678"])(
    "%s를 지운다",
    (secret) => expect(maskText(`앞 ${secret} 뒤`)).toBe("앞 *** 뒤"),
  );

  it("평범한 글과 날짜·금액은 그대로 둔다", () => {
    const text = "2026-12-25 마감, 월 200,000원 지원 (27살)";
    expect(maskText(text)).toBe(text);
  });

  it("주소에 적힌 한글과 빈칸 바로 뒤의 번호도 지운다", () => {
    expect(maskText(`/categories?q=${encodeURIComponent("전화010-1234-5678")}`)).not.toContain("1234");
    expect(maskText("?q=a%20010-1234-5678&p=1")).toBe("?q=a%20***&p=1");
    expect(maskText("hp-010-1234-5678")).toBe("hp-***");
  });

  it("긴 글에도 멈추지 않는다", () => {
    const began = performance.now();
    maskText("a".repeat(200_000));
    expect(performance.now() - began).toBeLessThan(1000);
  });

  it("겹쳐 있는 값과 이름까지 가리고 식별자는 바꾸지 않는다", () => {
    const id = "0193f1d2-0101-7000-8000-010123456789";
    expect(maskText("/opportunities/01012345678abcdef0123456")).toContain("01012345678");
    expect(maskValues({ "/s?q=a@b.co": 1 })).toEqual({ "/s?q=***": 1 });
    expect(maskValues({ distinct_id: id, $elements: [{ text: "a@b.co" }], count: 3, none: null })).toEqual({
      distinct_id: id, $elements: [{ text: "***" }], count: 3, none: null,
    });
  });
});
