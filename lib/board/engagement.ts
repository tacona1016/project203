import "server-only";
import { protectedClient } from "@/lib/site-data";
import { requireBoardActor } from "@/lib/auth/board-session";
import { boardFeatureResult } from "./result";
import type { DatabaseId } from "@/lib/supabase/types";
import type { BoardEngagement, LikeState } from "./types";

export { boardFeatureResult } from "./result";
export async function getBoardEngagement(postId: DatabaseId, commentIds: DatabaseId[] = []): Promise<BoardEngagement> {
  const actor = await requireBoardActor();
  return boardFeatureResult(await (await protectedClient()).rpc("get_board_engagement", { p_post_id: postId, p_actor_id: actor.participantId, p_comment_ids: commentIds }).retry(false));
}
export async function setBoardLike(postId: DatabaseId, commentId: DatabaseId | null, liked: boolean): Promise<LikeState> {
  const actor = await requireBoardActor();
  return boardFeatureResult(await (await protectedClient()).rpc("set_board_like", { p_post_id: postId, p_comment_id: commentId, p_actor_id: actor.participantId, p_liked: liked }).retry(false));
}
