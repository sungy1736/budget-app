// 가맹점 이름으로 분류를 추측한다. 사용자가 정해 둔 규칙(가맹점 → 분류)이 항상 먼저이고,
// 없으면 아래의 흔한 이름 규칙을 쓴다. 추측일 뿐이라 미리보기에서 고칠 수 있다.

// 위에서부터 먼저 맞는 것을 쓴다(예: '쿠팡이츠'는 '쿠팡'보다 앞에 둔다).
const KEYWORD_LABELS: { label: string; pattern: RegExp }[] = [
  { label: "배달", pattern: /쿠팡이츠|배달의민족|배민|요기요|땡겨요/ },
  { label: "구독", pattern: /멤버십|구독|넷플릭스|NETFLIX|유튜브|YOUTUBE|스포티파이|월정액|ANTHROPIC|CLAUDE|OPENAI|CHATGPT/i },
  { label: "카페", pattern: /스타벅스|카페|커피|이디야|투썸|메가MGC|컴포즈/i },
  { label: "교통", pattern: /택시|버스|지하철|티머니|T-?MONEY|코레일|KTX|SRT|주유|GS칼텍스|SK에너지|S-?OIL|주차|하이패스/i },
  { label: "편의점", pattern: /GS25|CU\b|세븐일레븐|이마트24|편의점/i },
  { label: "마트", pattern: /이마트|홈플러스|롯데마트|코스트코|마트/ },
  { label: "의료", pattern: /병원|의원|약국|치과|한의원/ },
  { label: "통신", pattern: /SKT|KT\b|LG ?U\+|통신/i },
  { label: "보험", pattern: /보험|화재|생명|손해/ },
  { label: "쇼핑", pattern: /쿠팡|11번가|G마켓|옥션|SSG|무신사|네이버페이|NAVERPAY|올리브영/i },
];

/** 연회비·수수료처럼 가맹점이 아니라 구분으로 알 수 있는 항목 */
const FEE_KIND_PATTERN = /연회비|수수료/;

/** 가맹점 이름과 카드사 구분으로 분류를 추측한다. 모르면 빈 문자열(미분류). */
export function suggestLabel(
  merchant: string,
  kind: string,
  rules: ReadonlyMap<string, string>,
): string {
  const learned = rules.get(merchant);
  if (learned) return learned;
  if (FEE_KIND_PATTERN.test(kind)) return "수수료";
  return KEYWORD_LABELS.find((item) => item.pattern.test(merchant))?.label ?? "";
}
