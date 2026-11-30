"use client";
import { useEffect, useId, useRef, useState } from "react";
import { notificationBadge } from "@/lib/notifications/model";
import { useNotifications } from "./NotificationProvider";

export function NotificationCenter({ onOpen }: { onOpen: () => void }) {
  const { page, error, loading, refresh, read } = useNotifications();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState<string | null>(null), [message, setMessage] = useState("");
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null), panelId = useId();
  const count = page?.unreadCount ?? 0;
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("project203:close-notifications", close);
    return () => window.removeEventListener("project203:close-notifications", close);
  }, []);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const outside = (event: Event) => { if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false); };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); button.current?.focus(); }
      if (["ArrowDown", "ArrowUp"].includes(event.key)) {
        const items = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []), at = items.indexOf(document.activeElement as HTMLButtonElement);
        if (items.length) { event.preventDefault(); items[(at + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus(); }
      }
    };
    document.addEventListener("pointerdown", outside); document.addEventListener("focusin", outside); root.current?.addEventListener("keydown", key);
    const element = root.current;
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); element?.removeEventListener("keydown", key); };
  }, [open]);
  async function visit(id: string) {
    if (busy) return; setBusy(id); setMessage("");
    try { const href = await read(id); setOpen(false); window.location.assign(href); }
    catch (err) { setMessage((err as Error).message); }
    finally { setBusy(null); }
  }
  return <div className="notification-center" ref={root}>
    <button className="notification-bell" type="button" ref={button} aria-label={`알림${count ? `, 읽지 않은 알림 ${count}개` : ""}`} aria-expanded={open} aria-controls={panelId} onClick={() => { if (!open) { onOpen(); void refresh(); } setOpen(value => !value); }}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
      {count > 0 && <span className="notification-badge" aria-hidden="true">{notificationBadge(count)}</span>}
    </button>
    <span className="sr-only" role="status">{page?.available ? `읽지 않은 알림 ${count}개` : ""}</span>
    {open && <div id={panelId} ref={panel} className="notification-panel" role="region" aria-label="읽지 않은 알림">
      <div className="notification-heading"><h2>알림 <span>{page?.available ? `${count}개` : ""}</span></h2><button type="button" aria-label="알림 닫기" onClick={() => { setOpen(false); button.current?.focus(); }}>닫기</button></div>
      {loading && !page && <p role="status" className="notification-state">알림을 불러오는 중...</p>}
      {(error || message) && <div className="notification-state" role="alert"><p>{message || error}</p><button type="button" className="text-link" onClick={() => { setMessage(""); void refresh(); }}>다시 확인</button></div>}
      {page && !page.available && <p className="notification-state">알림 기능을 준비하고 있습니다.</p>}
      {page?.available && !page.items.length && !error && <p className="notification-state">읽지 않은 알림이 없습니다.</p>}
      {!!page?.items.length && <ul>{page.items.map(item => <li key={item.id}><button type="button" className="notification-item" data-notification-type={item.type} data-source-id={item.sourceId} onClick={() => visit(item.id)} disabled={busy !== null}>
        <span aria-hidden="true" className="notification-icon">{item.type === "poll" ? "☑" : item.type === "board_post" ? "▤" : "↳"}</span>
        <span><strong>{busy === item.id ? "확인 중..." : item.title}</strong><span className="notification-preview">{item.preview}</span><time dateTime={item.createdAt}>{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(item.createdAt))}</time></span>
      </button></li>)}</ul>}
      {page?.available && count > page.items.length && <p className="notification-state">최근 20건입니다. 확인한 뒤 나머지 알림을 볼 수 있습니다.</p>}
    </div>}
  </div>;
}
