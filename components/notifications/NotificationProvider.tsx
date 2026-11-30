"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useParticipant } from "@/components/interactive/ParticipantProvider";
import { NOTIFICATION_INTERVAL, safeNotificationHref, type NotificationPage, type NotificationRead, type NotificationType } from "@/lib/notifications/model";

type Value = { page: NotificationPage | null; error: string; loading: boolean; refresh: () => Promise<void>; read: (id: string) => Promise<string>; seen: (type: NotificationType, ids: string[]) => void };
const Context = createContext<Value | null>(null);
export function useNotifications() { const value = useContext(Context); if (!value) throw new Error("Notification provider required"); return value; }
async function json<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", signal, ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  if (response.status === 401) { window.dispatchEvent(new Event("project203:notifications-logout")); throw new Error("회원 로그인을 다시 확인해주세요."); }
  if (!response.ok) throw Object.assign(new Error(response.status === 404 ? "콘텐츠가 삭제되었거나 더 이상 확인할 수 없습니다." : "알림을 처리하지 못했습니다. 다시 시도해주세요."), { status: response.status });
  return response.json();
}
export function NotificationProvider({ children }: { children: ReactNode }) {
  const { participant } = useParticipant();
  const [page, setPage] = useState<NotificationPage | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const mounted = useRef(false), signedOut = useRef(false), request = useRef<{ controller: AbortController; promise: Promise<void> } | null>(null);
  const channel = useRef<BroadcastChannel | null>(null), queue = useRef(new Map<NotificationType, Set<string>>()), confirmed = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), draining = useRef(false), drainRef = useRef<() => void>(() => {});
  const refresh = useCallback(async (replace = false) => {
    if (!mounted.current || signedOut.current || document.visibilityState !== "visible") return;
    if (request.current && !replace) return request.current.promise;
    request.current?.controller.abort();
    const controller = new AbortController();
    const promise = (async () => {
      setLoading(true);
      try {
        const next = await json<NotificationPage>("/api/notifications", undefined, controller.signal);
        if (!controller.signal.aborted && mounted.current && !signedOut.current) { setPage(next); setError(""); }
      } catch (err) { if (!controller.signal.aborted && mounted.current) setError((err as Error).message); }
      finally { if (request.current?.controller === controller) { request.current = null; if (mounted.current) setLoading(false); } }
    })();
    request.current = { controller, promise }; return promise;
  }, []);
  const acknowledge = useCallback((result: NotificationRead) => {
    if (!mounted.current || signedOut.current) return;
    request.current?.controller.abort(); request.current = null;
    setPage(current => current ? { ...current, unreadCount: Math.max(0, current.unreadCount - result.changed), items: current.items.filter(item => !result.readIds.includes(item.id)) } : current);
    channel.current?.postMessage({ member: participant.id, changed: true });
    void refresh(true);
  }, [participant.id, refresh]);
  const read = useCallback(async (id: string) => {
    const result = await json<NotificationRead>("/api/notifications/read", { notificationId: id });
    if (!safeNotificationHref(result.href)) throw new Error("알림 링크를 확인하지 못했습니다.");
    acknowledge(result); return result.href;
  }, [acknowledge]);
  const drain = useCallback(async () => {
    if (draining.current || signedOut.current || !mounted.current || document.visibilityState !== "visible") return;
    if (timer.current) clearTimeout(timer.current); timer.current = null;
    draining.current = true;
    let failed = false;
    const combined: NotificationRead = { href: null, readIds: [], changed: 0 };
    try {
      for (const [type, ids] of queue.current) {
        const batch = [...ids].slice(0, 50); if (!batch.length) continue;
        try {
          const result = await json<NotificationRead>("/api/notifications/read-content", { type, sourceIds: batch });
          if (!mounted.current || signedOut.current) return;
          for (const id of batch) { ids.delete(id); if (!result.acceptedSourceIds || result.acceptedSourceIds.includes(id)) confirmed.current.add(type + ":" + id); }
          combined.readIds.push(...result.readIds); combined.changed += result.changed;
        } catch (err) { if ((err as { status?: number }).status === 404) for (const id of batch) ids.delete(id); else failed = true; }
      }
    } finally {
      draining.current = false;
      if (combined.changed) acknowledge(combined);
      if (timer.current) clearTimeout(timer.current); timer.current = null;
      if (mounted.current && !signedOut.current && [...queue.current.values()].some(ids => ids.size)) timer.current = setTimeout(() => { timer.current = null; drainRef.current(); }, failed ? 30_000 : 500);
    }
  }, [acknowledge]);
  useEffect(() => { drainRef.current = () => { void drain(); }; }, [drain]);
  const seen = useCallback((type: NotificationType, ids: string[]) => {
    if (signedOut.current) return;
    const pending = queue.current.get(type) ?? new Set<string>(); queue.current.set(type, pending);
    for (const id of ids) if (!confirmed.current.has(type + ":" + id)) pending.add(id);
    if (!pending.size) return;
    if (!timer.current) timer.current = setTimeout(() => { timer.current = null; drainRef.current(); }, 500);
  }, []);
  useEffect(() => {
    mounted.current = true; signedOut.current = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    const stopTimer = () => { if (interval) clearInterval(interval); interval = null; };
    const wake = () => {
      stopTimer();
      if (document.visibilityState === "visible" && !signedOut.current) { void refresh(); drainRef.current(); interval = setInterval(() => { void refresh(); }, NOTIFICATION_INTERVAL); }
    };
    const logout = () => {
      signedOut.current = true; request.current?.controller.abort(); request.current = null;
      stopTimer(); if (timer.current) clearTimeout(timer.current); timer.current = null;
      queue.current.clear(); confirmed.current.clear(); setPage(null); setLoading(false);
    };
    const authMessage = () => { void json<{ participant: { id: string } }>("/api/access/session").then(result => { if (result.participant.id !== participant.id) logout(); else wake(); }).catch(() => { /* 401 explicitly signs out; a transient outage does not change identity. */ }); };
    const authChannel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("project203_auth");
    if (authChannel) authChannel.onmessage = authMessage;
    channel.current = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("project203_notifications");
    if (channel.current) channel.current.onmessage = event => { if (event.data?.member === participant.id && event.data.changed) void refresh(true); };
    document.addEventListener("visibilitychange", wake); window.addEventListener("focus", wake); window.addEventListener("online", wake); window.addEventListener("project203:notifications-logout", logout);
    wake();
    return () => { mounted.current = false; stopTimer(); request.current?.controller.abort(); request.current = null; if (timer.current) clearTimeout(timer.current); timer.current = null; channel.current?.close(); authChannel?.close(); document.removeEventListener("visibilitychange", wake); window.removeEventListener("focus", wake); window.removeEventListener("online", wake); window.removeEventListener("project203:notifications-logout", logout); };
  }, [participant.id, refresh]);
  return <Context value={{ page, error, loading, refresh, read, seen }}>{children}</Context>;
}
