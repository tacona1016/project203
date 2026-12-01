import { handleApi, HttpError, databaseId, requireApiSession } from "@/lib/auth/http";
import { locateComment } from "@/lib/notifications/data";
export async function GET(request: Request) {
  return handleApi(async () => {
    await requireApiSession();
    const params = new URL(request.url).searchParams, type = params.get("type");
    if (![...params.keys()].every(key => ["type", "id"].includes(key)) || !["board_comment", "presentation_comment"].includes(type ?? "")) throw new HttpError(400, "댓글 정보를 확인해주세요.");
    return locateComment(type as "board_comment" | "presentation_comment", databaseId(params.get("id")));
  });
}
