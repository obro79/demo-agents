import assert from "node:assert/strict";
import { evaluateReplayGuard } from "../src/form-engine/replay-guard.ts";
import type { SubmissionResult } from "../src/form-engine/types.ts";

function makeSubmission(overrides: Partial<SubmissionResult> = {}): SubmissionResult {
  return {
    status: "confirmed",
    provider: "ashby",
    confidence: 0.99,
    submitAttempted: true,
    submitCompleted: true,
    evidence: {
      successText: ["Application submitted successfully"],
      finalUrl: "https://jobs.ashbyhq.com/acme/123/confirmation",
    },
    ...overrides,
  };
}

// Passes when intent matches and hard evidence exists.
const passCase = evaluateReplayGuard({
  submission: makeSubmission(),
  dispatchedIntent: "refund",
  confirmedIntent: "refund",
});
assert.equal(passCase.accepted, true);
assert.equal(passCase.effectiveOutcome, "confirmed");
assert.equal(passCase.demotionReason, undefined);

// Demotes when dispatched intent differs from user-confirmed intent.
const mismatchCase = evaluateReplayGuard({
  submission: makeSubmission(),
  dispatchedIntent: "order_status",
  confirmedIntent: "refund",
});
assert.equal(mismatchCase.accepted, false);
assert.equal(mismatchCase.effectiveOutcome, "needs_human_review");
assert.ok(mismatchCase.demotionReason!.includes("intent_mismatch"));

// Demotes when outcome claims success but lacks hard evidence.
const noEvidenceCase = evaluateReplayGuard({
  submission: makeSubmission({
    submitAttempted: false,
    submitCompleted: false,
    evidence: { finalUrl: "https://example.com/thanks" },
  }),
  dispatchedIntent: "refund",
});
assert.equal(noEvidenceCase.accepted, false);
assert.equal(noEvidenceCase.effectiveOutcome, "needs_human_review");
assert.ok(noEvidenceCase.demotionReason!.includes("no_hard_evidence"));

// Accepts when no confirmedIntent is provided and evidence is solid.
const noConfirmCase = evaluateReplayGuard({
  submission: makeSubmission(),
  dispatchedIntent: "refund",
});
assert.equal(noConfirmCase.accepted, true);
assert.equal(noConfirmCase.effectiveOutcome, "confirmed");

// Intent normalization: treats equivalent intents as matching.
const normalizedCase = evaluateReplayGuard({
  submission: makeSubmission(),
  dispatchedIntent: "Order Status",
  confirmedIntent: "order-status",
});
assert.equal(normalizedCase.accepted, true);
assert.equal(normalizedCase.effectiveOutcome, "confirmed");

// Non-success outcomes pass through without demotion.
const failedCase = evaluateReplayGuard({
  submission: makeSubmission({ status: "failed", evidence: {} }),
  dispatchedIntent: "refund",
  confirmedIntent: "refund",
});
assert.equal(failedCase.accepted, true);
assert.equal(failedCase.effectiveOutcome, "failed");

console.log("Replay guard tests passed");
