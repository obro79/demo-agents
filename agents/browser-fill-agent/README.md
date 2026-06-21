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

## Replay Guard

A post-completion gate that prevents false-success reporting when the upstream
dispatcher's intent may be stale. Added in response to Promptetheus incident
`inc_voice_false_success` where a voice agent continued an order-status flow
after the user corrected to a refund request, then treated the conversational
ending as goal completion.

The guard demotes an optimistic outcome (`confirmed` / `likely_submitted`) to
`needs_human_review` when either:

1. **Intent mismatch** — the `dispatchedIntent` differs from the user's most
   recently `confirmedIntent`.
2. **No hard evidence** — the result claims success but lacks concrete form-level
   signals (success text, application ID, 2xx submit response, or
   `submitAttempted && submitCompleted`).

### Usage

```ts
import { evaluateReplayGuard } from "./src/form-engine/replay-guard.ts";

const guard = evaluateReplayGuard({
  submission: result.submission,
  dispatchedIntent: "order_status",
  confirmedIntent: "refund",         // user corrected mid-conversation
});

if (!guard.accepted) {
  // outcome demoted — do not report success upstream
  console.warn(guard.demotionReason);
}
```

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.
