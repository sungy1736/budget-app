# 가계부

혼자 쓰는 가계부 웹앱이다. 폰에서는 홈 화면에 추가하면 앱처럼 열린다(PWA).
기능 목록·진행 상황·결정한 내용은 [docs/features.md](docs/features.md)에 있다.

## 화면

| 탭 | 하는 일 |
|---|---|
| 내역 | 수입·지출 입력·수정·삭제, 필터, 날짜별 묶음, 한눈에 보기(남은 생활비·카드값·고정지출) |
| 생활비 | 한 달 생활비에서 실제로 쓴 내역, 남은 금액·하루 사용 가능 금액, 일별·월별 추이 |
| 카드 | 카드사 엑셀(KB국민 .xlsx, 현대 .xls) 업로드, 청구월 기준 집계, 비고(사용자)별 합계 |
| 비상금 | 내역과 따로 두는 장부(시작 금액 + 입금 − 출금, 목표 대비 진행) |
| 설정 | 카테고리, 기간(급여일 기준), 고정지출, 엑셀 내보내기 |

## 기술

- Next.js 16(App Router, Server Actions, Cache Components), React 19, Tailwind CSS 4
- PostgreSQL(`pg`), SQL 마이그레이션은 `db/migrations`
- 로그인: Better Auth + GitHub, `ALLOWED_EMAILS`에 적은 계정만 허용
- 배포: Vercel(함수 지역 sin1) + 관리형 PostgreSQL(Neon)

## 로컬 실행

`.env.local`에 아래 값을 둔다(커밋하지 않는다).

| 이름 | 설명 |
|---|---|
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `BETTER_AUTH_SECRET` | 세션 서명용 임의 문자열 |
| `BETTER_AUTH_URL` | 앱 주소(예: `http://localhost:3000`) |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth 앱 값 |
| `ALLOWED_EMAILS` | 로그인을 허용할 이메일(쉼표로 구분) |

```bash
npm install
npm run db:migrate   # db/migrations를 순서대로 적용(이미 적용한 파일은 건너뜀)
npm run dev          # http://localhost:3000
```

## 스크립트

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run dev:phone` | 같은 네트워크의 폰에서 접속할 수 있게 0.0.0.0으로 개발 서버 실행 |
| `npm run build` / `npm start` | 배포용 빌드와 실행 |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `.env.local`의 DB에 마이그레이션 적용 |
| `npm run db:migrate:neon` | `.env.neon`의 DB(배포용)에 마이그레이션 적용 |
| `npm run db:claim` | 로그인 도입 전에 만든 거래를 가입한 사용자(한 명일 때만)에게 연결 |

## 폴더

- `src/app` — 화면(page.tsx)과 서버 액션(actions.ts), `api/export`(엑셀 내보내기용 JSON)
- `src/components` — 화면 조각
- `src/lib` — DB 조회, 입력 검증(`*-input.ts`), 계산(`*-calc.ts`), 카드사 파서(`card-parsers/`)
- `src/proxy.ts` — 로그인 쿠키가 없으면 로그인 화면으로 보냄(실제 확인은 `requireUser()`)
- `db/migrations` — 스키마 변경 SQL, `scripts` — 마이그레이션·데이터 연결 스크립트

## 알려진 제약

- 카테고리는 사용자별이 아니라 허용된 계정이 함께 쓴다(혼자 쓰는 전제).
- 테스트와 CI는 아직 없다(docs/features.md의 2-6).
