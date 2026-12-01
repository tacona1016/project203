import "server-only";
import { protectedClient } from "@/lib/site-data";
import { HttpError, requireApiSession } from "@/lib/auth/http";
import { quarters, isPresentationPublished } from "@/data/quarters";
import { safeNotificationHref, type NotificationRead, type NotificationPage, type NotificationType } from "./model";

const published = () => quarters.filter(q => isPresentationPublished(q.slug)).map(q => q.slug);
function checked<T>(result: { data: T | null; error: { code?: string } | null }): T {
  if (result.error?.code === "P4040") throw new HttpError(404, "콘텐츠가 삭제되었거나 더 이상 확인할 수 없습니다.");
  if (result.error?.code === "P4030") throw new HttpError(403, "현재 회원으로 알림을 확인할 수 없습니다.");
  if (result.error?.code === "22023") throw new HttpError(400, "알림 정보를 확인해주세요.");
  if (result.error || !result.data) throw new HttpError(503, "알림을 처리하지 못했습니다. 잠시 후 다시 시도해주세요.");
  return result.data;
}
export async function getNotifications() {
  const actor = await requireApiSession(), client = await protectedClient();
  const result = await client.rpc("get_member_notifications", { p_actor_id: actor.participantId, p_quarters: published() });
  // Code can be deployed before the additive DB migration. Real outages are NOT zero notifications.
  if (["PGRST202", "42P01", "42883"].includes(result.error?.code ?? "")) return { available: false, unreadCount: 0, items: [] } satisfies NotificationPage;
  const page = checked(result);
  if (page.items.some(item => !safeNotificationHref(item.href))) throw new HttpError(503, "알림 링크를 확인하지 못했습니다.");
  return page;
}
export async function readNotification(input: { notificationId: string } | { type: NotificationType; sourceIds: string[] }) {
  const actor = await requireApiSession(), client = await protectedClient();
  const result = checked(await client.rpc("read_member_notifications", { p_actor_id: actor.participantId, p_quarters: published(),
    ...("notificationId" in input ? { p_notification_id: input.notificationId } : { p_type: input.type, p_source_ids: input.sourceIds }) }).retry(false));
  if (result.href !== null && !safeNotificationHref(result.href)) throw new HttpError(503, "알림 링크를 확인하지 못했습니다.");
  return result as NotificationRead;
}
export async function locateComment(type: NotificationType, id: string) {
  return checked(await (await protectedClient()).rpc("locate_notification_comment", { p_type: type, p_id: id, p_quarters: published() }));
}
