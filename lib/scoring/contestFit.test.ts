import { describe, expect, it } from "vitest";
import { makeOpportunity, makeProfile } from "../testFixtures";
import { similarityPoints } from "./contestFit";
import { contestPresentation } from "./contestInterests";

const opportunity = makeOpportunity({ categoryId: "contest", dataOrigin: "crawling", title: "영상 제작 공모전", description: "" });
const profile = makeProfile({ interests: ["영상", "디자인", "창업"], jobInterests: [] });
const online = { ...profile, accountProfile: { profile_id: "p", account_id: "a", updated_at: "", completeness: { filled: 1, total: 1, ratio: 1, missing: [] }, eligibility_facts: {}, preferences: { activity_mode: "ONLINE" as const } } };

describe("contest fit percentages", () => {
  it("names the denominator and distinguishes a keyword miss from a missing profile", () => {
    expect(contestPresentation(opportunity, profile).fit).toMatchObject({ label: "분야 일치도", percent: 60 });
    expect(contestPresentation(opportunity, null).fit).toBeUndefined();
    expect(contestPresentation(opportunity, makeProfile({interests:["음악"],jobInterests:[]})).fit).toBeUndefined();
  });
  it("requires explicit whole-event mode and never promotes application or final-round evidence", () => {
    for (const description of ["온라인 접수", "본선: 오프라인", "활동 방식: 온라인\n활동 방식: 오프라인"]) {
      expect(contestPresentation({...opportunity,description},online).fit?.label).toBe("분야 일치도");
    }
    expect(contestPresentation({...opportunity,description:"활동 방식: 온라인"},online).fit).toMatchObject({label:"내 선호 일치도",percent:72});
    expect(contestPresentation({...opportunity,description:"활동 방식: 오프라인"},online).fit?.percent).toBe(42);
  });
});

it("ranks core work above optional tracks and title-only evidence, ignoring perks", () => {
  const dev = makeProfile({interests:["개발","요리"],jobInterests:[]});
  const score = (title: string, description: string) => contestPresentation({...opportunity,title,description},dev).fit?.percent;
  expect(score("서비스 공모전","수행 과제: 앱 개발 후 프로토타입 제출")).toBe(91);
  expect(score("서비스 공모전","공모 분야: 앱 개발 또는 디자인 중 선택")).toBe(80);
  expect(score("앱 개발 공모전","")).toBe(60);
  expect(score("정보보안 공모전","")).toBe(30);
  expect(score("서비스 공모전","혜택: 개발자 멘토 특강 제공")).toBeUndefined();
});

it("penalizes a mandatory onsite final for an online preference, not an optional one", () => {
  const fit = (description:string) => contestPresentation({...opportunity,description},online).fit;
  expect(fit("본선 현장 참석 필수")?.percent).toBe(42);
  expect(fit("본선 현장 참석 필수 아님")?.label).toBe("분야 일치도");
});

it("does not upgrade echoed titles or production guides to a core task", () => {
  const item = {...opportunity, title:"영상 공모전",description:"영상 공모전\n영상 제작 가이드는 홈페이지에서 확인"};
  expect(contestPresentation(item,profile).fit?.percent).toBe(60);
});

it("separates disjoint, overlapping, and fully included age bands from interest", () => {
  const user = {...online, accountProfile: {...online.accountProfile, eligibility_facts: {age_band: "AGE_25_29" as const}}};
  const result = (description: string) => contestPresentation({...opportunity, description}, user);
  expect(result("지원 연령: 만 19~24세").fit).toBeUndefined();
  expect(result("지원 연령: 만 27세 이하").matchReason).toContain("나이 확인 필요");
  expect(result("지원 연령: 만 19~34세").matchReason).toContain("연령 조건 충족");
  expect(result("지원 연령: 만 24세 이하\n군 복무자 예외").age).toBeUndefined();
});

it("caps semantic-only evidence and preserves explicit age exclusions", () => {
  const item = {...opportunity, title: "새로운 기회", description: "", interestSimilarities: {영상: 0.7}};
  expect(contestPresentation(item, profile).fit?.percent).toBe(65);
  expect(contestPresentation({...item, interestSimilarities: {영상: 0.99}}, profile).fit?.percent).toBe(79);
  expect(contestPresentation({...item, interestSimilarities: {영상: 0.4}}, profile).fit?.percent).toBe(0);
  expect(contestPresentation({...item, interestSimilarities: {개발: 0.9}}, profile).fit).toBeUndefined();
  const user = {...online, accountProfile: {...online.accountProfile, eligibility_facts: {age_band: "AGE_25_29" as const}}};
  expect(contestPresentation({...item, description: "지원 연령: 만 19~24세"}, user).fit).toBeUndefined();
});

it("uses stronger semantic evidence before combining preferences", () => {
  const item = {...opportunity, title: "영화 공모전", interestSimilarities: {영상: 0.8}};
  expect(contestPresentation(item, profile).fit?.percent).toBe(75);
  const fit = contestPresentation({...item, description:"활동 방식: 온라인"}, online).fit;
  expect(fit?.percent).toBe(82);
  expect(fit?.explanation).toContain("내용 유사도");
  expect(contestPresentation({...item, description:"수행 과제: 영상 제작"}, profile).fit?.percent).toBe(91);
  expect(contestPresentation({...opportunity, interestSimilarities:{영상:0.51}}, profile).fit?.percent).toBe(60);
  expect(contestPresentation({...item, interestSimilarities:undefined, title:"새 기회", description:"활동 방식: 온라인"}, online).fit).toBeUndefined();
});

it("spreads typical cosine values while preserving evidence tiers", () => {
  expect([0.5, 0.57, 0.59, 0.60, 0.61, 0.63, 0.65, 0.70, 0.80, 1].map(similarityPoints))
    .toEqual([0, 7, 16, 27, 38, 50, 55, 65, 75, 79]);
  const points = Array.from({length: 2001}, (_, i) => similarityPoints(i / 1000 - 1));
  expect(points).toEqual([...points].sort((a, b) => a - b));
});

it("distinguishes software from business development and course audiences", () => {
  const dev = makeProfile({interests: ["개발"], jobInterests: []});
  const score = (title: string, description = "") =>
    contestPresentation({...opportunity, title, description}, dev).fit?.percent;
  for (const title of ["백엔드 개발", "프론트엔드", "풀스택 엔지니어", "게임개발", "AI 서비스개발", "웹개발"]) {
    expect(score(title)).toBe(60);
  }
  for (const title of ["사업 개발자", "사업개발", "도시개발", "경력 개발", "메뉴개발", "국제개발협력"]) {
    expect(score(title)).toBeUndefined();
  }
  expect(score("백엔드 교육", "웹·백엔드 개발을 함께 배우고 싶은 분")).toBe(60);
  expect(score("인턴 모집", "주요 업무: 백엔드 개발")).toBe(91);
});


describe("location and participation preferences", () => {
  const both = {...online, accountProfile: {...online.accountProfile,
    preferences: {...online.accountProfile.preferences, interest_regions: ["SEOUL"]}}};
  const fit = (description: string) => contestPresentation({...opportunity, description}, both).fit;

  it("renormalizes only known factors and ignores travel for remote events", () => {
    expect(fit("📍 교육 장소 : 서울특별시 종로구")).toMatchObject({percent: 68});
    expect(fit("활동 지역: 전국\n교육장소: 서울시 강남구")?.percent).toBe(68);
    expect(fit("근무지: 부산광역시 해운대구")?.percent).toBe(48);
    expect(fit("교육장소: 부산광역시\n• 수업방식 : 비대면")?.percent).toBe(72);
    expect(fit("학습 방식: 100% 온라인 녹화 강의")?.percent).toBe(72);
    expect(fit("활동은 전면 온라인 진행")?.percent).toBe(72);
    expect(fit("활동 방식: 오프라인\n활동 지역: 서울 · 경기")?.percent).toBe(51);
    expect(fit("교육방식: 오프라인 / 서울 서초구")?.percent).toBe(51);
  });

  it("recognizes hybrid participation separately from optional or conflicting alternatives", () => {
    const hybrid = {...both, accountProfile: {...both.accountProfile,
      preferences: {activity_mode: "HYBRID" as const}}};
    for (const description of ["진행 방식: 온·오프라인 병행", "활동 형태: 온라인 + 오프라인"]) {
      expect(contestPresentation({...opportunity, description}, hybrid).fit?.percent).toBe(72);
    }
    for (const text of ["온라인 접수", "교육 방식: 온라인 또는 오프라인 선택", "기관 주소: 서울",
      "장소: 서울 본선 심사", "활동 지역: 전국", "활동 지역: 서울\n활동 지역: 부산",
      "근무 형태: 정규직", "활동 방식: 온라인\n활동 방식: 오프라인"]) {
      expect(fit(text)?.label).toBe("분야 일치도");
    }
  });

  it("uses collected locations, never fills an absent field score, and preserves age exclusions", () => {
    const item = {...opportunity, collectedContent: {facts: [{key:"location",label:"근무지",value:"경기도 수원시"}]}};
    expect(contestPresentation(item,both).fit?.percent).toBe(48);
    expect(contestPresentation({...item,title:"새 공고"},both).fit).toBeUndefined();
    const user = {...both, accountProfile: {...both.accountProfile,eligibility_facts:{age_band:"OVER_39" as const}}};
    expect(contestPresentation({...item,description:"지원 연령: 만 19~24세"},user).fit).toBeUndefined();
  });
});

describe("in-person participation", () => {
  const fit = (mode: string, available: string[] = [], preferred: string[] = []) =>
    contestPresentation({...opportunity, description: "활동 방식: " + mode + "\n활동 지역: 서울"}, {
      ...profile, accountProfile: {...online.accountProfile,
        eligibility_facts: {residence_regions: ["BUSAN"], activity_regions: available},
        preferences: {interest_regions: preferred}},
    }).fit;

  it("prioritizes explicit travel choices over interest and residence", () => {
    expect(fit("대면", ["SEOUL"], ["BUSAN"])?.percent).toBe(68);
    expect(fit("대면", [], ["SEOUL"])?.percent).toBe(68);
    expect(fit("대면", ["NATIONWIDE"])?.percent).toBe(60);
  });
  it("discounts residence for hybrid events and ignores it for remote or unknown formats", () => {
    expect(fit("대면")?.percent).toBe(53);
    expect(fit("온·오프라인 병행")?.percent).toBe(56);
    expect(fit("온라인", ["BUSAN"])?.percent).toBe(60);
    expect(fit("미정")?.percent).toBe(60);
  });
});

it("rejects prohibited entries, optional tools and supporting media", () => {
  const result = (description: string) => contestPresentation({...opportunity, title: "아이디어 공모전", description},
    makeProfile({interests: ["AI","영상"], jobInterests: []})).fit;
  expect(result("AI로 제작한 작품은 제출할 수 없습니다.")).toBeUndefined();
  expect(result("공모 내용: 시뮬레이션 영상 적극 활용 권장 (AI 사용 가능)")).toBeUndefined();
  expect(result("공모 주제: AI 활용 허용")).toBeUndefined();
  expect(result("수행 과제: AI 서비스 구현\n참고자료: 영상 제작")).toBeDefined();
});

it("distinguishes overlapping words and keeps genuine compounds", () => {
  const score = (title: string) => contestPresentation({...opportunity, title}, profile).fit?.percent;
  expect(score("운영상황 공지")).toBeUndefined();
  expect(score("경영상의 문제")).toBeUndefined();
  expect(score("운영상황 및 홍보영상")).toBe(60);
  expect(score("동영상 제작")).toBe(60);
});

it("ignores negative terms, application documents and rewards", () => {
  const evaluate = (description: string) => contestPresentation({...opportunity, title:"작품 공모",description},
    makeProfile({interests:["영상","AI"],jobInterests:[]})).fit;
  for(const line of ["AI 창작 및 표절한 작품은 응모 자격 미달로 접수를 받지 않습니다.",
    "특전: 유튜브 홍보 영상 제작", "영상 제작사와 집필 계약이 없어야 합니다", "댄스 영상 또는 오디오 파일", "공모 분야: 사진 및 영상이 첨부되었는지 확인", "카메라 영상 분석"]) {
    expect(evaluate(line)).toBeUndefined();
  }
  expect(evaluate("수행 과제: 홍보 영상 제작")?.percent).toBe(91);
});

it("uses topic evidence for ambiguous semantic matches", () => {
  for (const [interest,title] of [["금융","미국주식 투자"],["환경","기후 위기 캠페인"],["데이터 분석","통계 분석"]]) {
    const score = (title:string) => contestPresentation({...opportunity,title,interestSimilarities:{[interest]:0.61}},
      makeProfile({interests:[interest],jobInterests:[]})).fit?.percent;
    expect(score(title)).toBe(50);
    expect(score("일반 모집")).toBe(29);
  }
});

it("keeps behavior below semantic ceiling and respects age", () => {
  const item = {...opportunity,behaviorAdjustments:{영상:6}};
  expect(contestPresentation(item,profile).fit?.percent).toBe(66);
  expect(contestPresentation({...item,title:"기회",interestSimilarities:{영상:.99}},profile).fit?.percent).toBe(79);
  const user = {...online, accountProfile: {...online.accountProfile, eligibility_facts: {age_band: "AGE_25_29" as const}}};
  expect(contestPresentation({...item,description:"지원 연령: 만 24세 이하"},user).fit).toBeUndefined();
});

it("explains related bonus and respects negative feedback",()=>{
 const item={...opportunity,relatedSimilarity:.92};
 expect(contestPresentation(item,profile).fit).toMatchObject({percent:66,explanation:expect.stringContaining("저장 공고")});
 expect(contestPresentation({...item,behaviorAdjustments:{영상:-4}},profile).fit?.percent).toBe(56);
});
