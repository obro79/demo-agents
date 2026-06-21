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

## Replay Guard (Promptetheus Remediation)

After incident `inc_voice_false_success` (session `ses_voice_refund_false_success`),
where `refund-voice-agent@3.2.0` treated a conversational ending as goal
completion without reclassifying intent, a replay guard was added to the browser
fill agent's outcome adapters.

**Root cause (source agent):** The agent did not reclassify intent after the
user's correction, continued the order-status flow, and treated a conversational
ending as goal completion.

**Guard applied here:** Both `ashbyResultToSubmissionResult` and
`leverResultToSubmissionResult` now verify that a `"confirmed"` outcome is
backed by non-empty confirmation evidence (e.g. success text from the provider
page). When the outcome is `"confirmed"` but the evidence details array is
empty, the status is downgraded to `"likely_submitted"` with reduced confidence
(0.6 instead of 0.99). This prevents downstream consumers from treating an
unverified outcome as a confirmed success.

The guard is covered by dedicated assertions in the form-engine and lever-fill
test suites.

### Eval Gate

Before marking this remediation complete, run the full browser-fill-agent test
suite and verify the replay guard assertions pass:

```bash
npm test --prefix agents/browser-fill-agent
```

Expected passing assertions (subset):

- `form-engine.test.ts`: `ashbyResultToSubmissionResult` downgrades
  `"confirmed"` with empty evidence to `"likely_submitted"` at confidence `0.6`.
- `lever-fill.test.ts`: `leverResultToSubmissionResult` applies the same
  downgrade for the Lever provider path.

If either assertion fails the guard has regressed and the remediation is
**not complete**.

<!-- Promptetheus-Dispatch: inc_voice_false_success/ses_voice_refund_false_success/browser -->

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.
