import type { SubmissionResult, SubmissionOutcome } from "./types.ts";

/**
 * Replay guard: prevents false-success reporting when the dispatched intent
 * may be stale (e.g. the upstream voice agent did not reclassify intent after
 * a user correction).
 *
 * A submission outcome is only promoted to "confirmed" when hard evidence of
 * form-level completion exists. Conversational endings, page navigations, or
 * status-page arrivals without explicit confirmation signals are demoted to
 * "needs_human_review".
 */

export type ReplayGuardInput = {
  /** The submission result from the form engine run. */
  submission: SubmissionResult;
  /** The intent label that the upstream agent dispatched (e.g. "refund", "order_status"). */
  dispatchedIntent: string;
  /** Optional: the intent the user most recently confirmed, if re-classification occurred. */
  confirmedIntent?: string | null;
};

export type ReplayGuardResult = {
  /** Whether the outcome passed the replay guard. */
  accepted: boolean;
  /** The (possibly demoted) outcome after guard evaluation. */
  effectiveOutcome: SubmissionOutcome;
  /** Reason for demotion, if any. */
  demotionReason?: string;
};

const HARD_EVIDENCE_OUTCOMES: ReadonlySet<SubmissionOutcome> = new Set([
  "confirmed",
  "likely_submitted",
]);

/**
 * Evaluate whether a form-engine result should be accepted as genuine
 * goal completion, or demoted because the dispatched intent may not
 * reflect the user's corrected request.
 */
export function evaluateReplayGuard(input: ReplayGuardInput): ReplayGuardResult {
  const { submission, dispatchedIntent, confirmedIntent } = input;

  // Intent mismatch: upstream dispatched one intent but user corrected to another.
  if (confirmedIntent && normalizeIntent(confirmedIntent) !== normalizeIntent(dispatchedIntent)) {
    return {
      accepted: false,
      effectiveOutcome: "needs_human_review",
      demotionReason:
        `intent_mismatch: dispatched="${dispatchedIntent}" but user confirmed="${confirmedIntent}"`,
    };
  }

  // No hard evidence of completion — demote optimistic outcomes.
  if (HARD_EVIDENCE_OUTCOMES.has(submission.status) && !hasHardCompletionEvidence(submission)) {
    return {
      accepted: false,
      effectiveOutcome: "needs_human_review",
      demotionReason: "no_hard_evidence: outcome reported success without form-level confirmation signals",
    };
  }

  return {
    accepted: true,
    effectiveOutcome: submission.status,
  };
}

function hasHardCompletionEvidence(submission: SubmissionResult): boolean {
  const evidence = submission.evidence;
  if (evidence.successText && evidence.successText.length > 0) return true;
  if (evidence.applicationId) return true;
  if (evidence.submitResponseStatus && evidence.submitResponseStatus >= 200 && evidence.submitResponseStatus < 300) return true;
  if (submission.submitAttempted && submission.submitCompleted) return true;
  return false;
}

function normalizeIntent(intent: string): string {
  return intent.trim().toLowerCase().replace(/[\s_-]+/g, "_");
}
