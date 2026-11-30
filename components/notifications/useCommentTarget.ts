"use client";
import { useEffect, useRef, useState } from "react";
type Target = { postId?: string; quarter?: string; page?: number; offset?: number };
/** Resolve a missing anchor directly to its page rather than downloading every older page. */
export function useCommentTarget(type: "board_comment" | "presentation_comment", context: string, ids: string[], load: (target: Target) => Promise<string[]>) {
  const [targetId, setTargetId] = useState<string | null>(null), [targetError, setTargetError] = useState("");
  const loadRef = useRef(load), attempted = useRef(new Set<string>());
  useEffect(() => { loadRef.current = load; }, [load]);
  useEffect(() => {
    const update = () => { const match = location.hash.match(/^#comment-([1-9]\d{0,18})$/); setTargetId(match?.[1] ?? null); setTargetError(""); };
    update(); window.addEventListener("hashchange", update); return () => window.removeEventListener("hashchange", update);
  }, []);
  const list = ids.join(",");
  useEffect(() => {
    if (!targetId) return;
    // Next may retain a hidden Activity tree during a route transition.
    const element = Array.from(document.querySelectorAll<HTMLElement>(`[id="comment-${targetId}"]`)).find(node => node.getClientRects().length > 0);
    if (element) { element.scrollIntoView({ block: "center", behavior: "instant" }); element.focus({ preventScroll: true }); return; }
    if (attempted.current.has(targetId)) return;
    attempted.current.add(targetId);
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/notifications/comment-target?type=${type}&id=${targetId}`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const target = await response.json() as Target;
        if (type === "board_comment" ? target.postId !== context : target.quarter !== context) throw new Error();
        if (controller.signal.aborted) return;
        const loaded = await loadRef.current(target);
        if (!loaded.includes(targetId)) throw new Error("Comment no longer present");
      } catch { if (!controller.signal.aborted) setTargetError("해당 댓글을 찾지 못했습니다. 삭제되었거나 잠시 불러올 수 없습니다."); }
    })();
    // Do not abort when the list changes as the requested page arrives.
    return () => controller.abort();
  }, [type, context, targetId, list]);
  return { targetId, targetError };
}
