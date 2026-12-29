import {bonus} from "./related";
import { activityPreferences, mappedRegions } from "./activityPreferences";
import type { Opportunity, UserProfile } from "../types";

export interface ContestFit {
  label: "내 선호 일치도" | "분야 일치도" | "확인된 조건 일치도";
  percent: number;
  explanation: string;
}

export function selectedInterests(profile: UserProfile | null) {
  return [...new Set([...(profile?.interests ?? []), ...(profile?.jobInterests ?? [])].map(s => s.trim()).filter(Boolean))];
}

// Expand the dense 0.58–0.62 range without changing scores above 0.65.
// Fixed anchors keep results independent of the current page and other users.
export function similarityPoints(value: number) {
  if (value <= 0.5) return 0;
  if (value <= 0.57) return Math.max(1, Math.round((value - 0.5) * 100));
  if (value <= 0.59) return Math.round(7 + (value - 0.57) * 450);
  if (value <= 0.61) return Math.round(16 + (value - 0.59) * 1100);
  if (value <= 0.63) return Math.round(38 + (value - 0.61) * 600);
  if (value <= 0.65) return Math.round(50 + (value - 0.63) * 250);
  if (value <= 0.70) return Math.round(55 + (value - 0.65) * 200);
  return Math.min(79, Math.round(65 + (value - 0.70) * 100));
}

const topicTerms = new Map([
  ["금융", /금융|재테크|자산\s*관리|주식\s*투자|증권|투자\s*전략|보험\s*상품|경제\s*분석|전산회계/],
  ["환경", /친환경|탄소\s*(?:중립|배출|감축)|기후\s*(?:위기|변화|행동|액션)|생태계|신재생에너지|자원\s*순환|환경\s*(?:보호|보전|문제|정책|교육|재난|캠페인)|지구온난화/],
  ["데이터분석", /데이터\s*(?:분석|전처리|시각화|라벨링)|통계\s*분석|탐색적\s*분석|빅데이터|머신러닝|데이터를.{0,14}분석|\bEDA\b/i],
]);

function topicPoints(interest: string, value: number, opportunity: Opportunity) {
  const points = similarityPoints(value);
  const terms = topicTerms.get(interest.replace(/\s/g, ""));
  if (!terms) return points;
  const subject = terms.test(opportunity.title) || opportunity.description.split(/\r?\n/).some(line =>
    terms.test(line) && !/문의|지원\s*자격|우대|금지|불가|입금|개인정보|특전|제출\s*서류/.test(line)
    && /교육|실습|분석|과제|프로젝트|직무|캠페인|공모|주제|부문|활동|투자|멘토링/.test(line));
  if (subject) return points === 0 ? 0 : Math.min(79, points + Math.min(points, 12));
  return Math.round(points * 0.75);
}

export function contestFit(profile: UserProfile | null, opportunity: Opportunity, best?: {interest: string; tier: string; points: number}): ContestFit | undefined {
  if (!profile) return;
  const interests = selectedInterests(profile);
  const preferences = profile.accountProfile?.preferences;
  const mode = preferences?.activity_mode;
  const regions = preferences?.interest_regions ?? [];
  const checks: { label: string; weight: number; value: number | undefined }[] = [];
  // Pilot scale. Keep explicit evidence as a floor and reserve 80+ for explicit tracks/tasks.
  let field = best;
  for (const interest of interests) {
    const similarity = opportunity.interestSimilarities?.[interest];
    if (typeof similarity !== "number" || !Number.isFinite(similarity) || similarity < -1 || similarity > 1) continue;
    const points = topicPoints(interest, similarity, opportunity);
    if (!field || points > field.points) field = {interest, points, tier: "내용 유사도"};
  }
  const activity = field && field.points > 0 ? opportunity.behaviorAdjustments?.[field.interest] ?? 0 : 0;
  const related=field && field.points>0 && activity>=0?bonus(opportunity.relatedSimilarity??0):0;
  const delta=Math.min(8,activity+related);
  const before = field?.points ?? 0;
  if (field && delta) {
    const ceiling = before >= 80 ? 100 : 79;
    field = {...field, points: Math.max(0, Math.min(ceiling, before + delta))};
  }
  const change = (field?.points ?? 0) - before;
  const factors=[activity>0?"최근 관심 분야 활동":activity<0?"관심 없음 등 최근 활동":"",related && change>Math.min(activity,change)?"저장 공고와 내용 유사":""].filter(Boolean);
  const reason = field && (field.points === 0
    ? "관심 분야와의 내용 유사도가 낮아요."
    : field.interest + " · " + field.tier + " 기준") + (change ? " · " + factors.join(" 및 ") + " " + (change > 0 ? "+" : "") + change + "점(분야)" : "");
  if (interests.length) checks.push({label: "관심 분야", weight: 60, value: field ? field.points / 100 : undefined});

  const preferred = mappedRegions(regions);
  const facts = profile.accountProfile?.eligibility_facts;
  const event = opportunity.categoryId === "contest" || opportunity.categoryId === "activity";
  const available = event ? mappedRegions(facts?.activity_regions) : [];
  const home = event ? mappedRegions(facts?.residence_regions) : [];
  const useRegion = preferred.length + available.length + home.length > 0;
  const useMode = mode && mode !== "NO_PREFERENCE";
  const evidence = useMode || useRegion ? activityPreferences(opportunity) : undefined;
  if (useMode) {
    const resolved = evidence?.mode;
    const raw = resolved && {ONLINE: "온라인", OFFLINE: "오프라인", HYBRID: "온·오프라인 병행"}[resolved];
    const mandatoryFinal = mode === "ONLINE" && opportunity.description.split(/\r?\n/).some(line =>
      /(?:본선|결선).{0,24}(?:현장|오프라인)\s*(?:발표|참석|참가|참여).{0,10}필수/.test(line) &&
      !/아님|아니|선택|면제|불필요|대체 가능/.test(line));
    checks.push({label: mandatoryFinal ? "활동 방식 (본선·결선 현장 참여 필수)" : "활동 방식" + (raw ? " (" + raw + ")" : ""), weight: 25, value: mandatoryFinal ? 0 : resolved ? Number(resolved === mode) : undefined});
  }
  if (useRegion && evidence?.regions.length && !evidence.regions.includes("전국") && evidence.mode !== "ONLINE") {
    const labels = evidence.regions;
    const inPerson = evidence.mode === "OFFLINE" || evidence.mode === "HYBRID";
    const useAvailable = inPerson && available.length > 0 && !available.includes("전국");
    const useHome = inPerson && !available.length && !preferred.length;
    const targets = useAvailable ? available : useHome ? home : preferred;
    // Residence is a weak signal and must not produce a standalone 0% or 100%.
    if (targets.length && !targets.includes("전국") && (!useHome || checks.some(c => c.value !== undefined))) {
      const locationLabel = useAvailable ? "활동 가능 지역" : useHome ? "거주 지역" :
        opportunity.categoryId === "government-policy" ? "정책 지역" :
        opportunity.categoryId === "job" ? "근무 지역" : "활동 지역";
      const weight = useHome ? 8 : 15;
      checks.push({label: locationLabel + " (" + labels.join(" · ") + ")",
        weight: event && evidence.mode === "HYBRID" ? weight / 2 : weight,
        value: Number(targets.some(r => labels.includes(r)))});
    }
  }
  // Missing preferences do not count as mismatches. Never replace a missing field score.
  if (interests.length && !field) return;
  const comparable = checks.filter((c): c is typeof c & {value: number} => c.value !== undefined);
  if (comparable.length >= 2) {
    const weight = comparable.reduce((sum, c) => sum + c.weight, 0);
    return {label: "내 선호 일치도",
      percent: Math.round(100 * comparable.reduce((sum, c) => sum + c.weight * c.value, 0) / weight),
      explanation: (reason ? reason + " · " : "") + comparable.map(c => c.label + " " + Math.round(c.value * 100) + "%").join(" · ")};
  }
  if (field && reason) {
    return {label: "분야 일치도", percent: field.points,
      explanation: reason + (checks.length > 1 ? " · 다른 선호는 종합 점수에 반영할 근거가 부족해요." : "")};
  }
  if (comparable.length) {
    const weight = comparable.reduce((sum, c) => sum + c.weight, 0);
    return {label: "확인된 조건 일치도",
      percent: Math.round(100 * comparable.reduce((sum, c) => sum + c.weight * c.value, 0) / weight),
      explanation: comparable.map(c => c.label + (c.value ? " 일치" : " 불일치")).join(" · ") + " · 확인 가능한 조건만 반영"};
  }
}
