import { handleApi, HttpError, readJson, requireSameOrigin, requireApiSession, databaseId } from "@/lib/auth/http";
import { notificationType } from "@/lib/notifications/model";
import { readNotification } from "@/lib/notifications/data";
export async function POST(request: Request) {
  return handleApi(async () => {
    await requireApiSession(); requireSameOrigin(request);
    const body = await readJson(request);
    if (Object.keys(body).some(key => !["type", "sourceIds"].includes(key)) || !Array.isArray(body.sourceIds) || body.sourceIds.length < 1 || body.sourceIds.length > 50) throw new HttpError(400, "알림 정보를 확인해주세요.");
    let type; try { type = notificationType(body.type); } catch { throw new HttpError(400, "알림 유형을 확인해주세요."); }
    return readNotification({ type, sourceIds: [...new Set(body.sourceIds.map(databaseId))] });
  });
}
