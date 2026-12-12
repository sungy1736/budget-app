<div align="center">

# 💰 가계부

**월급 · 생활비 · 카드값 · 적금 · 투자를 한 화면에서 관리하는 개인 가계부 웹앱**

![Next.js](https://img.shields.io/badge/Next.js_16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

🔗 **데모**: <!-- 데모 주소를 배포한 뒤 여기에 적는다 --> &nbsp;·&nbsp; 📄 **기능 명세·결정 기록**: [docs/features.md](docs/features.md)

</div>

> [!TIP]
> 로그인 없이 **데모로 둘러보기**를 누르면 최근 3개월치 예시 데이터로 모든 화면을 볼 수 있다.
> 직접 쓰려고 만든 앱이며, 폰에서는 홈 화면에 추가하면 앱처럼 열린다(PWA).

<!-- 스크린샷: 데모 화면(홈·카드·저축)을 폰/PC로 찍어 docs/images에 두고 여기에 넣는다. 실제 데이터 화면은 쓰지 않는다. -->

## 📑 목차

1. [💡 왜 만들었나](#-왜-만들었나)
2. [✨ 주요 기능](#-주요-기능)
3. [🧰 기술 스택](#-기술-스택)
4. [📂 프로젝트 구조](#-프로젝트-구조)
5. [🚀 실행 방법](#-실행-방법)
6. [🧠 설계에서 고민한 점](#-설계에서-고민한-점)
7. [🌐 데모 배포](#-데모-배포)
8. [📌 한계와 다음 할 일](#-한계와-다음-할-일)

## 💡 왜 만들었나

가계부 앱을 여러 개 써 봤지만 내 돈 흐름과 맞지 않았다.

| 😣 불편했던 점 | ✅ 이 앱에서는 |
|---|---|
| 한 달이 **1일에 시작하지 않는다** | 월급날(예: 25일)부터 다음 월급 전날까지를 한 달로 설정 |
| 카드값은 쓴 달이 아니라 **청구된 달**에 나간다 | 카드사 명세서를 그대로 올려 청구월 기준으로 집계 |
| 저축·투자도 **지출 흐름 안**에 있다 | 적금 납입·ETF 매수를 입력하면 이번 달 지출과 모은 돈에 함께 반영 |

## ✨ 주요 기능

| 탭 | 하는 일 |
|---|---|
| 🏠 **홈** | 이번 기간 수입·지출·잔액, 카테고리별 지출 상세(접어 두기), 모은 돈, 남은 생활비·카드값·고정지출 |
| 🛒 **생활비** | 한 달 생활비 예산 대비 사용액, 하루 사용 가능 금액, 일별·월별 추이 |
| 💳 **카드** | 카드사 엑셀(KB국민·현대) 업로드 → 청구월 기준 집계, 분류 자동 추천, 쓴 사람(비고)별 합계 |
| 🐷 **저축** | 적금(회차·만기 예상 수령액), 투자(ETF 평단·손익, 달러 상품 환율 효과), 비상금, 월별 적금·투자 합계 |
| ⚙️ **설정** | 카테고리, 월 시작일(급여일), 고정지출, 카드 비고, 엑셀 내보내기 |

> [!NOTE]
> 🔗 적금 납입·투자 매수를 입력하면 **내역에 지출로 자동 기록**되고, 내역에서 금액을 고치거나 지우면 저축 화면에도 그대로 반영된다.

## 🧰 기술 스택

| 영역 | 사용 | 고른 이유 |
|---|---|---|
| ⚛️ 프레임워크 | Next.js 16 (App Router, Server Actions), React 19 | 화면과 서버 로직을 한 저장소에서. 별도 API 서버 없이 폼 → 서버 함수로 바로 저장 |
| 🎨 스타일 | Tailwind CSS 4 | 폰·PC 반응형을 빠르게 맞추기 위해 |
| 🐘 DB | PostgreSQL (`pg`, SQL 직접 작성) | 금액 합계·기간 집계가 많아 SQL이 가장 명확. 스키마는 번호 붙은 SQL 마이그레이션으로 관리 |
| 🔐 로그인 | Better Auth (GitHub OAuth, 데모는 익명 계정) | 세션·OAuth를 직접 만들지 않으면서 DB를 그대로 쓸 수 있어서 |
| 📊 엑셀 | read-excel-file, write-excel-file | 업로드·내보내기를 **브라우저에서** 처리해 서버에 파일이 남지 않게 |
| ☁️ 배포 | Vercel + Neon | 둘 다 무료 플랜 안에서 운영 |

## 📂 프로젝트 구조

### 🔄 요청이 처리되는 흐름

```mermaid
flowchart LR
  U[브라우저 / PWA] -->|페이지 요청| P[Server Component<br/>page.tsx]
  U -->|폼 제출| A[Server Action<br/>actions.ts]
  P --> S[requireUser<br/>로그인 확인]
  A --> S
  S --> L[src/lib<br/>조회 · 검증 · 계산]
  L --> D[(PostgreSQL)]
  A -->|저장 후| R[revalidatePath<br/>화면 갱신]
```

1. 🔐 **로그인 확인**: 모든 페이지와 서버 액션이 맨 앞에서 `requireUser()`를 부른다. `proxy.ts`는 쿠키 유무만 보고 로그인 화면으로 돌려보내는 편의 기능이고, 데이터 보호는 이 확인이 맡는다.
2. 🧪 **입력 검증**: 서버 액션은 화면 밖에서도 호출될 수 있으므로, 브라우저에서 한 검증(`*-input.ts`)을 서버에서 다시 한다. 같은 검증 함수를 양쪽에서 쓴다.
3. 💾 **저장**: 모든 쿼리에 `user_id` 조건을 붙인다. 여러 테이블을 함께 바꾸는 작업은 DB 트랜잭션으로 묶는다.
4. 🧮 **계산**: 금액·기간·이자·손익 계산은 DB나 화면과 분리된 순수 함수(`*-calc.ts`)로 둔다.

### 📁 폴더

```
budget-app/
├─ src/
│  ├─ app/                        화면과 서버 액션 (URL 하나 = 폴더 하나)
│  │  ├─ page.tsx                 홈
│  │  ├─ history/ new/ edit/      전체 내역, 수입·지출 입력·수정
│  │  ├─ living/                  생활비
│  │  ├─ cards/                   카드내역 업로드·집계
│  │  ├─ savings/ invest/ reserve/   저축 탭(적금·투자·비상금)
│  │  ├─ settings/                카테고리·기간·고정지출·카드 비고·내보내기
│  │  ├─ login/                   GitHub 로그인 / 데모로 둘러보기
│  │  └─ api/auth/, api/export/   로그인 처리, 엑셀 내보내기용 JSON
│  ├─ components/                 화면 조각 (입력 폼·카드·표·차트)
│  ├─ lib/                        화면과 분리된 로직
│  │  ├─ *-input.ts               입력 검증 (브라우저·서버 공용)
│  │  ├─ *-calc.ts, period.ts     계산 (순수 함수: 이자·손익·기간·잔액)
│  │  ├─ card-parsers/            카드사 엑셀 해석 (순수 함수)
│  │  ├─ transactions.ts, cards.ts …   DB 조회
│  │  ├─ linked-expense.ts        저축·투자 입력 → 내역 지출 연동
│  │  ├─ auth.ts, session.ts      로그인 설정, 사용자 확인(requireUser)
│  │  └─ demo*.ts                 데모 모드 (임시 계정·예시 데이터·정리)
│  └─ proxy.ts                    로그인 쿠키가 없으면 로그인 화면으로
├─ db/migrations/                 스키마 변경 SQL (001~020, 번호 순서대로 적용)
├─ scripts/migrate.mjs            마이그레이션 실행기 (적용한 파일은 건너뜀)
└─ docs/features.md               기능 명세와 결정 기록
```

> [!TIP]
> 파일 이름 규칙: `*-input.ts`는 검증, `*-calc.ts`는 계산, 접미사 없는 `savings.ts` 같은 파일은 DB 조회다.

### 🗄️ DB

| 묶음 | 테이블 | 설명 |
|---|---|---|
| 🔐 로그인 | `user`, `session`, `account`, `verification` | Better Auth가 쓰는 표 |
| 📒 내역 | `transactions`, `categories` | 모든 수입·지출. 다른 화면의 지출도 결국 여기에 한 줄로 들어온다 |
| 🛒 생활비·기간 | `living_expenses`, `period_settings`, `period_overrides` | 생활비 사용 내역, 월 시작일과 달별 예외 |
| 💳 카드 | `card_transactions`, `card_statement_expenses`, `card_label_rules`, `card_note_options` | 카드 사용 줄, 청구월 카드값 지출 연결, 분류 학습, 비고 선택지 |
| 🔁 고정지출 | `fixed_expenses`, `fixed_expense_postings` | 매달 나가는 돈과 기간별 입력 기록 |
| 🐷 저축 | `savings_accounts`, `savings_payments`, `investments`, `investment_entries`, `reserve_settings`, `reserve_entries` | 적금·투자·비상금. 납입·매수는 `transactions`의 지출을 가리킨다 |

`categories`를 뺀 모든 데이터 표는 `user_id`를 가지며 사용자가 지워지면 함께 지워진다(`ON DELETE CASCADE`).

## 🚀 실행 방법

내 PC에서 **데모 모드**로 띄워 보는 방법이다. GitHub 로그인 설정 없이 예시 데이터로 모든 화면을 볼 수 있다.

### ✅ 준비물

- **Node.js 20.9 이상** (Next.js 16 요구 사항)
- **빈 PostgreSQL** 하나: 로컬에 설치하거나 [Neon](https://neon.tech) 무료 플랜으로 만든다

### 1️⃣ 설치

```bash
git clone https://github.com/sungy1736/budget-app.git
cd budget-app
npm install
```

### 2️⃣ 환경변수

프로젝트 폴더에 `.env.local`을 만든다(`.gitignore`에 있어 커밋되지 않는다).

```bash
DATABASE_URL=postgres://사용자:비밀번호@호스트:5432/DB이름
BETTER_AUTH_SECRET=임의의-긴-문자열
BETTER_AUTH_URL=http://localhost:3000
DEMO_MODE=true
```

| 이름 | 설명 |
|---|---|
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `BETTER_AUTH_SECRET` | 세션 서명용 임의 문자열(32자 이상). 만들기: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `BETTER_AUTH_URL` | 앱 주소 |
| `DEMO_MODE` | `true`면 로그인 화면에 '데모로 둘러보기'가 나온다 |

### 3️⃣ DB 준비

```bash
npm run db:migrate   # db/migrations의 SQL을 번호 순서대로 적용(이미 적용한 파일은 건너뜀)
```

### 4️⃣ 실행

```bash
npm run dev          # http://localhost:3000
```

🎉 로그인 화면에서 **데모로 둘러보기**를 누르면 최근 3개월치 예시 데이터가 채워진 임시 계정으로 들어간다.

### 📜 스크립트

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run dev:phone` | 같은 와이파이의 폰에서 접속할 수 있게 개발 서버 실행 |
| `npm run build` / `npm start` | 배포용 빌드와 실행 |
| `npm run lint` | ESLint |
| `npm run db:migrate` | `.env.local`의 DB에 마이그레이션 적용 |

## 🧠 설계에서 고민한 점

- 🔢 **돈은 정수로 저장한다.** 원화는 원 단위 정수, 달러는 센트, 이율은 0.01% 단위 정수로 저장해 소수 오차를 없앴다.
- 🕘 **날짜는 서울 기준 문자열(`YYYY-MM-DD`)로 다룬다.** 서버(Vercel)와 사용자 시간대가 달라 하루씩 밀리는 문제를 피했다.
- 📅 **'한 달'을 설정할 수 있다.** 기간마다 시작일(급여일)을 정하고, 급여가 당겨지는 달만 예외로 고칠 수 있다. 내역·생활비·카드·차트·내보내기가 모두 같은 기간 계산(`period.ts`)을 쓴다.
- 🔗 **화면 사이 연동은 DB 관계로 보장한다.** 적금 납입·투자 매수는 내역의 지출 한 건을 가리키고(`ON DELETE CASCADE`), 금액·날짜는 그 지출에서 읽는다. 어느 화면에서 고쳐도 값이 하나뿐이라 어긋나지 않는다.
- 🔒 **같은 파일을 두 번 올려도 중복되지 않는다.** 카드 업로드는 사용자별 잠금(`pg_advisory_xact_lock`)과 줄 단위 중복 검사로 동시 요청과 재업로드를 막는다.
- 🧪 **데모와 실제 데이터를 섞지 않는다.** 데모는 별도 DB·배포에서만 켜지고, 방문자마다 임시 계정과 예시 데이터를 새로 만든다. 3일 뒤 자동 삭제되고, 만들 수 있는 수를 시간당으로 제한한다.

## 🌐 데모 배포

로그인 없이 둘러볼 수 있는 **데모 사이트**를 Vercel과 Neon 무료 플랜으로 배포하는 방법이다.

> [!WARNING]
> 데모에는 **데모 전용 빈 DB**를 쓴다. 실제 데이터가 있는 DB에는 `DEMO_MODE`를 켜지 않는다.

### 1️⃣ 데모 전용 DB 만들기 (Neon)

1. [Neon 콘솔](https://console.neon.tech)에서 **새 프로젝트**를 만든다(이름 예: `budget-app-demo`, 지역은 Vercel 함수와 가까운 Singapore).
   - 무료 플랜에서 새 프로젝트를 만들 수 없으면, 기존 프로젝트 안에 **새 데이터베이스와 새 역할(role)**을 만든다.
   - 실제 데이터가 있는 DB에서 **브랜치를 만들지 않는다.** 브랜치는 데이터를 그대로 복사한다.
2. 대시보드의 **Connect**에서 연결 문자열(`postgresql://...`)을 복사한다.

### 2️⃣ 데모 DB에 표 만들기

내 PC의 프로젝트 폴더에서, **새 터미널 창**을 열어 실행한다(PowerShell 기준).

```powershell
$env:DATABASE_URL = "<1에서 복사한 데모 DB 연결 문자열>"
node scripts/migrate.mjs
```

`N개 적용 완료`가 나오면 된다. 끝나면 **그 터미널 창을 닫는다.** 창에 남은 `DATABASE_URL`이 `.env.local`보다 우선하므로, 그 창에서 다른 작업을 하면 의도와 다른 DB에 붙는다.

### 3️⃣ Vercel에 데모 프로젝트 만들기

1. [Vercel](https://vercel.com/new)에서 **Add New → Project** → `budget-app` 저장소를 가져온다(프로젝트 이름 예: `budget-app-demo`).
2. **Environment Variables**에 아래 4개를 넣는다.

   | 이름 | 값 |
   |---|---|
   | `DATABASE_URL` | 1에서 복사한 **데모 DB** 연결 문자열 |
   | `BETTER_AUTH_SECRET` | 새로 만든 값 (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`) |
   | `BETTER_AUTH_URL` | 데모 주소 (예: `https://budget-app-demo.vercel.app`) |
   | `DEMO_MODE` | `true` |

   `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `ALLOWED_EMAILS`는 넣지 않는다(데모에서는 GitHub 로그인이 숨겨진다).
3. **Deploy**를 누른다.
4. 배포된 주소가 위에 넣은 `BETTER_AUTH_URL`과 다르면, 실제 주소로 고치고 **Deployments → Redeploy**한다.

이후 `main`에 push하면 데모도 자동으로 다시 배포된다.

### 4️⃣ 확인

1. 데모 주소에 들어가 로그인 화면에 **데모로 둘러보기** 버튼만 보이는지 확인한다(GitHub 로그인 버튼이 보이면 `DEMO_MODE`가 빠진 것).
2. 버튼을 누르면 홈에 최근 3개월치 예시 데이터가 보인다.
3. 다른 브라우저(시크릿 창)로 한 번 더 들어가, 서로 데이터가 섞이지 않는지 본다.
4. 설정 → **데모 끝내기**를 누르면 로그인 화면으로 돌아가고 그 임시 계정은 지워진다.
5. README 맨 위의 데모 링크 자리에 주소를 적는다.

### ⚙️ 데모가 동작하는 방식

- 방문자가 **데모로 둘러보기**를 누를 때마다 임시 계정(Better Auth anonymous)이 만들어지고, 오늘 기준 최근 3개월치 예시 데이터(`src/lib/demo-seed.ts`)가 채워진다. 방문자끼리 데이터가 섞이지 않는다.
- 만든 지 3일이 지난 임시 계정은 다음 방문자가 데모를 시작할 때 데이터와 함께 지워진다. 예약 작업(cron)을 쓰지 않아 무료 플랜으로 충분하다.
- 한 시간에 만들 수 있는 임시 계정은 60개로 제한한다(`DEMO_HOURLY_LIMIT`, `src/lib/demo.ts`).
- 모든 사용자가 함께 쓰는 카테고리는 데모에서 바꿀 수 없다.
- 실제 배포(`DEMO_MODE` 없음)에서는 임시 계정이 만들어지지 않고, 남은 임시 계정 세션도 들어오지 못한다.

### 🩺 문제가 생기면

| 증상 | 확인할 것 |
|---|---|
| 로그인 화면에 GitHub 버튼이 보인다 | 데모 프로젝트에 `DEMO_MODE=true`가 있는지, 넣은 뒤 Redeploy 했는지 |
| '데모를 준비하지 못했어요' | 데모 DB에 마이그레이션(2단계)을 적용했는지, `DATABASE_URL`이 데모 DB인지 |
| 누른 뒤 다시 로그인 화면으로 돌아온다 | `BETTER_AUTH_URL`이 실제 데모 주소와 같은지 |
| '지금 데모 방문자가 많아요' | 한 시간 제한에 걸린 것. 잠시 뒤 다시 시도 |

## 📌 한계와 다음 할 일

- [ ] 🧪 테스트와 CI가 아직 없다. 계산 함수(`*-calc.ts`, `period.ts`, 카드 파서)부터 단위 테스트를 붙일 예정이다.
- [ ] 🏷️ 카테고리는 사용자별이 아니라 모든 사용자가 함께 쓴다(혼자 쓰는 전제). 데모에서는 바꿀 수 없게 막았다.
- [ ] 💳 지원 카드사는 KB국민·현대 두 곳이다.
