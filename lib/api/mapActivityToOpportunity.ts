import { mappedRegions } from "../scoring/activityPreferences";
import { structuredAge } from "../scoring/ageEligibility";
import { discoveryFields } from "../discovery";
import { getCollectorSourceLabel } from "./collectorSources";
import type { ActivityDTO } from "./crawlingClient";
import type { CategoryId, Opportunity, OpportunityType, SubCategoryId } from "../types";

/** Maps the backend contract into the legacy local recommendation model.
 * Missing dates and regions remain empty; dataOrigin makes eligibility unknown.
 * Fixed score inputs below are local compatibility defaults, not backend facts.
 */

interface Taxonomy {
  opportunityType: OpportunityType;
  categoryId: CategoryId;
  subCategoryId: SubCategoryId;
  benefitType: Opportunity["benefitType"];
}

export function resolveTaxonomy(activity: Pick<ActivityDTO, "category" | "source">): Taxonomy {
  switch (activity.category) {
    case "contest":
      return { opportunityType: "contest", categoryId: "contest", subCategoryId: "contest", benefitType: "상금" };
    case "activity":
      return {
        opportunityType: "external_activity",
        categoryId: "activity",
        subCategoryId: "activity",
        benefitType: "교육/멘토링",
      };
    case "job":
      return { opportunityType: "job", categoryId: "job", subCategoryId: "job", benefitType: "급여" };
    case "government-policy":
      return activity.source === "youthcenter"
        ? { opportunityType: "youth_policy", categoryId: "government-policy", subCategoryId: "government-policy", benefitType: "지원금" }
        : { opportunityType: "gov_support", categoryId: "government-policy", subCategoryId: "government-policy", benefitType: "지원금" };
    default:
      return { opportunityType: "gov_support", categoryId: "government-policy", subCategoryId: "government-policy", benefitType: "지원금" };
  }
}

const SUMMARY_MAX_LENGTH = 140;

function applicationUrl(value: string | null | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      ? trimmed
      : undefined;
  } catch {
    return undefined;
  }
}

export function mapActivityToOpportunity(activity: ActivityDTO): Opportunity {
  const taxonomy = resolveTaxonomy(activity);
  const isAlwaysOpen = activity.period_status === "always_open";
  const summaryText = activity.summary?.trim() || "요약 정보가 제공되지 않았습니다.";

  return {
    id: activity.id,
    ageRule: structuredAge(activity),
    dataOrigin: "crawling",
    lastSeenAt: activity.last_seen_at,
    periodStatus: activity.period_status,
    rawPeriodText: activity.raw_period_text ?? undefined,
    title: activity.title?.trim() || "(제목 미상)",
    organizer: getCollectorSourceLabel(activity.source),
    opportunityType: taxonomy.opportunityType,
    ...discoveryFields(activity),
    categoryId: taxonomy.categoryId,
    subCategoryId: taxonomy.subCategoryId,
    summary:
      summaryText.length > SUMMARY_MAX_LENGTH ? `${summaryText.slice(0, SUMMARY_MAX_LENGTH)}…` : summaryText,
    description: activity.collected_content?.description?.trim() || summaryText,
    collectedContent: activity.collected_content ? {
      description: activity.collected_content.description?.trim() || undefined,
      facts: activity.collected_content.facts,
      activityRegions: mappedRegions(activity.collected_content.activity_regions),
      activityMode: activity.collected_content.activity_mode ?? undefined,
    } : undefined,
    region: mappedRegions(activity.regions ?? []),
    applyStartDate: activity.period_start ?? "",
    applyEndDate: activity.period_end ?? "",
    isAlwaysOpen,
    benefitType: taxonomy.benefitType,
    // benefitAmount intentionally left undefined ("variable/unknown" is a real, supported state).
    benefitDescription: "상세 혜택 내용은 원문 공고에서 확인해주세요.",
    // dataOrigin=crawling makes missing eligibility an unknown result.
    eligibility: {},
    // PLACEHOLDER — no experience-level signal available.
    requiredExperienceLevel: "무관",
    // PLACEHOLDER — fixed mid-range values so scored crawled items sort roughly in the middle of
    // the pack rather than at either extreme.
    competitionLevel: 3,
    portfolioValue: 3,
    tags: [getCollectorSourceLabel(activity.source)],
    // PLACEHOLDER — team requirement is not crawled.
    teamRequired: false,
    refUrl: activity.detail_url && /^https?:\/\//i.test(activity.detail_url) ? activity.detail_url : undefined,
    applicationUrl: applicationUrl(activity.application_url),
    createdAt: activity.first_collected_at,
  };
}
