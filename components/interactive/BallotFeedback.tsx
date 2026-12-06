export type BallotFeedbackState = { tone: "success" | "error" | "uncertain"; message: string };

export function BallotFeedback({ feedback }: { feedback: BallotFeedbackState | null }) {
  return (
    <p
      className={feedback ? "vote-feedback" : "sr-only"}
      data-tone={feedback?.tone ?? "idle"}
      role={feedback?.tone === "error" ? "alert" : "status"}
      aria-live={feedback?.tone === "error" ? "assertive" : "polite"}
      aria-atomic="true"
    >{feedback?.message ?? ""}</p>
  );
}
