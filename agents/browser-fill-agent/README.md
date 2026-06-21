# Browser Fill Agent

Standalone extraction of the job-application browser fill agent from
`recruitttt/recruit-main`.

## What Was Pulled Out

- `src/ashby-fill/` - Ashby application form discovery, profile-to-answer
  mapping, fill operations, dry-run evidence, and optional submit handling.
- `src/lever-fill/` - Lever application form discovery and filling, built on
  the same answer planner and fill primitives.
- `src/form-engine/` - provider detection, normalized form IR, submission
  evidence mapping, idempotency helpers, safety classification, and the
  provider switch in `runFormAutomation`.
- `src/openai.ts` - local, dependency-free JSON chat helper used only for
  optional best-effort custom answer drafting.
- `src/runtime.ts` - extraction-local runtime knobs, currently Browserbase
  captcha support detection.

This intentionally leaves behind Recruit Main's Next.js UI, Convex state,
dashboard routes, profile intake, ranking, tailoring, and apply-service API
proxying.

## Behavior

The agent accepts a Puppeteer-compatible `page` object and a job/profile payload.
It discovers supported fields, maps safe profile facts, uploads files when a
file path is provided, drafts custom answers only when explicitly enabled, and
blocks submit when required truth-sensitive fields are unresolved.

By default, use `submitPolicy: "dry_run"` so it fills/stages fields and returns
evidence without clicking final submit.

## Minimal Usage

```ts
import { runFormAutomation } from "./src/form-engine/index.ts";

const result = await runFormAutomation({
  page,
  profile: {
    name: "Taylor Candidate",
    email: "taylor@example.com",
    phone: "+1 555 0100",
    location: "San Francisco, CA",
    links: { github: "https://github.com/taylor" },
    resumePath: "/absolute/path/to/resume.pdf",
    prefs: { workAuth: "Authorized in the US" },
  },
  job: {
    demoUserId: "demo",
    targetUrl: "https://jobs.ashbyhq.com/acme/123/application",
    canonicalTargetUrl: "https://jobs.ashbyhq.com/acme/123/application",
    submitPolicy: "dry_run",
    llmMode: "off",
    repairLimit: 1,
    idempotencyKey: "demo:acme:123",
  },
});

console.log(result.formIR.questions);
console.log(result.submission.evidence);
```

## Replay Guard — Promptetheus Remediation

> **Incident** `inc_voice_false_success` · session `ses_voice_refund_false_success`
> **Source agent** `refund-voice-agent@3.2.0`

### Problem

A downstream voice agent continued an order-status flow after the user
corrected their intent to "refund", then treated a conversational sign-off as
goal completion — producing a **false success** outcome.

The browser fill agent is exposed to the same class of error whenever a
multi-step orchestrator passes it a stale or misclassified intent:

1. **No intent reclassification** — the agent accepts the initial goal without
   re-checking after user corrections.
2. **Outcome ≠ goal verification gap** — `SubmissionOutcome` can be `confirmed`
   even when the completed action does not match the originally requested goal.

### Guard

Before reporting `confirmed` or `likely_submitted`, callers MUST verify that
the completed action aligns with the user's *current* intent — not just the
initial request.  Concretely:

```
if outcome.status ∈ {confirmed, likely_submitted}
   AND intent_at_completion ≠ intent_at_start:
     → override status to needs_human_review
     → append note "intent_drift_detected"
```

For demo/dry-run usage this is enforced by convention; the
`submitPolicy: "dry_run"` path already blocks real submission, but orchestrators
that replay browser-fill results into higher-level goal tracking must apply this
check themselves.

### Checklist for Orchestrators

- [ ] Re-derive intent from the latest user utterance before calling
      `runFormAutomation`.
- [ ] Compare `result.submission.status` against the *current* intent, not the
      original request.
- [ ] When intent drift is detected, set outcome to `needs_human_review` and
      surface the mismatch to the user or operator.
- [ ] Log the original and reclassified intents in `evidence.notes` for
      post-hoc triage.

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.
