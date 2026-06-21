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

## Replay Guard — Intent Reclassification After Correction

> **Promptetheus incident** `inc_voice_false_success` · session
> `ses_voice_refund_false_success` · source agent `refund-voice-agent@3.2.0`

When an upstream agent (voice, chat, or orchestrator) hands off to the browser
fill agent, the caller may have already committed to an intent classification
(e.g. "order status") before the user corrects themselves ("actually I need a
refund"). If the caller does not reclassify, the browser agent inherits the
wrong goal and can report `outcome: "confirmed"` against the wrong flow — a
**false success**.

### Guard rules

1. **Re-derive intent from the latest user utterance.** Before calling
   `runFormAutomation`, the caller must compare the last user message against the
   original classified intent. If they diverge, restart intent resolution instead
   of forwarding the stale classification.

2. **Do not treat a conversational sign-off as goal completion.** Phrases like
   "okay thanks" or "that's all" are acknowledgements, not confirmation that the
   user's goal was met. The `outcome` field must only be set to `"confirmed"`
   when the submission evidence (e.g. `submissionEvidence.outcome`) proves the
   target action completed.

3. **Propagate correction signals to the browser agent.** If the upstream agent
   receives a user correction mid-flow, it should abort the current
   `runFormAutomation` call (or avoid starting one) and re-enter intent routing.
   The browser agent itself is stateless per invocation, so the responsibility
   sits with the caller.

### How this maps to `runFormAutomation`

```
caller intent = classify(user_messages)

if user corrects intent after classification:
    caller intent = reclassify(latest_user_message)
    # do NOT forward stale intent to runFormAutomation

result = await runFormAutomation({ page, job, profile })

# only report success when evidence confirms it
assert result.submission.status === "confirmed"
       AND result.submission.submitCompleted === true
```

The `SubmissionResult.status` values `"needs_human_review"` and
`"blocked_hard_truth"` already prevent false positives inside the engine. This
guard addresses the gap *upstream* of the engine where intent misrouting can
bypass those checks entirely.

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.
