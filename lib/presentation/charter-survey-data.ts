import "server-only";
import { getAdminSession } from "@/lib/auth/admin-session";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { buildCharterSurvey, charterTargets, CHARTER_POLL_IDS, type CharterSurvey } from "./charter-survey";

export type CharterState = { status: "ready"; data: CharterSurvey } | { status: "withheld" | "unavailable" };

/** Called once for all three slides; no shared cross-member cache. */
export async function getCharterSurvey(): Promise<CharterState> {
  const client = await getSupabaseServerClient();
  if (!client) return { status: "unavailable" };
  try {
    const admin = !!await getAdminSession();
    const initial = await client.rpc("get_poll_catalog", { p_include_hidden: admin });
    if (initial.error || !initial.data) throw new Error("CHARTER_CATALOG_UNAVAILABLE");
    const targets = charterTargets(initial.data, admin);
    if (!targets) return { status: "withheld" };
    const [options, members] = await Promise.all([
      client.from("poll_options").select("id,poll_id,label,display_order").in("poll_id", CHARTER_POLL_IDS),
      client.from("participants").select("id", { count: "exact", head: true }).eq("is_active", true),
    ]);
    if (options.error || !options.data || members.error || members.count === null) throw new Error("CHARTER_DETAIL_UNAVAILABLE");
    // A concurrent hide/reopen/policy edit must fail closed. Use one final RPC
    // statement's aggregate snapshot and DB time for every card on all slides.
    const latest = await client.rpc("get_poll_catalog", { p_include_hidden: admin });
    if (latest.error || !latest.data) throw new Error("CHARTER_RECHECK_UNAVAILABLE");
    const finalTargets = charterTargets(latest.data, admin);
    if (!finalTargets) return { status: "withheld" };
    if (JSON.stringify(targets.map(row => row.poll)) !== JSON.stringify(finalTargets.map(row => row.poll))) throw new Error("CHARTER_METADATA_CHANGED");
    return { status: "ready", data: buildCharterSurvey(finalTargets, options.data, members.count, admin) };
  } catch {
    return { status: "unavailable" };
  }
}
