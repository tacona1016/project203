import { handleApi, HttpError, requireApiSession } from "@/lib/auth/http";
import { getNotifications } from "@/lib/notifications/data";
export async function GET(request: Request) {
  return handleApi(async () => {
    await requireApiSession();
    if ([...new URL(request.url).searchParams].length) throw new HttpError(400, "알림 조회에는 회원 정보를 지정할 수 없습니다.");
    return getNotifications();
  });
}
