# 글꼴: G마켓 산스 (Gmarket Sans)

- 이 폴더의 `GmarketSans-Medium.woff2`, `GmarketSans-Bold.woff2`는 G마켓이 배포하는 **G마켓 산스** Medium·Bold 굵기입니다.
- 라이선스: SIL Open Font License 1.1(영리·비영리 사용, 웹 임베딩 가능, 글꼴 파일 자체의 판매 금지). 사용 조건은 변경될 수 있으니 배포처의 최신 안내를 확인하세요.
- 원본(OTF 기반 WOFF, 굵기별 약 600KB)에서 다음 두 가지를 했습니다.
  1. 한글 완성형 11,172자 중 KS X 1001의 2,350자와 한글 외 모든 글자(영문·숫자·기호 등)만 남기는 부분 집합으로 줄였습니다(파일당 약 190KB).
  2. WOFF2로 변환했습니다.
- 부분 집합에 없는 아주 드문 한글은 `layout.tsx`의 fallback 글꼴(Apple SD Gothic Neo, Malgun Gothic 등)로 표시됩니다.
- 이 글꼴에는 폭이 같은 숫자(tabular figures)가 없어 숫자 폭이 글자마다 조금씩 다릅니다. 금액은 오른쪽 정렬로 끝을 맞춥니다.
