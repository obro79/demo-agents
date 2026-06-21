import type { SubmissionResult } from "./types.ts";

/**
 * Downgrade a submission outcome when the claimed status is not
 * backed by sufficient evidence.  Prevents the false-success
 * pattern identified in Promptetheus incident inc_voice_false_success:
 * the agent reached the end of a flow and reported success even
 * though no verifiable confirmation was present.
 *
 * The guard is intentionally conservative — it only downgrades,
 * never upgrades.
 */
export function applyReplayGuard(result: SubmissionResult): SubmissionResult {
  if (result.status === "confirmed") {
    const hasSuccessText =
      Array.isArray(result.evidence.successText) &&
      result.evidence.successText.length > 0;

    if (!hasSuccessText) {
      return {
        ...result,
        status: "needs_human_review",
        confidence: Math.min(result.confidence, 0.3),
        evidence: {
          ...result.evidence,
          notes: [
            ...(result.evidence.notes ?? []),
            "replay_guard: downgraded from confirmed — no success text evidence",
          ],
        },
      };
    }
  }

  if (result.status === "likely_submitted" && !result.submitCompleted) {
    return {
      ...result,
      status: "needs_human_review",
      confidence: Math.min(result.confidence, 0.2),
      evidence: {
        ...result.evidence,
        notes: [
          ...(result.evidence.notes ?? []),
          "replay_guard: downgraded from likely_submitted — submit not completed",
        ],
      },
    };
  }

  return result;
}
