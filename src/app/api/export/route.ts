import { isMonth } from "@/lib/date";
import { getExportData, MAX_EXPORT_ROWS } from "@/lib/export-data";
import { getPeriodSettings } from "@/lib/period-settings";
import { getSessionUser } from "@/lib/session";

// 내 내역·생활비 사용 내역·카드내역을 JSON으로 돌려준다. 엑셀 파일은 브라우저가 이 데이터로 만든다(서버는 파일을 만들지 않는다).
// 쿼리: from, to = 기간 이름 "YYYY-MM"(둘 다 포함, 비우면 전체). 기간은 설정한 월 시작일 기준이다.
// 화면(proxy)의 쿠키 확인은 보안이 아니므로, 여기서도 로그인한 사용자를 직접 확인한다.

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return Response.json({ error: "로그인이 필요해요." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const params = new URL(request.url).searchParams;
  const from = params.get("from") || null;
  const to = params.get("to") || null;
  if ((from !== null && !isMonth(from)) || (to !== null && !isMonth(to)) || (from && to && from > to)) {
    return Response.json({ error: "기간을 올바르게 입력해 주세요." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const data = await getExportData(user.id, from, to, await getPeriodSettings(user.id));
    if ("error" in data) {
      return Response.json(
        { error: `내보낼 내용이 너무 많아요(종류별 ${MAX_EXPORT_ROWS.toLocaleString("ko-KR")}건까지). 기간을 나눠서 받아 주세요.` },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    // 개인 데이터이므로 어디에도 저장(캐시)되지 않게 한다.
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("내보내기 조회 실패", error);
    return Response.json({ error: "처리하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
