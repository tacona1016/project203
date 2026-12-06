import type { BoardPage, BoardPost, BoardComment, BoardEngagement, BoardImageRecord, LikeState } from "@/lib/board/types";
import type { PollImageRecord, PollImageSet } from "@/lib/poll-images/model";
import type { ChoiceLimit } from "@/lib/poll-choice-limit";

import type { DatabaseId } from "@/lib/database-id";
export type { DatabaseId } from "@/lib/database-id";

export type Participant = {
  id: string;
  display_name: string;
  is_active: boolean;
  display_order: number;
  created_at: string;
};

export type PollRecord = {
  max_choices_per_participant: ChoiceLimit;
  id: DatabaseId;
  slug: string;
  quarter: string;
  title: string;
  description: string;
  allow_repeat_vote: boolean;
  poll_type: "choice" | "text";
  results_visibility: "live" | "after_close";
  text_max_length: number;
  vote_mode: "single" | "multiple";
  allow_vote_change: boolean;
  voting_starts_at: string | null;
  voting_ends_at: string | null;
  is_closed: boolean;
  is_hidden: boolean;
  updated_at: string;
  created_at: string;
};

export type PollOption = {
  id: DatabaseId;
  poll_id: DatabaseId;
  label: string;
  display_order: number;
};

export type Vote = {
  id: DatabaseId;
  poll_id: DatabaseId;
  option_id: DatabaseId | null;
  text_response: string | null;
  participant_id: string;
  created_at: string;
  updated_at: string;
};

// Current choice ballots live separately so historical repeat-click votes remain
// unchanged. An inactive row preserves selection history for Admin edit locks.
export type ChoiceSelection = {
  poll_id: DatabaseId;
  participant_id: string;
  option_id: DatabaseId;
  is_selected: boolean;
  created_at: string;
  updated_at: string;
};

export type CommentRecord = {
  id: DatabaseId;
  quarter: string;
  participant_id: string;
  content: string;
  created_at: string;
};

export type Comment = CommentRecord & { participant: Pick<Participant, "id" | "display_name"> };

export type PollResultsData = {
  /** Current registered members, including inactive accounts; published outcomes only. */
  eligible_participant_count?: number;
  counts: Record<string, number>;
  total_votes: number;
  participant_count: number;
};

export type VoteStatus = "selection_limit_exceeded" | "success" | "vote_changed" | "unchanged" | "already_voted" | "inactive_participant" | "poll_not_found" | "invalid_option" | "invalid_selection" | "poll_upcoming" | "poll_closed" | "legacy_votes_conflict" | "invalid_poll_type" | "invalid_response" | "response_too_long";
export type PollStatus = "UPCOMING" | "ACTIVE" | "CLOSED" | "HIDDEN";
export type PollSummary = {
  poll: PollRecord; status: PollStatus; results: PollResultsData | null; server_time: string;
  /** Only the session member's participation; null/undefined means unavailable. */
  ownParticipation?: { hasParticipated: boolean } | null;
};
export type PollParticipation = {
  option_id: DatabaseId | null;
  option_ids: DatabaseId[];
  text_response: string | null;
  vote_count: number;
  selection_count: number;
  has_participated: boolean;
};
export type TextResponse = Pick<Vote, "id" | "participant_id" | "text_response" | "created_at" | "updated_at"> & { participant_name: string };
export type PollOutcome = { results: PollResultsData | null; responses: TextResponse[] | null };
export type PollInput = {
  max_choices_per_participant: ChoiceLimit;
  quarter: string;
  poll_type: "choice" | "text"; results_visibility: "live" | "after_close"; text_max_length: number;
  title: string; description: string; vote_mode: "single" | "multiple";
  allow_vote_change: boolean; voting_starts_at: string | null; voting_ends_at: string | null;
  is_hidden: boolean; options: string[];
};

// migration과 함께 관리합니다. 표는 RPC로, 댓글은 participant_id로 등록합니다.
type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Insert, Relations extends Relationship[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: Relations;
};

export type Database = {
  public: {
    Tables: {
      poll_images: Table<PollImageRecord, never>;
      board_post_likes: Table<{ post_id: DatabaseId; participant_id: string; created_at: string }, never>;
      board_posts: Table<Omit<BoardPost, "author_name" | "comment_count" | "likes" | "images">, never>;
      participants: Table<Participant, Omit<Participant, "id" | "created_at">>;
      polls: Table<PollRecord, Omit<PollRecord, "created_at">>;
      poll_options: Table<PollOption, Omit<PollOption, "id">>;
      votes: Table<Vote, never>;
      poll_choice_selections: Table<ChoiceSelection, never>;
      comments: Table<CommentRecord, Pick<CommentRecord, "quarter" | "participant_id" | "content">, [{
        foreignKeyName: "comments_participant_id_fkey";
        columns: ["participant_id"];
        isOneToOne: false;
        referencedRelation: "participants";
        referencedColumns: ["id"];
      }]>;
    };
    Views: Record<string, never>;
    Functions: {
      get_member_notifications: { Args: { p_actor_id: string; p_quarters: string[] }; Returns: import("../notifications/model").NotificationPage };
      read_member_notifications: { Args: { p_actor_id: string; p_quarters: string[]; p_notification_id?: string; p_type?: string; p_source_ids?: string[] }; Returns: import("../notifications/model").NotificationRead };
      locate_notification_comment: { Args: { p_type: string; p_id: string; p_quarters: string[] }; Returns: { postId?: string; quarter?: string; page?: number; offset?: number } | null };
      manage_poll_image: { Args: { p_poll_id: DatabaseId; p_actor_id: string; p_action: string; p_data: Record<string, unknown> }; Returns: PollImageRecord | { deleted: boolean } | null };
      get_board_engagement: { Args: { p_post_id: DatabaseId; p_actor_id: string; p_comment_ids: DatabaseId[] }; Returns: BoardEngagement };
      set_board_like: { Args: { p_post_id: DatabaseId; p_comment_id: DatabaseId | null; p_actor_id: string; p_liked: boolean }; Returns: LikeState };
      reserve_board_image: { Args: { p_post_id: DatabaseId; p_id: string; p_actor_id: string; p_is_admin: boolean; p_token: string; p_hash: string; p_bytes: number; p_width: number; p_height: number }; Returns: BoardImageRecord };
      finish_board_image: { Args: { p_post_id: DatabaseId; p_id: string; p_actor_id: string; p_is_admin: boolean; p_token: string }; Returns: BoardImageRecord };
      get_board_image: { Args: { p_post_id: DatabaseId; p_id: string }; Returns: BoardImageRecord | null };
      begin_board_image_delete: { Args: { p_post_id: DatabaseId; p_id: string; p_actor_id: string; p_is_admin: boolean; p_token: string }; Returns: BoardImageRecord | null };
      abort_board_image: { Args: { p_id: string; p_token: string }; Returns: BoardImageRecord | null };
      purge_board_image: { Args: { p_id: string; p_token: string }; Returns: { deleted: boolean } };
      board_image_cleanup_candidates: { Args: Record<string, never>; Returns: string[] };
      claim_board_image_cleanup: { Args: { p_id: string; p_token: string }; Returns: BoardImageRecord | null };
      get_board_page: { Args: { p_search: string; p_page: number }; Returns: BoardPage };
      get_board_post: { Args: { p_id: DatabaseId }; Returns: BoardPost | null };
      get_board_comments: { Args: { p_post_id: DatabaseId; p_page: number }; Returns: BoardComment[] };
      write_board_post: { Args: { p_id: DatabaseId | null; p_actor_id: string; p_is_admin: boolean; p_title: string; p_content: string; p_post_type: string; p_is_pinned: boolean }; Returns: { id: DatabaseId } };
      delete_board_post: { Args: { p_id: DatabaseId; p_actor_id: string; p_is_admin: boolean }; Returns: { success: boolean } };
      create_board_comment: { Args: { p_post_id: DatabaseId; p_actor_id: string; p_content: string }; Returns: { id: DatabaseId } };
      edit_board_comment: { Args: { p_post_id: DatabaseId; p_id: DatabaseId; p_actor_id: string; p_content: string }; Returns: { id: DatabaseId; content: string; updated_at: string } };
      delete_board_comment: { Args: { p_post_id: DatabaseId; p_id: DatabaseId; p_actor_id: string; p_is_admin: boolean }; Returns: { success: boolean } };
      submit_vote: {
        Args: { p_poll_id: DatabaseId; p_option_id: DatabaseId; p_participant_id: string };
        Returns: { status: VoteStatus };
      };
      submit_choice_ballot: {
        Args: { p_poll_id: DatabaseId; p_option_ids: DatabaseId[]; p_participant_id: string };
        Returns: { status: VoteStatus };
      };
      get_poll_participation: { Args: { p_poll_id: DatabaseId; p_participant_id: string }; Returns: PollParticipation | null };
      get_poll_results: { Args: { p_poll_id: DatabaseId }; Returns: PollResultsData };
      get_poll_catalog: { Args: { p_slug?: string | null; p_include_hidden?: boolean }; Returns: PollSummary[] };
      get_poll_detail: { Args: { p_slug: string; p_admin?: boolean }; Returns: PollData | null };
      submit_text_response: { Args: { p_poll_id: DatabaseId; p_participant_id: string; p_text_response: string }; Returns: { status: VoteStatus } };
      admin_create_poll: { Args: { p_data: PollInput }; Returns: { slug: string } };
      admin_update_poll: { Args: { p_poll_id: DatabaseId; p_data: PollInput }; Returns: { slug: string } };
      admin_set_poll_state: { Args: { p_poll_id: DatabaseId; p_action: string }; Returns: { slug: string } };
      get_project_home: { Args: Record<string, never>; Returns: import("../project/model").ProjectHome & { statusConfigured: boolean } };
      get_project_admin: { Args: Record<string, never>; Returns: import("../project/model").ProjectAdminState };
      change_project_entry: { Args: { p_actor_id: string; p_kind: string; p_key: string; p_version: number; p_action: string; p_data: unknown; p_history_id: string | null }; Returns: { key: string; version: number } };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type PollData = {
  has_responses?: boolean;
  attachments?: PollImageSet;
  poll: PollRecord;
  options: PollOption[];
  results: PollResultsData | null;
  responses: TextResponse[] | null;
  status: PollStatus;
  server_time: string;
};
