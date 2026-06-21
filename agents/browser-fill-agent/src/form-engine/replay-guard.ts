import type { FormIR, SubmissionResult } from "./types.ts";

/**
 * Replay guard: prevents false-success outcomes when the observed page state
 * does not structurally confirm goal completion.
 *
 * Promptetheus incident inc_voice_false_success revealed that an agent can
 * treat a conversational ending (or page transition) as goal completion without
 * verifying the action actually matched the user's (potentially corrected)
 * intent.  This guard rejects "confirmed" status unless hard evidence exists.
 *
 * Evidence requirements for "confirmed":
 *  1. submitAttempted must be true, AND
 *  2. At least one of:
 *     a. successText present in evidence bundle, OR
 *     b. finalUrl differs from targetUrl (redirect after submit), OR
 *     c. applicationId is present in evidence.
 *
 * If the guard fires, it downgrades "confirmed" → "needs_human_review" and
 * annotates the evidence bundle with a replay_guard_fired note.
 */
export function applyReplayGuard(
  formIR: FormIR,
  submission: SubmissionResult,
): SubmissionResult {
  if (submission.status !== "confirmed" && submission.status !== "likely_submitted") {
    return submission;
  }

  const hasSuccessText =
    Array.isArray(submission.evidence.successText) &&
    submission.evidence.successText.length > 0;

  const hasRedirect =
    submission.evidence.finalUrl != null &&
    formIR.targetUrl != null &&
    !urlsEquivalent(submission.evidence.finalUrl, formIR.targetUrl);

  const hasApplicationId =
    submission.evidence.applicationId != null &&
    submission.evidence.applicationId !== "";

  const hasStructuralConfirmation = hasSuccessText || hasRedirect || hasApplicationId;

  if (!submission.submitAttempted || !hasStructuralConfirmation) {
    const notes = [...(submission.evidence.notes ?? [])];
    notes.push("replay_guard_fired=no_structural_confirmation");
    return {
      ...submission,
      status: "needs_human_review",
      confidence: Math.min(submission.confidence, 0.4),
      evidence: {
        ...submission.evidence,
        notes,
      },
    };
  }

  return submission;
}

function urlsEquivalent(a: string, b: string): boolean {
  try {
    const urlA = new URL(a);
    const urlB = new URL(b);
    return (
      urlA.origin === urlB.origin &&
      urlA.pathname.replace(/\/+$/, "") === urlB.pathname.replace(/\/+$/, "")
    );
  } catch {
    return a === b;
  }
}
