import { describe, expect, it } from "vitest";
import { mapActivityToOpportunity } from "./mapActivityToOpportunity";
import type { ActivityDTO } from "./crawlingClient";
import { presentOpportunity } from "../scoring/presentation";
import { judgeEligibility } from "../eligibility/judge";
import { makeProfile } from "../testFixtures";

function makeActivity(overrides: Partial<ActivityDTO> = {}): ActivityDTO {
  return {
    id: "6a8ed7852707da0ea078bef7",
    title: "테스트 활동",
    source: "linkareer",
    source_native_id: "native-1",
    category: "contest",
    detail_url: "https://example.com/detail",
    summary: "테스트 요약입니다.",
    period_status: "ongoing",
    period_start: "2026-09-01",
    period_end: "2026-09-30",
    raw_period_text: null,
    first_collected_at: "2026-08-20T00:00:00.000Z",
    last_seen_at: "2026-09-03T00:00:00.000Z",
    also_available_on: [],
    ...overrides,
  };
}

describe("mapActivityToOpportunity", () => {
  it("carries real fields through unchanged", () => {
    const activity = makeActivity();
    const opp = mapActivityToOpportunity(activity);

    expect(opp.id).toBe(activity.id);
    expect(opp.title).toBe("테스트 활동");
    expect(opp.applyStartDate).toBe("2026-09-01");
    expect(opp.applyEndDate).toBe("2026-09-30");
    expect(opp.createdAt).toBe(activity.first_collected_at);
    expect(opp.refUrl).toBe("https://example.com/detail");
  });

  it("keeps the homepage application destination separate from the original posting", () => {
    const opp = mapActivityToOpportunity(makeActivity({
      application_url: " https://dbgroup.recruiter.co.kr ",
    }));
    expect(opp.applicationUrl).toBe("https://dbgroup.recruiter.co.kr");
    expect(opp.refUrl).toBe("https://example.com/detail");
  });

  it.each([undefined, null, "", "   ", "/apply", "javascript:alert(1)", "https://", "https://user:pass@example.com"])(
    "omits unavailable or invalid application URLs: %s",
    (application_url) => {
      expect(mapActivityToOpportunity(makeActivity({ application_url })).applicationUrl).toBeUndefined();
    },
  );

  it("maps organizer from a known source slug to its Korean label", () => {
    expect(mapActivityToOpportunity(makeActivity({ source: "linkareer" })).organizer).toBe("링커리어");
    expect(mapActivityToOpportunity(makeActivity({ source: "saramin" })).organizer).toBe("사람인");
  });

  it("falls back to the raw slug for an unrecognized source", () => {
    expect(mapActivityToOpportunity(makeActivity({ source: "some_new_source" })).organizer).toBe("some_new_source");
  });

  it.each([
    ["contest", undefined, "contest", "contest", "contest"],
    ["activity", undefined, "external_activity", "activity", "activity"],
    ["job", undefined, "job", "job", "job"],
    ["government-policy", "bokjiro", "gov_support", "government-policy", "government-policy"],
    ["government-policy", "youthcenter", "youth_policy", "government-policy", "government-policy"],
  ] as const)(
    "maps category=%s source=%s to opportunityType=%s categoryId=%s subCategoryId=%s",
    (category, source, opportunityType, categoryId, subCategoryId) => {
      const opp = mapActivityToOpportunity(makeActivity({ category, source: source ?? "linkareer" }));
      expect(opp.opportunityType).toBe(opportunityType);
      expect(opp.categoryId).toBe(categoryId);
      expect(opp.subCategoryId).toBe(subCategoryId);
    },
  );

  it("marks always_open period_status as isAlwaysOpen with no deadline pressure", () => {
    const opp = mapActivityToOpportunity(
      makeActivity({ period_status: "always_open", period_start: null, period_end: null }),
    );
    expect(opp.isAlwaysOpen).toBe(true);
  });

  it("preserves missing dates without inventing a deadline", () => {
    const activity = makeActivity({ period_status: "unknown", period_start: null, period_end: null });
    const opp = mapActivityToOpportunity(activity);

    expect(opp.isAlwaysOpen).toBe(false);
    expect(opp.applyStartDate).toBe("");
    expect(opp.applyEndDate).toBe("");
  });

  it("falls back to a placeholder title/summary when the crawler returned null", () => {
    const opp = mapActivityToOpportunity(makeActivity({ title: null, summary: null }));
    expect(opp.title).toBe("(제목 미상)");
    expect(opp.summary).toBe("요약 정보가 제공되지 않았습니다.");
    expect(opp.description).toBe("요약 정보가 제공되지 않았습니다.");
  });

  it("truncates a long summary but keeps the full text in description", () => {
    const longSummary = "가".repeat(200);
    const opp = mapActivityToOpportunity(makeActivity({ summary: longSummary }));
    expect(opp.summary.length).toBeLessThan(longSummary.length);
    expect(opp.summary.endsWith("…")).toBe(true);
    expect(opp.description).toBe(longSummary);
  });

  it("treats unavailable eligibility as unknown", () => {
    const opp = mapActivityToOpportunity(makeActivity());
    expect(opp.eligibility).toEqual({});

    const judgement = judgeEligibility(makeProfile(), opp);
    expect(judgement.overall).toBe("unknown");
    expect(judgement.items[0].status).toBe("unknown");
  });

  it("marks region/competition/portfolio/experience-level fields with fixed placeholder values", () => {
    const opp = mapActivityToOpportunity(makeActivity());
    expect(opp.region).toEqual([]);
    expect(opp.requiredExperienceLevel).toBe("무관");
    expect(opp.competitionLevel).toBe(3);
    expect(opp.portfolioValue).toBe(3);
    expect(opp.teamRequired).toBe(false);
    expect(opp.benefitAmount).toBeUndefined();
  });

  it("omits refUrl when detail_url is null", () => {
    const opp = mapActivityToOpportunity(makeActivity({ detail_url: null }));
    expect(opp.refUrl).toBeUndefined();
  });
});


describe("collected source content", () => {
  it("preserves display facts without turning them into eligibility decisions", () => {
    const opp = mapActivityToOpportunity(makeActivity({ collected_content: {
      description: "실제 공고 본문",
      facts: [{ key: "experience", label: "경력", value: "신입·경력" }],
    } }));
    expect(opp.description).toBe("실제 공고 본문");
    expect(opp.collectedContent?.facts[0].value).toBe("신입·경력");
    expect(opp.eligibility).toEqual({});
    expect(opp.region).toEqual([]);
  });

  it("keeps old API responses compatible", () => {
    const opp = mapActivityToOpportunity(makeActivity());
    expect(opp.collectedContent).toBeUndefined();
    expect(opp.description).toBe("테스트 요약입니다.");
  });
});

describe("structured age eligibility on crawled cards", () => {
  const condition = {field: "age", operator: "BETWEEN", value: [19, 39], negate: false};
  const profile = makeProfile({interests:["영상"], jobInterests:[], accountProfile: {
    account_id:"a",profile_id:"p",updated_at:"",eligibility_facts:{age_band:"OVER_39"},
    preferences:{},completeness:{filled:1,total:1,ratio:1,missing:[]}
  }});
  function card(groups: NonNullable<ActivityDTO["eligibility_rule"]>["groups"],
                confidence = 1, checks: string[] = [], summary = "") {
    const item = mapActivityToOpportunity(makeActivity({
      title:"영상 제작",summary,eligibility_confidence:confidence,
      eligibility_rule:{groups,manual_checks:checks}
    }));
    return presentOpportunity({...item,interestSimilarities:{영상:0.99}},profile);
  }

  it("hides percentages only for disjoint bands", () => {
    expect(card([{conditions:[condition]}])).toMatchObject({eligibilityStatus:"fail",percent:undefined});
    expect(card([{conditions:[{...condition,value:[19,40]}]}]).age?.reason).toContain("확인 필요");
    expect(card([{conditions:[{...condition,value:[40,null]}]}]).age?.reason).toContain("충족");
    expect(card([{conditions:[condition]}],0.74).percent).toBe(79);
  });

  it("keeps OR alternatives, exceptions, invalid or conflicting facts open", () => {
    for (const other of [{...condition,value:[41,49]}, {...condition,field:"region"},
      {...condition,negate:true}, {...condition,value:[45,18]}]) {
      expect(card([{conditions:[condition,other]}]).percent).toBe(79);
    }
    expect(card([{conditions:[condition]}],1,["군 복무 연장"]).percent).toBe(79);
    expect(card([{conditions:[condition]}],1,[],"지원 연령: 만 40세 이상").percent).toBe(79);
    expect(card([{conditions:[condition]}, {conditions:[{...condition,field:"region"}]}]).percent).toBeUndefined();
  });
});

it("maps known region codes without inferring eligibility", () => {
  const item = mapActivityToOpportunity(makeActivity({ regions: ["SEOUL","BUSAN","SEOUL","UNKNOWN"] }));
  expect(item.region).toEqual(["서울","부산"]);
  expect(item.eligibility).toEqual({});
});

it("prefers collected participation fields and fills missing evidence independently", () => {
  const profile = makeProfile({interests:["영상"],jobInterests:[],accountProfile:{
    account_id:"a",profile_id:"p",updated_at:"",eligibility_facts:{},
    preferences:{interest_regions:["SEOUL"],activity_mode:"OFFLINE"},
    completeness:{filled:1,total:1,ratio:1,missing:[]}
  }});
  const fit = (activity_mode: "ONLINE"|"OFFLINE"|null, activity_regions: string[], description: string) =>
    presentOpportunity(mapActivityToOpportunity(makeActivity({
      title:"영상 공모전",regions:["BUSAN"],
      collected_content:{description,facts:[],activity_mode,activity_regions}
    })), profile).fit;
  expect(fit("OFFLINE",["SEOUL"],"활동 방식: 온라인")?.percent).toBe(76);
  expect(fit("ONLINE",["SEOUL"],"활동 방식: 오프라인")?.percent).toBe(42);
  expect(fit(null,["SEOUL"],"수업 방식: 대면")?.percent).toBe(76);
  expect(fit("OFFLINE",[],"근무지: 서울")?.percent).toBe(76);
  expect(fit("OFFLINE",["NATIONWIDE"],"")?.percent).toBe(72);
});
