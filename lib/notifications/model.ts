export const NOTIFICATION_TYPES = ["board_post", "board_comment", "presentation_comment", "poll"] as const;
export type NotificationType = typeof NOTIFICATION_TYPES[number];
export type MemberNotification = { id: string; type: NotificationType; sourceId: string; title: string; preview: string | null; href: string; createdAt: string; readAt: string | null };
export type NotificationPage = { available: boolean; unreadCount: number; items: MemberNotification[] };
export type NotificationRead = { href: string | null; readIds: string[]; changed: number; acceptedSourceIds?: string[] };
export const NOTIFICATION_INTERVAL = 300_000;
export function notificationType(value: unknown): NotificationType {
  if (!NOTIFICATION_TYPES.includes(value as NotificationType)) throw new Error("알림 유형을 확인해주세요.");
  return value as NotificationType;
}
export function safeNotificationHref(href: unknown): href is string {
  return typeof href === "string" && (/^\/board\/[1-9]\d{0,18}(?:#comment-[1-9]\d{0,18})?$/.test(href)
    || /^\/quarter\/\d{4}-q[1-4]#comment-[1-9]\d{0,18}$/.test(href) || /^\/polls\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(href));
}
export function notificationBadge(count: number) { return count > 99 ? "99+" : String(count); }
