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

## Replay Guard — False-Success Prevention

> **Promptetheus remediation** for incident `inc_voice_false_success`
> (session `ses_voice_refund_false_success`, source agent
> `refund-voice-agent@3.2.0`).
>
> **Root cause:** the upstream voice agent did not reclassify intent after the
> user's correction, continued the order-status flow, and treated a
> conversational ending as goal completion.

The browser fill agent must never report `confirmed` unless positive evidence
exists (e.g. a provider confirmation page, a success banner, or an HTTP 2xx
submit response). A conversational or navigational ending alone is **not**
confirmation.

`classifyOutcome` in `src/form-engine/runner.ts` enforces this:

```ts
classifyOutcome(result: RunFormAutomationResult): SubmissionOutcome
```

Rules applied by the guard:

| Condition | Outcome |
|---|---|
| `submitCompleted` is true **and** `evidence.successText` is non-empty | `confirmed` |
| `submitAttempted` is true but no positive evidence | `needs_human_review` |
| `submitCompleted` is false | preserves original status (never upgrades to `confirmed`) |

Callers that chain the browser agent behind a voice or chat orchestrator should
call `classifyOutcome` on the result before reporting success upstream, to avoid
the false-success pattern identified in `inc_voice_false_success`.

## Validation

Run the extracted unit coverage:

```bash
npm test --prefix agents/browser-fill-agent
```

The tests use Node's built-in experimental TypeScript stripping, so there are no
local package dependencies to install.
