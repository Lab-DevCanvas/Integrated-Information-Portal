import { describe, expect, it, vi } from "vitest";
import { catalog, discoveryFields, discoveryLabel } from "./discovery";
import { listCategories, listActivities, type ActivityDTO } from "./api/crawlingClient";
import { allowedCrawlingRoute } from "./api/crawlingProxy";

describe("공고 탐색 분류", () => {
  it("6개 대분류와 서로 다른 51개 중분류를 제공한다", () => {
    expect(catalog).toHaveLength(6);
    expect(new Set(catalog.flatMap(g => g.sub_categories.map(s => s.code))).size).toBe(51);
  });
  it("새 분류를 찾고 행사 운영 인력은 참여 행사에서 제외한다", () => {
    const codes = (category: string, title: string) =>
      discoveryFields({ category, title } as ActivityDTO).subCategories;
    expect(codes("youth-policy", "청년센터 운영")).toContain("POLICY_SPACE");
    expect(codes("activity", "청년 강연")).toContain("ACTIVITY_LECTURE");
    expect(codes("activity", "박람회 스태프 모집")).not.toContain("ACTIVITY_EVENT");
    expect(codes("activity", "클라우드 교육")).toContain("EDUCATION_TECH");
  });
  it("서버 분류 우선, 구버전에서는 제목과 기존 유형을 활용한다", () => {
    const item = { title: "AI 해커톤", category: "activity" } as ActivityDTO;
    expect(discoveryLabel(discoveryFields(item))).toContain("AI·SW·개발");
    expect(discoveryFields({ ...item, main_category: "EDUCATION", sub_categories: [] }))
      .toEqual({ mainCategory: "EDUCATION", subCategories: [] });
    expect(discoveryFields({ ...item, title: "든든학업지원금 모집" }).mainCategory).toBe("POLICY");
  });
  it("공개 분류 조회만 허용하고 중분류를 반복 키로 전송한다", async () => {
    expect(allowedCrawlingRoute(["categories"], "GET")).toBe("public");
    expect(allowedCrawlingRoute(["categories"], "POST")).toBeNull();
    const fetcher = vi.fn(async (url: string) => Response.json({ items: [], total: 0, url }));
    vi.stubGlobal("fetch", fetcher);
    try {
      const subCategories = ["CONTEST_IDEA", "CONTEST_ARTS"];
      await listActivities({ mainCategory: "CONTEST", subCategories });
      const params = new URL(fetcher.mock.calls[0][0]).searchParams;
      expect(params.get("main_category")).toBe("CONTEST");
      expect(params.getAll("sub_categories")).toEqual(subCategories);
    } finally { vi.unstubAllGlobals(); }
  });
});

it("미분류 문서가 남아 있으면 로컬 필터를 유지한다", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ items: [{ code: "JOB", count: 1 }] }))
    .mockResolvedValueOnce(Response.json({ total: 2, items: [] })));
  try {
    expect(await listCategories(new AbortController().signal)).toEqual([]);
  } finally { vi.unstubAllGlobals(); }
});
