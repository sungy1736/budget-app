import type { ParsedStatement } from "@/lib/card-import";
import { parseHyundaiSheet } from "@/lib/card-parsers/hyundai";
import { parseKbSheet } from "@/lib/card-parsers/kb";

// 카드사 파일을 브라우저에서 읽어 ParsedStatement로 만든다. 파일은 서버로 보내지 않는다.
// 확장자가 아니라 파일 내용으로 형식을 판단한다(현대카드의 .xls는 실제로는 HTML 표다).

export type ReadResult =
  | { ok: true; statement: ParsedStatement }
  | { ok: false; error: string };

export type FileFormat = "xlsx" | "html" | "xls-binary" | "unknown";

/** 파일 앞부분으로 형식을 알아낸다. */
export function sniffFormat(bytes: Uint8Array): FileFormat {
  // 엑셀(.xlsx)은 zip 파일이라 "PK"로 시작한다.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return "xlsx";
  // 옛 엑셀(.xls)은 OLE 파일 머리글(D0 CF 11 E0)로 시작한다.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return "xls-binary";
  // 앞의 공백·BOM을 건너뛰고 HTML 표인지 본다.
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096)).toLowerCase();
  if (head.includes("<html") || head.includes("<!doctype html") || head.includes("<table")) return "html";
  return "unknown";
}

/** HTML 파일의 글자 인코딩(meta charset)을 읽어 해석한다. 없거나 모르면 UTF-8. */
export function decodeHtml(bytes: Uint8Array): string {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

/** HTML 안의 표를 2차원 배열(줄 × 칸의 글자)로 바꾼다. 브라우저의 DOMParser로 읽으므로 스크립트는 실행되지 않는다. */
export function htmlToSheet(html: string): string[][] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return [...doc.querySelectorAll("tr")].map((tr) =>
    [...tr.children]
      .filter((cell) => cell.tagName === "TD" || cell.tagName === "TH")
      .map((cell) => (cell.textContent ?? "").replace(/\s+/g, " ").trim()),
  );
}

/** 어느 카드사 파일인지 알아내 읽는다. 지원하는 모든 파서를 차례로 시도한다. */
function parseSheet(sheet: unknown[][]): ReadResult {
  const results = [parseKbSheet(sheet), parseHyundaiSheet(sheet)];
  const found = results.find((result) => result.ok);
  if (found?.ok) return found;
  // 어느 카드사 형식인지는 알아봤는데 내용을 읽지 못한 경우에는 그 이유를 그대로 알려 준다.
  const specific = results.find((result) => !result.ok && !result.unrecognized);
  if (specific && !specific.ok) return specific;
  return {
    ok: false,
    error:
      "지원하는 카드사 형식이 아니에요. 지금은 KB국민카드 이용내역과 현대카드 이용대금명세서를 읽을 수 있어요.",
  };
}

export async function readStatementFile(file: File): Promise<ReadResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = sniffFormat(bytes);

  if (format === "xls-binary") {
    return {
      ok: false,
      error: "예전 방식의 .xls 파일은 읽을 수 없어요. 엑셀에서 .xlsx로 저장한 파일을 올려 주세요.",
    };
  }
  if (format === "unknown") {
    return { ok: false, error: "카드사에서 받은 이용내역 파일(.xlsx 또는 .xls)이 아니에요." };
  }

  if (format === "html") {
    return parseSheet(htmlToSheet(decodeHtml(bytes)));
  }

  let sheet: unknown[][];
  try {
    // 읽기 도구는 엑셀 파일을 고를 때만 내려받는다(다른 화면의 로딩에 영향이 없다).
    const { readSheet } = await import("read-excel-file/browser");
    sheet = (await readSheet(file)) as unknown[][];
  } catch {
    return {
      ok: false,
      error:
        "파일을 읽지 못했어요. 비밀번호가 걸려 있거나 손상된 파일일 수 있어요. 비밀번호를 푼 파일을 올려 주세요.",
    };
  }
  return parseSheet(sheet);
}
