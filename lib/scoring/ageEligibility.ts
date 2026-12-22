import type { ActivityDTO } from "../api/crawlingClient";
import type { Opportunity, UserProfile } from "../types";

const bands: Record<string, [number, number]> = {
  UNDER_19: [0, 18], AGE_19_24: [19, 24], AGE_25_29: [25, 29],
  AGE_30_34: [30, 34], AGE_35_39: [35, 39], OVER_39: [40, Infinity],
};

const exceptions = /예외|면제|별도 기준|기준일|출생자|군\s*복무|병역|(?:연령|나이|상한).{0,12}연장/;
const validAge = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 120;

// Only mandatory age groups can exclude a user. A non-age OR branch might qualify.
export function structuredAge(activity: ActivityDTO): Opportunity["ageRule"] {
  const rule = activity.eligibility_rule;
  const confidence = activity.eligibility_confidence;
  if (!rule || !Array.isArray(rule.groups) || typeof confidence !== "number" ||
      !Number.isFinite(confidence) || confidence < 0.75 || confidence > 1) return;
  const groups = rule.groups.filter(g => g.conditions?.some(c => c.field === "age"));
  if (!groups.length) return;
  const uncertain = { review: true } as const;
  if (rule.manual_checks?.some(s => /연령|나이|군\s*복무|병역|출생|만\s*\d+세/.test(s))) return uncertain;
  // 121 represents all ages above the largest supported numeric boundary.
  let allowed = Array.from({ length: 122 }, (_, i) => i);
  const labels: string[] = [];
  for (const { conditions } of groups) {
    const ranges: [number, number][] = [];
    for (const c of conditions) {
      if (c.field !== "age" || c.negate !== false || exceptions.test(c.evidence ?? "") ||
          !Array.isArray(c.value)) return uncertain;
      const [a, b] = c.value;
      if (c.operator === "BETWEEN" && c.value.length === 2 &&
          (a === null || validAge(a)) && (b === null || validAge(b)) &&
          !(a === null && b === null) && (a ?? 0) <= (b ?? 121)) {
        ranges.push([a ?? 0, b ?? 121]);
      } else if ((c.operator === "IN" || (c.operator === "EQ" && c.value.length === 1)) &&
          c.value.length && c.value.every(validAge)) {
        for (const n of c.value) ranges.push([n, n]);
      } else return uncertain;
    }
    allowed = allowed.filter(n => ranges.some(([lo, hi]) => lo <= n && n <= hi));
    labels.push(ranges.map(([lo, hi]) => hi === 121 ? lo + "세 이상" :
      lo === hi ? lo + "세" : lo + "~" + hi + "세").join(" 또는 "));
  }
  if (!allowed.length) return uncertain;
  return { review: false, allowed, label: labels.join(" 및 ") };
}

export function ageEligibility(text: string, profile: UserProfile | null, structured?: Opportunity["ageRule"]): { failed: boolean; reason: string } | undefined {
  const band = bands[profile?.accountProfile?.eligibility_facts.age_band ?? ""];
  if (structured) {
    if (structured.review || exceptions.test(text)) return { failed: false, reason: "나이 확인 필요" };
    const overlap = band ? structured.allowed.filter(n => band[0] <= n && n <= band[1]).length : 0;
    const failed = !!band && !overlap;
    const written = ageEligibility(text, profile);
    if (written && written.failed !== failed) return { failed: false, reason: "나이 확인 필요" };
    const covered = band && overlap === Math.min(121, band[1]) - band[0] + 1;
    const label = failed ? "연령 조건 미충족" : covered ? "연령 조건 충족" : "나이 확인 필요";
    return { failed, reason: label + " · " + structured.label };
  }
  const lines = text.split(/\r?\n/).map(line => line.trim());
  const rules = lines.filter(line => /^(지원 연령|신청 연령|지원 자격|신청 자격|참가 자격|연령 제한)\s*[:：]/.test(line));
  if (rules.length !== 1 || /예외|면제|연장|별도 기준|기준일|출생자/.test(text)) return;
  const rule = rules[0].split(/[:：]/)[1].trim();
  const range = /^만\s*(\d{1,2})\s*세?\s*[~～–-]\s*(?:만\s*)?(\d{1,2})\s*세$/.exec(rule);
  const limit = /^만\s*(\d{1,2})\s*세\s*(이상|이하|미만|초과)$/.exec(rule);
  if (!range && !limit) return;
  let min = 0, max = Infinity;
  if (range) [min, max] = [Number(range[1]), Number(range[2])];
  if (limit) {
    const n = Number(limit[1]);
    if (limit[2] === "이상" || limit[2] === "초과") min = n + Number(limit[2] === "초과");
    else max = n - Number(limit[2] === "미만");
  }
  if (min > max) return;
  const failed = !!band && (band[1] < min || band[0] > max);
  const label = failed ? "연령 조건 미충족" : band && band[0] >= min && band[1] <= max ? "연령 조건 충족" : "나이 확인 필요";
  return { failed, reason: label + " · " + rule };
}
