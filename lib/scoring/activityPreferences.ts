import { regionLabels } from "../account/profile";
import type { Opportunity, RegionCode } from "../types";

export function mappedRegions(codes: string[] = []): RegionCode[] {
  return [...new Set(codes.flatMap(code =>
    Object.hasOwn(regionLabels, code) ? [regionLabels[code] as RegionCode] : []
  ))];
}

const provinces: Record<string, string> = {
  충청북도: "충북", 충청남도: "충남", 전라북도: "전북", 전북특별자치도: "전북",
  전라남도: "전남", 경상북도: "경북", 경상남도: "경남",
};
const provinceNames = Object.values(regionLabels);
const placePattern = /(?:^|[\s(/,·])((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북|충청남|전라북|전라남|경상북|경상남)(?:특별자치도|특별자치시|특별시|광역시|전체|도|시)?)(?=$|[\s),·/])/g;

function places(value: string): string[] {
  if (/전국|지역\s*제한\s*없|미정|추후|협의|해외|무관/.test(value)) return ["전국"];
  const labels = new Set<string>();
  for (const m of value.matchAll(placePattern)) {
    // 광주시 is also a city in Gyeonggi, not necessarily Gwangju Metropolitan City.
    if (m[1] === "광주시") continue;
    const label = provinces[m[1]] ?? m[1].slice(0, 2);
    if (provinceNames.includes(label)) labels.add(label);
  }
  return [...labels];
}

type Mode = "ONLINE" | "OFFLINE" | "HYBRID";
function explicitMode(value: string): Mode | undefined {
  if (/신청|접수|서류|면접|예선|본선|결선|선택|택\s*1|또는|미정|협의|필요\s*시|예정|제외|불가|아님|온라인몰|온라인\s*판매/.test(value)) return;
  if (/온\s*[·ㆍ/+\-]?\s*오프라인|하이브리드|혼합형/.test(value)) return "HYBRID";
  const online = /온라인|비대면|재택|화상|zoom/i.test(value);
  const offline = /오프라인|(?<!비)대면/.test(value);
  if (online && offline) return /병행|혼합|격주|교차|[+&]/.test(value) ? "HYBRID" : undefined;
  if (/중심|주로/.test(value)) return;
  return online ? "ONLINE" : offline ? "OFFLINE" : undefined;
}

export function activityPreferences(o: Opportunity) {
  const storedMode = o.collectedContent?.activityMode;
  const storedRegions = o.collectedContent?.activityRegions;
  if (storedMode === "ONLINE") return {mode: storedMode, regions: []};
  if (storedMode && storedRegions?.length) {
    return {mode: storedMode, regions: storedRegions.includes("전국") ? [] : storedRegions};
  }
  const modes = new Set<Mode>();
  const locations: string[][] = [];
  const addPlace = (value: string) => {
    const labels = places(value);
    if (labels.length) locations.push(labels);
  };
  for (const fact of o.collectedContent?.facts ?? []) {
    if (["location", "regions", "region"].includes(fact.key)) addPlace(fact.value);
  }
  for (const line of o.description.split(/\r?\n/)) {
    const match = /^[^\p{L}\p{N}]*([^:：]{1,18})[:：]\s*(.+)$/u.exec(line.trim());
    if (!match) {
      const whole = /^[^\p{L}\p{N}]*(?:전체\s*|모든\s*)?(?:활동|교육|강의|수업|근무|과정)(?:은|는|을|를)?\s*(?:100%|전면|모두)\s*(.*)$/u.exec(line.trim());
      const mode = whole && explicitMode(whole[1]);
      if (mode) modes.add(mode);
      continue;
    }
    const key = match[1].replace(/\s/g, "");
    const value = match[2];
    const venue = /^(?:전체)?(?:(?:활동|진행|수업|교육|강의|학습|행사|근무|모임|개최)(?:지역|장소)|근무지|장소)$/.test(key);
    const format = /^(?:전체)?(?:활동|진행|수업|교육|강의|학습|근무|운영|참여|세미나진행)(?:방식|형태|방법)$/.test(key);
    if (!venue && !format) continue;
    if (/본선|결선|면접|시상|심사|설명회|접수|신청/.test(value)) continue;
    const mode = explicitMode(value);
    if (mode) modes.add(mode);
    if (venue || (format && mode === "OFFLINE")) addPlace(value);
  }
  const mode = storedMode ?? (modes.size === 1 ? [...modes][0] : undefined);
  if (storedRegions?.length) {
    return { mode, regions: mode === "ONLINE" || storedRegions.includes("전국") ? [] : storedRegions };
  }
  // Prefer a specific venue over a broad source label. Never infer a venue from the organizer.
  const specific = locations.filter(row => !row.includes("전국"));
  const regions = specific[0] ?? locations[0] ?? o.region ?? [];
  const conflict = specific.some(row => row.length !== regions.length || !row.every(r => regions.includes(r)));
  return { mode, regions: mode === "ONLINE" || conflict || regions.includes("전국") ? [] : regions };
}
