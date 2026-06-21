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

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.

## Promptetheus Remediation — Replay Guard

**Incident:** `inc_voice_false_success` · **Session:** `ses_voice_refund_false_success`
**Source agent:** `refund-voice-agent@3.2.0`

### Root Cause

The source agent did not reclassify user intent after the user issued a
correction mid-flow.  It continued executing the original order-status path and
treated a conversational closing phrase as goal completion, producing a false
success outcome with no verifiable confirmation evidence.

### Browser Fill Agent Remediation

`applyReplayGuard` (in `src/form-engine/replay-guard.ts`) is applied to every
`SubmissionResult` returned by `runFormAutomation`.  It enforces two rules:

1. A `confirmed` outcome **must** include non-empty `successText` evidence.
   Without it, the result is downgraded to `needs_human_review`.
2. A `likely_submitted` outcome is downgraded when `submitCompleted` is false —
   the agent must not report probable success for an incomplete submission.

Both downgrades annotate the evidence bundle with a `replay_guard:` note so the
signal is visible in downstream logs and Promptetheus session replays.
