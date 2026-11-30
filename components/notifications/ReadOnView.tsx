"use client";
import { useEffect } from "react";
import type { NotificationType } from "@/lib/notifications/model";
import { useNotifications } from "./NotificationProvider";

/** One observer per rendered list, one shared batched queue; unseen/unloaded rows are never sent. */
export function ReadOnView({ type, sourceIds }: { type: NotificationType; sourceIds: string[] }) {
  const { seen, page } = useNotifications(), ids = sourceIds.join(",");
  useEffect(() => {
    if (!page?.available) return;
    const nodes = ids.split(",").filter(Boolean).flatMap(id => Array.from(document.querySelectorAll(`[data-read-type="${type}"][data-source-id="${id}"]`)));
    const visible = new Set<Element>();
    const submit = () => { if (document.visibilityState === "visible") seen(type, [...visible].map(node => node.getAttribute("data-source-id")!)); };
    const observer = new IntersectionObserver(entries => { for (const entry of entries) { if (entry.isIntersecting && entry.intersectionRatio >= 0.15) visible.add(entry.target); else visible.delete(entry.target); } submit(); }, { threshold: [0, 0.15] });
    for (const node of nodes) observer.observe(node);
    document.addEventListener("visibilitychange", submit);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", submit); };
  }, [type, ids, page?.available, seen]);
  return null;
}
