import { ageEligibility } from "./ageEligibility";
import { contestFit, selectedInterests } from "./contestFit";
import type { Opportunity, UserProfile } from "../types";

// Only positive subject sections supply body evidence. Other headings terminate a section.
const subject = /^(?:공모|모집|응모|참가|경진|대회|활동|채용|지원)\s*(?:분야|주제|부문|직무)\s*[:：]?\s*(.*)$/;
const restricted = /금지|불가|제외|제한|유의|문의|제출\s*(?:방법|형식)/;
// Optional tools, supporting materials and prohibited submissions are not core tasks.
function subjectIndex(text: string, key: string) {
  if (key === "개발") return softwareDevelopmentAt(text);
  if (/^[a-z]+$/i.test(key)) return new RegExp("(?<![a-z0-9])"+key+"(?![a-z0-9])","i").exec(text)?.index;
  const lower = text.toLowerCase();
  if (!key) return;
  for (let i = lower.indexOf(key); i >= 0; i = lower.indexOf(key, i + 1)) {
    if (key.startsWith("영상") && /[운경]$/.test(lower.slice(0,i))) continue;
    if (key === "환경" && /(?:축제장|변화하는)\s*$/.test(lower.slice(0,i))) continue;
    if (key === "환경" && /(?:개발|근무|업무|가정|보행|교육|학습|실행|작업|유해)\s*$/.test(lower.slice(0,i))) continue;
    return i;
  }
}

function incidental(quote: string, at: number, length: number) {
  const after = quote.slice(at + length).split(/[.!?。\n]/, 1)[0].slice(0, 65);
  return /자격\s*미달|받지\s*않|이용하지\s*않|사용하지\s*않|순수\s*창작물이어야|계약이?\s*없어야/.test(after)
    || /(?:제출|사용|활용|참여|출품|응모|인정|허용|접수|제작).{0,12}(?:할\s*수\s*없|수\s*없|하지\s*(?:않|마)|안\s*됨|금지|불가|제외)/.test(after)
    || /^(?:을|를|의|로|으로)?\s*(?:사용|활용|이용|첨부|제출|제작)?\s*(?:적극\s*)?(?:사용|활용|첨부)?\s*(?:가능|허용|권장|선택\s*사항|참고|예시)/.test(after)
    || /(?:예시|참고\s*자료|보조\s*자료)\s*[:：]?\s*$/.test(quote.slice(0, at));
}

const groups = [
  ["영상", "영상 제작", "숏폼", "UCC"], ["개발", "IT개발", "코딩", "해커톤", "앱 개발", "웹 개발", "소프트웨어 개발", "프로그래밍", "백엔드", "프론트엔드", "풀스택", "풀 스택", "backend", "frontend", "fullstack"],
  ["창업", "스타트업"], ["인공지능", "AI"], ["디자인", "디자이너"],
];

const relatedTopics: Record<string, string[]> = {
  개발: ["인공지능", "데이터 분석", "정보보안"],
  인공지능: ["데이터 분석", "머신러닝"],
  영상: ["영화", "애니메이션", "미디어 콘텐츠"],
  디자인: ["시각예술", "일러스트", "브랜딩"],
  창업: ["사업화", "비즈니스 모델"],
};

// Generic development includes business, land and career development.
function softwareDevelopmentAt(text: string) {
  const pattern = /(?:소프트웨어|서비스|플랫폼|게임|모바일|앱|웹|서버|클라이언트|임베디드|온디바이스|에이전트|인공지능|(?<![a-z])(?:ai|sw|it|api))\s*[·/ㆍ-]?\s*개발|개발(?:자|톤)/gi;
  for (const match of text.matchAll(pattern)) {
    const at = match.index + match[0].lastIndexOf("개발");
    if (!/(사업|영업|메뉴|부동산|도시|인력|경력|자기|제품|토지)\s*$/.test(text.slice(0, at))) return at;
  }
}

export function contestMatches(opp: Opportunity, profile: UserProfile | null) {
  const interests = selectedInterests(profile);
  if (!interests.length) return [];
  type Tier = "핵심 과제" | "선택 부문" | "제목 일치" | "연관 분야";
  const points = { "핵심 과제": 86, "선택 부문": 80, "제목 일치": 60, "연관 분야": 30 } as const;
  const evidence: {quote: string; tier?: Tier; task: boolean}[] = [{quote: opp.title, tier: "제목 일치", task: false}];
  const normalizedTitle = opp.title.replace(/\s+/g, "").toLowerCase();
  let section: "fields" | "task" | undefined;
  for (const line of opp.description.split(/\r?\n/)) {
    const clean = line.trim().replace(/^[●○■□▶◆※#*\s-]+/, "");
    if (clean.length >= 8 && normalizedTitle.includes(clean.replace(/\s+/g, "").toLowerCase())) continue;
    const heading = subject.exec(clean);
    const task = /^(?:수행\s*과제|제출물|주요\s*업무|담당\s*업무|활동\s*내용|공모\s*내용)\s*[:：]?\s*(.*)$/.exec(clean);
    if (task || heading) {
      section = task || /주제|직무/.test(clean.slice(0,8)) ? "task" : "fields";
      const quote = (task ?? heading)![1];
      if (quote) evidence.push({quote, tier: section === "fields" ? "선택 부문" : "핵심 과제", task: true});
    } else {
      if (!clean || /^[●○■□▶◆※#]/.test(line.trim()) || restricted.test(clean) ||
          /^(?:접수|신청|참가 자격|지원 자격|특전|지원 내용|응모 자격|시상|심사|공모 일정|일정|혜택|유의|문의)/.test(clean)) section = undefined;
      if (clean) evidence.push({quote: clean, tier: section === "fields" ? "선택 부문" : section === "task" ? "핵심 과제" : undefined, task: true});
    }
  }
  return interests.flatMap(interest => {
    let best: {interest:string; evidence:string; tier:Tier; points:number} | undefined;
    let titleMatch = false;
    const aliases = groups.find(group => group.some(s => s.toLowerCase() === interest.toLowerCase())) ?? [interest];
    for (const {quote, tier, task} of evidence) {
      if (restricted.test(quote) || /특전|자격\s*미달|지원\s*내용|지원\s*자격|응모\s*자격|가이드|참고자료|특강|멘토링 제공|멘토 특전|경품|혜택|심사위원|우대사항|제출 형식/.test(quote)) continue;
      const related = relatedTopics[aliases[0]]?.find(term => quote.includes(term));
      if (tier && related && !best) best = { interest, evidence: related, tier: "연관 분야", points: 30 };
      for (const alias of aliases) {
        const key = alias.toLowerCase();
        const at = subjectIndex(quote,key);
        if (at == null || at < 0) continue;
        if (aliases[0] === "영상" && /영상\s*제작사|영상\s*분석|자기소개\s*영상|영상\s*(?:또는\s*오디오\s*)?파일|영상(?:이|을)?\s*첨부/.test(quote) && !/영상\s*(?:제작(?!사)|편집)\s*(?:부문|담당|직무)/.test(quote)) continue;
        if (incidental(quote, at, alias.length)) continue;
        if (tier === "제목 일치") titleMatch = true;
        const after = quote.slice(at + alias.length, at + alias.length + 32);
        const deliverable = (alias.endsWith("개발") && after.includes("제출")) || /^(?:을|를|로|으로|을 통해|를 통해)?\s*(?:직접\s*)?(?:제작|구현|설계|분석|개발|창작|공모(?:합니다|한다|\s*$)|작품을 제출)/.test(after) ||
          /^(?:해|하여|해서)\s*(?:앱|서비스|프로토타입|작품|결과물).{0,10}제출/.test(after);
        // A course audience or role name alone is not an assigned deliverable.
        const devRole = aliases[0] === "개발" && !tier &&
          /배우고 싶|취업을? 희망|교육생|양성 과정|개발자|개발직/.test(quote);
        if (devRole) continue;
        const level: Tier | undefined = tier === "제목 일치" ? tier :
          /또는|택\s*1|중\s*선택/.test(quote) ? (tier || deliverable ? "선택 부문" : undefined) :
          tier ?? (task && deliverable ? "핵심 과제" : undefined);
        if (!level) continue;
        const score = points[level] + (level === "핵심 과제" ? (deliverable ? 5 : 0) + (titleMatch ? 5 : 0) : 0);
        if (!best || score > best.points) best = {interest, tier:level, points:score, evidence:quote.slice(Math.max(0,at-15),at+key.length+35)};
      }
    }
    return best ? [best] : [];
  });
}

export function contestPresentation(opportunity: Opportunity, profile: UserProfile | null) {
    const crawled = opportunity.dataOrigin === "crawling";
    const matches = crawled ? contestMatches(opportunity, profile) : [];
    const age = crawled ? ageEligibility(opportunity.description, profile, opportunity.ageRule) : undefined;
    const interestReason = matches.length ? "내 관심사와 일치 · " + matches.map(m => m.interest + " · " + m.tier + " (“" + m.evidence + "”)").join(" · ") : undefined;
    const matchReason = [age?.reason, !age?.failed && interestReason].filter(Boolean).join(" · ") || undefined;
    return { crawled, age, matchCount: age?.failed ? 0 : matches.length, matchReason, fit: crawled && !age?.failed ? contestFit(profile, opportunity, [...matches].sort((a,b) => b.points-a.points)[0]) : undefined };
}
