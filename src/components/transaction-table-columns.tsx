import type { ReactNode } from "react";

// 거래 표와 표 맨 위 입력 행이 같은 열 폭을 쓰도록 한 곳에서 정의한다.
// 폭은 rem이라 큰 화면에서 기준 글자 크기가 커지면 함께 커진다.

export type ColumnKey =
  | "category"
  | "kind"
  | "memo"
  | "account"
  | "amount"
  | "date"
  | "route";

/** 입력 보기의 열 순서 */
export const INPUT_COLUMNS: ColumnKey[] = [
  "category",
  "kind",
  "memo",
  "account",
  "amount",
  "date",
  "route",
];

/** 관리(월별·카테고리별·전체·고정) 보기의 열 순서: 내용이 맨 앞 */
export const MANAGE_COLUMNS: ColumnKey[] = [
  "memo",
  "kind",
  "category",
  "account",
  "amount",
  "date",
  "route",
];

export const TABLE_MIN_WIDTH = "min-w-[61rem]";

const LABELS: Record<ColumnKey, string> = {
  category: "카테고리",
  kind: "구분",
  memo: "내용",
  account: "계좌",
  amount: "금액",
  date: "날짜",
  route: "자금행방",
};

// 내용(memo)은 폭을 지정하지 않아 남는 폭을 모두 차지한다.
const WIDTHS: Record<ColumnKey, string> = {
  category: "w-[9rem]",
  kind: "w-[5.5rem]",
  memo: "",
  account: "w-[7rem]",
  amount: "w-[8rem]",
  date: "w-[8.5rem]",
  route: "w-[9rem]",
};

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      {children}
    </svg>
  );
}

export function ColumnIcon({ column }: { column: ColumnKey }) {
  switch (column) {
    case "category":
      return (
        <Svg>
          <path d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <circle cx="17.5" cy="17.5" r="3.5" />
        </Svg>
      );
    case "kind":
      return (
        <Svg>
          <circle cx="12" cy="12" r="10" />
          <path d="m16 10-4 4-4-4" />
        </Svg>
      );
    case "memo":
      return (
        <Svg>
          <path d="M12 4v16" />
          <path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
          <path d="M9 20h6" />
        </Svg>
      );
    case "account":
      return (
        <Svg>
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
        </Svg>
      );
    case "amount":
      return (
        <Svg>
          <path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18" />
        </Svg>
      );
    case "date":
      return (
        <Svg>
          <path d="M8 2v4M16 2v4M3 10h18" />
          <rect width="18" height="18" x="3" y="4" rx="2" />
        </Svg>
      );
    case "route":
      return (
        <Svg>
          <path d="M21 6H3M15 12H3M17 18H3" />
        </Svg>
      );
  }
}

/** 셀 앞의 작은 아이콘(내용: 문서, 계좌: 북마크) */
export function CellIcon({ kind }: { kind: "memo" | "account" }) {
  return kind === "memo" ? (
    <Svg>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </Svg>
  ) : (
    <Svg>
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </Svg>
  );
}

// colgroup 안에는 공백 텍스트가 들어가면 안 되므로 col을 줄바꿈으로만 나열한다.
export function TableColGroup({ columns }: { columns: ColumnKey[] }) {
  return (
    <colgroup>
      {columns.map((column) => (
        <col key={column} className={WIDTHS[column]} />
      ))}
      <col className="w-[6.5rem]" />
    </colgroup>
  );
}

/** 열 사이에 세로 구분선을 긋는 셀 공통 클래스 */
export const CELL_DIVIDER = "border-l border-border first:border-l-0";

export function TableHeaderRow({ columns }: { columns: ColumnKey[] }) {
  return (
    <tr className="border-b border-border text-left text-sm text-muted">
      {columns.map((column) => (
        <th
          key={column}
          scope="col"
          className={`${CELL_DIVIDER} px-3 py-1.5 font-medium ${
            column === "amount" ? "text-right" : ""
          }`}
        >
          <span
            className={`flex items-center gap-1.5 ${
              column === "amount" ? "justify-end" : ""
            }`}
          >
            <ColumnIcon column={column} />
            {LABELS[column]}
          </span>
        </th>
      ))}
      <th scope="col" className={`${CELL_DIVIDER} px-3 py-1.5`}>
        <span className="sr-only">수정</span>
      </th>
    </tr>
  );
}
