import { handleApi, HttpError, readJson, requireSameOrigin, requireApiSession, uuid } from "@/lib/auth/http";
import { readNotification } from "@/lib/notifications/data";
export async function POST(request: Request) {
  return handleApi(async () => {
    await requireApiSession(); requireSameOrigin(request);
    const body = await readJson(request);
    if (Object.keys(body).length !== 1 || !("notificationId" in body)) throw new HttpError(400, "알림 정보를 확인해주세요.");
    return readNotification({ notificationId: uuid(body.notificationId) });
  });
}
