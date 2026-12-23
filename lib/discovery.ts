// Offline category snapshot for servers that have not yet populated discovery fields.
import type { ActivityDTO } from "./api/crawlingClient";
export const catalog = [
  {
    "code": "CONTEST",
    "label": "공모전·대회",
    "sub_categories": [
      {
        "code": "CONTEST_IDEA",
        "label": "아이디어·기획",
        "pattern": "아이디어|아이디어톤|기획|마케팅|전략|네이밍|명칭공모"
      },
      {
        "code": "CONTEST_AI_SOFTWARE",
        "label": "AI·SW·개발",
        "pattern": "해커톤|메이커톤|인공지능|개발|알고리즘|소프트웨어|데이터분석|(?<![a-z])(ai|sw)(?![a-z])"
      },
      {
        "code": "CONTEST_RESEARCH",
        "label": "논문·학술·연구",
        "pattern": "논문|학술|연구"
      },
      {
        "code": "CONTEST_DESIGN",
        "label": "디자인·콘텐츠·영상",
        "pattern": "디자인|콘텐츠|영상|필름메이커|브랜딩|웹툰|포스터|ucc|사진|숏폼|캐릭터|쇼츠|미술|그림|미디어|일러스트|시나리오|단편영화|영상제|카드뉴스|만화|애니메이션|로고|캘리그라피|작품공모|릴스|표어|슬로건"
      },
      {
        "code": "CONTEST_SPORTS",
        "label": "스포츠·체육 대회",
        "pattern": "(?:스포츠|체육|축구|풋살|농구|야구|배드민턴|테니스|태권도|수영)(?:경기|대회|리그|선수권|경진)|마라톤대회|체육대회"
      },
      {
        "code": "CONTEST_ARTS",
        "label": "예술·공연·음악",
        "pattern": "콩쿠르|콩쿨|국악|무용|버스킹|오디션|공연팀|음악경연|가요제|안무공모|작곡공모|미술대전"
      },
      {
        "code": "CONTEST_WRITING",
        "label": "문학·글쓰기",
        "pattern": "수기공모|수기전|글쓰기|에세이|문학상|동화공모|백일장|시창작공모|소설공모"
      },
      {
        "code": "CONTEST_STARTUP",
        "label": "창업·사업계획",
        "pattern": "창업|사업계획|비즈니스모델"
      },
      {
        "code": "CONTEST_SOCIAL_POLICY",
        "label": "사회문제·정책제안",
        "pattern": "사회문제|지역사회|사회혁신|정책|공공데이터"
      }
    ]
  },
  {
    "code": "ACTIVITY",
    "label": "대외활동·경험",
    "sub_categories": [
      {
        "code": "ACTIVITY_SUPPORTERS",
        "label": "서포터즈·홍보대사",
        "pattern": "서포터[즈스]|홍보대사|[앰엠]버서더"
      },
      {
        "code": "ACTIVITY_REVIEW",
        "label": "체험단·리뷰어",
        "pattern": "체험단|리뷰어|리뷰단"
      },
      {
        "code": "ACTIVITY_EVENT",
        "label": "행사·포럼·컨퍼런스",
        "pattern": "컨퍼런스|콘퍼런스|포럼|페스타|축제|토론회|심포지엄|페스티벌|웨비나|세미나|박람회|토크콘서트|컨벤션|엑스포|워크숍|워크샵"
      },
      {
        "code": "ACTIVITY_LECTURE",
        "label": "강연·특강·클래스",
        "pattern": "특강|강연|강의|원데이클래스|마스터클래스|오픈클래스"
      },
      {
        "code": "ACTIVITY_PANEL",
        "label": "기획단·참여단·모니터링단",
        "pattern": "기획단|참여단|모니터링단|모니터단|자문단|심사단|평가단|참여위원"
      },
      {
        "code": "ACTIVITY_GROWTH",
        "label": "자기계발·교류",
        "pattern": "자기계발|자기개발|진로탐색캠프|청년교류"
      },
      {
        "code": "ACTIVITY_MEDIA",
        "label": "기자단·콘텐츠 제작",
        "pattern": "기자단|제작단|크리에이터|콘텐츠제작"
      },
      {
        "code": "ACTIVITY_VOLUNTEER",
        "label": "봉사활동·사회공헌",
        "pattern": "봉사|사회공헌"
      },
      {
        "code": "ACTIVITY_MENTORING",
        "label": "멘토링·네트워킹",
        "pattern": "멘토|멘티|네트워킹"
      },
      {
        "code": "ACTIVITY_CLUB",
        "label": "동아리·커뮤니티",
        "pattern": "동아리|커뮤니티|스터디|학회"
      },
      {
        "code": "ACTIVITY_GLOBAL",
        "label": "해외교류·글로벌",
        "pattern": "해외|국제교류|글로벌"
      }
    ]
  },
  {
    "code": "EDUCATION",
    "label": "교육·역량개발",
    "sub_categories": [
      {
        "code": "EDUCATION_TECH",
        "label": "AI·SW·데이터",
        "pattern": "인공지능|데이터|소프트웨어|클라우드|파이썬|정보보안|사이버보안|풀스택|백엔드|프론트엔드|머신러닝|딥러닝|개발|코딩|(?<![a-z])(ai|sw)(?![a-z])"
      },
      {
        "code": "EDUCATION_JOB",
        "label": "직무 전문교육",
        "pattern": "직무|마케팅|금융|디자인|전문가양성과정|영상편집"
      },
      {
        "code": "EDUCATION_BOOTCAMP",
        "label": "부트캠프·집중교육",
        "pattern": "부트캠프|집중교육|국비교육"
      },
      {
        "code": "EDUCATION_PRACTICE",
        "label": "취업·실무교육",
        "pattern": "취업|실무|포트폴리오|실습"
      },
      {
        "code": "EDUCATION_EXAM",
        "label": "자격증·시험",
        "pattern": "자격증|시험대비|자격시험|국가자격|과정평가형"
      },
      {
        "code": "EDUCATION_LANGUAGE",
        "label": "해외연수·어학",
        "pattern": "해외연수|어학|외국어"
      }
    ]
  },
  {
    "code": "JOB",
    "label": "취업·채용",
    "sub_categories": [
      {
        "code": "JOB_RECRUIT",
        "label": "신입·일반채용",
        "pattern": "신입|경력무관|공채|수시채용|정규직|계약직|정기채용"
      },
      {
        "code": "JOB_INTERN",
        "label": "인턴십·현장실습",
        "pattern": "인턴|현장실습"
      },
      {
        "code": "JOB_TRAINING",
        "label": "채용연계형 교육",
        "pattern": "채용(연계|조건).*?(교육|과정|부트캠프|훈련)"
      },
      {
        "code": "JOB_VISIT",
        "label": "기업탐방·직무체험",
        "pattern": "기업탐방|기업견학|직무체험|일경험"
      },
      {
        "code": "JOB_FAIR",
        "label": "취업박람회·설명회",
        "pattern": "(취업|채용|기업|일자리)(박람회|설명회|페스타)|(?:잡(?:\\(job\\))?|job)페스타"
      },
      {
        "code": "JOB_COUNSELING",
        "label": "취업컨설팅·멘토링",
        "pattern": "취업컨설팅|커리어멘토링|모의면접|자소서첨삭|자기소개서첨삭"
      }
    ]
  },
  {
    "code": "POLICY",
    "label": "정책·지원사업",
    "sub_categories": [
      {
        "code": "POLICY_WELFARE",
        "label": "청년복지·생활지원",
        "pattern": "청년(?:복지|문화복지|문화지원|생활지원|생활비)"
      },
      {
        "code": "POLICY_GENERAL",
        "label": "일반복지·생활지원",
        "pattern": "복지(?!재단|부장관)|문화지원|생활지원|장제급여|장애인개인예산|정착금지원"
      },
      {
        "code": "POLICY_FAMILY",
        "label": "돌봄·가족지원",
        "pattern": "돌봄|출산|육아|양육|보육|한부모"
      },
      {
        "code": "POLICY_PARTICIPATION",
        "label": "정책참여·위원회",
        "pattern": "정책(?:조정)?위원회|정책네트워크|참여위원회|청년참여기구"
      },
      {
        "code": "POLICY_SCHOLARSHIP",
        "label": "장학금·교육비",
        "pattern": "장학|학업지원금|학비보조|교육비|등록금|평생교육이용권"
      },
      {
        "code": "POLICY_FINANCE",
        "label": "생활비·금융지원",
        "pattern": "수당|생활비|금융|대출|자산형성|저축|채무조정|대부사업"
      },
      {
        "code": "POLICY_HOUSING",
        "label": "주거·교통지원",
        "pattern": "주거|주택|청약|월세|전세|교통|기숙사"
      },
      {
        "code": "POLICY_EMPLOYMENT",
        "label": "취업·직업훈련",
        "pattern": "취업|구직|직업훈련|일자리|고용지원|지원고용"
      },
      {
        "code": "POLICY_CULTURE",
        "label": "문화·예술·여가 지원",
        "pattern": "문화(?:예술|활동|생활|누리|이용|향유|비지원|패스)|예술(?:인|활동|지원|창작)|여가지원|스포츠강좌|체육활동|공연관람"
      },
      {
        "code": "POLICY_SPACE",
        "label": "청년공간·센터",
        "pattern": "청년(?:활동|문화|복합|지원)?(?:센터|공간|카페|라운지|허브|마루)(?:운영|조성|설치|이용|개소|대관|활성화|$)"
      },
      {
        "code": "POLICY_HEALTH",
        "label": "건강·심리지원",
        "pattern": "건강|심리|자살예방|의료지원|의료비|의료급여|수술지원|장기요양|질환예방|치료비|진료비"
      }
    ]
  },
  {
    "code": "STARTUP",
    "label": "창업·연구개발",
    "sub_categories": [
      {
        "code": "STARTUP_TRAINING",
        "label": "창업교육·창업경험",
        "pattern": "창업(?:교육|체험|캠프|아카데미|실습|경험|기획프로그램)"
      },
      {
        "code": "STARTUP_EARLY",
        "label": "예비창업·초기창업",
        "pattern": "(예비|초기)창업"
      },
      {
        "code": "STARTUP_BUSINESS",
        "label": "창업 사업화",
        "pattern": "사업화|시제품|판로"
      },
      {
        "code": "STARTUP_RD",
        "label": "R&D·기술개발",
        "pattern": "r&d|기술개발|연구개발"
      },
      {
        "code": "STARTUP_INVEST",
        "label": "투자·액셀러레이팅",
        "pattern": "투자|[액엑]셀러레이팅|데모데이"
      },
      {
        "code": "STARTUP_RESEARCH",
        "label": "산학협력·연구과제",
        "pattern": "산학협력|연구과제|공동연구"
      },
      {
        "code": "STARTUP_SUPPORT",
        "label": "창업지원·기업육성",
        "pattern": "창업(?:지원(?!센터|기관|단)|활성화|육성|보육센터운영)|(?:스타트업|창업기업|창업가|창업자|벤처기업)(?:모집|지원|육성|발굴|성장)"
      },
      {
        "code": "STARTUP_SPACE",
        "label": "창업공간·멘토링",
        "pattern": "입주|창업공간|멘토링|컨설팅"
      }
    ]
  }
];

export const legacyMain: Record<string,string> = {
 contest:"CONTEST", activity:"ACTIVITY", job:"JOB", internship:"JOB",
 "government-policy":"POLICY", "youth-policy":"POLICY", housing:"POLICY",
 scholarship:"POLICY", "startup-support":"STARTUP",
};
const rules = catalog.flatMap(group => group.sub_categories.map(sub => ({...sub, test:new RegExp(sub.pattern,"i")})));
export function discoveryFields(item: ActivityDTO) {
 if (item.main_category) return { mainCategory:item.main_category, subCategories:item.sub_categories ?? [] };
 const text=(item.title ?? "").replace(/\s+/g,"");
 let main=legacyMain[item.category] ?? "POLICY";
 if(main==="ACTIVITY"){
  if(/공모전|경진대회|해커톤|아이디어톤|콩쿠르|콩쿨|공개오디션/.test(text)) main="CONTEST";
  else if(!/서포터|홍보대사|체험단|리뷰어|기자단|봉사단|동아리/.test(text)){
   if(/장학금|장학생|학업지원금|학비보조/.test(text)) main="POLICY";
   else if(rules.some(r=>r.code.startsWith("JOB_") && r.test.test(text))) main="JOB";
   else if(/창업|사업화|산학협력|연구과제|기술개발|연구개발|r&d/i.test(text)) main="STARTUP";
   else if(/특강|강연|기획단|참여단|모니터링단/.test(text)) main="ACTIVITY";
   else if(/국가자격|과정평가형|교육|부트캠프|연수|아카데미|강좌|전문가양성과정/.test(text)) main="EDUCATION";
  }
 } else if(main==="POLICY" && /창업|사업화|산학협력|연구과제|기술개발|연구개발|r&d/i.test(text)) main="STARTUP";
 const hint:Record<string,string>={housing:"주택",scholarship:"장학금",internship:"인턴"};
 const input=[text,item.title,hint[item.category]].join(" ");
 const staff=/스태프|스탭|운영요원|행사요원/.test(text);
 const codes=rules.filter(r=>r.code.startsWith(main+"_") && r.test.test(input) && !(staff && r.code==="ACTIVITY_EVENT")).map(r=>r.code);
 return {mainCategory:main,subCategories:codes.filter(c=>c!=="POLICY_GENERAL" || !codes.includes("POLICY_WELFARE"))};
}

export function discoveryLabel(item:{mainCategory?:string;subCategories?:string[]}) {
 const group=catalog.find(g=>g.code===item.mainCategory);
 if(!group) return undefined;
 return [group.label,...group.sub_categories.filter(s=>item.subCategories?.includes(s.code)).map(s=>s.label)].join(" · ");
}
