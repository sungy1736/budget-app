# 글꼴: Pretendard

- 이 폴더의 `Pretendard-Regular/Medium/SemiBold/Bold.woff2`는 길형진(orioncactus)이 배포하는 **Pretendard** v1.3.9(npm `pretendard` 패키지) 400·500·600·700 굵기입니다.
- 라이선스: SIL Open Font License 1.1(영리·비영리 사용, 웹 임베딩 가능, 글꼴 파일 자체의 판매 금지). Pretendard는 Inter와 Source Han Sans 등을 바탕으로 만들어졌습니다.
- 원본 WOFF2(굵기별 약 770KB)에서 다음을 했습니다.
  1. 한글 완성형 11,172자 중 KS X 1001의 2,350자와, 라틴·구두점·기호·호환 자모·전각 문자만 남기는 부분 집합으로 줄였습니다(파일당 약 230KB). 일본어 가나·한자·그리스·키릴·이모지 등은 뺐습니다.
  2. 숫자 폭을 맞추는 `tnum` 등 글꼴 기능과 공백 글리프는 그대로 남아 있습니다(`tabular-nums` 클래스가 동작).
- 부분 집합에 없는 아주 드문 한글은 `layout.tsx`의 fallback 글꼴(Apple SD Gothic Neo, Malgun Gothic 등)로 표시됩니다.
- 이전에 쓰던 G마켓 산스는 공백 글리프가 없어 별도 공백 글꼴을 두었으나, Pretendard에는 공백이 있어 필요 없습니다.
