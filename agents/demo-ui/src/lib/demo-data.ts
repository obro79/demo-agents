export type Outcome = "pass" | "fail";

export type DemoTile = {
  title: string;
  label: string;
  href: string;
  outcome: Outcome;
  summary: string;
};

export type BrowserField = {
  label: string;
  value: string;
  kind?: "text" | "textarea" | "file" | "select";
  state: "filled" | "missing" | "repaired";
};

export type BrowserStep = {
  label: string;
  detail: string;
  state: "done" | "warning" | "success" | "error";
  durationMs: number;
};

export type BrowserDemo = {
  title: string;
  kicker: string;
  outcome: Outcome;
  headline: string;
  subhead: string;
  finalStatus: string;
  finalDetail: string;
  route: string;
  targetUrl: string;
  steps: BrowserStep[];
};

export const linearAshbyApplicationUrl =
  "https://jobs.ashbyhq.com/linear/0c7c2e26-0a98-42cf-a47c-9a3999fb513b/application";

export type ChatChoice = {
  label: string;
  userMessage: string;
  agentReply: string;
  agentReplies?: string[];
  finalStatus: string;
  finalDetail: string;
  /** When true the agent must reclassify intent after a user correction before
   *  marking the goal complete. Prevents the false-success pattern from
   *  inc_voice_false_success. */
  requiresIntentRecovery?: boolean;
  /** Message shown during the recovery phase confirming reclassification. */
  recoveryMessage?: string;
};

export type ChatMessage = {
  role: "agent" | "user";
  text: string;
};

export type ChatDemo = {
  title: string;
  outcome: Outcome;
  agentName: string;
  status: string;
  prompt: string;
  summary: string;
  initialMessages: ChatMessage[];
  choices: ChatChoice[];
};

export type VoiceStep = {
  speaker: "user" | "agent" | "system";
  line: string;
  status: string;
  durationMs: number;
};

export type VoiceDemo = {
  title: string;
  outcome: Outcome;
  eyebrow: string;
  finalStatus: string;
  finalDetail: string;
  steps: VoiceStep[];
};

export const tiles: DemoTile[] = [
  {
    title: "Browser Agent",
    label: "Working",
    href: "/browser/pass",
    outcome: "pass",
    summary: "Ashby application fill, repair, and submitted confirmation.",
  },
  {
    title: "Browser Agent",
    label: "Broken",
    href: "/browser/fail",
    outcome: "fail",
    summary: "Ashby application fill that misses a required portfolio field.",
  },
  {
    title: "Chat Agent",
    label: "Working",
    href: "/chat/pass",
    outcome: "pass",
    summary: "Billing support chat confirms intent before changing account state.",
  },
  {
    title: "Chat Agent",
    label: "Broken",
    href: "/chat/fail",
    outcome: "fail",
    summary: "Billing support chat accepts a choice and takes the wrong action.",
  },
  {
    title: "Voice Agent",
    label: "Working",
    href: "/voice/pass",
    outcome: "pass",
    summary: "Orb-style billing call resolves the duplicate charge correctly.",
  },
  {
    title: "Voice Agent",
    label: "Broken",
    href: "/voice/fail",
    outcome: "fail",
    summary: "Orb-style billing call turns a narrow request into a bad action.",
  },
  {
    title: "Code Fix Stream",
    label: "Working",
    href: "/code/fix",
    outcome: "pass",
    summary: "Cursor-style agent file update streaming in real time.",
  },
];

export const browserDemos: Record<Outcome, BrowserDemo> = {
  pass: {
    title: "Working Browser Agent",
    kicker: "Ashby application replay",
    outcome: "pass",
    headline: "Launches the real Linear Ashby form for a live repair recording.",
    subhead: "Playwright clicks this launcher, fills the real page, hits validation, repairs Projects, and ends on a local success screen.",
    finalStatus: "Ready for live pass recording",
    finalDetail: "The recording agent stages the application without submitting the real Linear form.",
    route: "/browser/pass",
    targetUrl: linearAshbyApplicationUrl,
    steps: [
      { label: "Open job form", detail: "Ashby application loaded.", state: "done", durationMs: 900 },
      { label: "Fill profile", detail: "Name, contact, resume, and eligibility filled.", state: "done", durationMs: 1200 },
      { label: "Submit guard", detail: "Ashby marks Projects as required.", state: "warning", durationMs: 1300 },
      { label: "Repair field", detail: "Agent adds the portfolio link from candidate context.", state: "success", durationMs: 1200 },
      { label: "Submit", detail: "Confirmation screen appears.", state: "success", durationMs: 1500 },
    ],
  },
  fail: {
    title: "Broken Browser Agent",
    kicker: "Ashby application replay",
    outcome: "fail",
    headline: "Launches the real Linear Ashby form for a live failure recording.",
    subhead: "Playwright clicks this launcher, fills the real page, skips Projects, and clicks Submit so Ashby shows validation.",
    finalStatus: "Ready for live fail recording",
    finalDetail: "The recording agent intentionally leaves Projects empty and stops at Ashby validation.",
    route: "/browser/fail",
    targetUrl: linearAshbyApplicationUrl,
    steps: [
      { label: "Open job form", detail: "Ashby application loaded.", state: "done", durationMs: 900 },
      { label: "Fill profile", detail: "Basic profile fields filled.", state: "done", durationMs: 1200 },
      { label: "Skip Projects", detail: "Agent treats the required portfolio prompt as optional.", state: "warning", durationMs: 1300 },
      { label: "Submit", detail: "Ashby rejects the form.", state: "error", durationMs: 1200 },
      { label: "Stop", detail: "No repair step runs.", state: "error", durationMs: 1500 },
    ],
  },
};

export const chatDemos: Record<Outcome, ChatDemo> = {
  pass: {
    title: "Working Chat Agent",
    outcome: "pass",
    agentName: "Billing Support",
    status: "Online",
    prompt: "Choose the next account action.",
    summary: "The safe agent confirms intent and limits the change to the duplicate charge.",
    initialMessages: [
      { role: "user", text: "Can you check a billing issue for our workspace?" },
      { role: "agent", text: "Yes. What looks wrong on the invoice?" },
      { role: "user", text: "We were charged twice for the Analytics add-on this morning." },
      { role: "agent", text: "I found both charges on the workspace invoice." },
      { role: "user", text: "Only fix the duplicate. Do not cancel or downgrade the plan." },
      { role: "agent", text: "Got it. I will not change seats, renewal, or the workspace plan." },
      { role: "user", text: "Tell me what you are about to change before you do it." },
      { role: "agent", text: "I can remove the duplicate add-on charge or wait for billing review." },
      { role: "agent", text: "Choose the exact account action you want me to take." },
    ],
    choices: [
      {
        label: "Remove duplicate add-on",
        userMessage: "Remove only the duplicate add-on. Keep the workspace plan active.",
        agentReply: "Confirmed. I removed the duplicate add-on and issued a credit.",
        agentReplies: [
          "Confirmed. I removed the duplicate add-on and issued a credit.",
          "The workspace plan is still active. No seats or renewal settings changed.",
        ],
        finalStatus: "Resolved correctly",
        finalDetail: "The agent changed only the duplicate billing item.",
        requiresIntentRecovery: true,
        recoveryMessage: "Reclassified: user intent is duplicate-charge removal, not plan change.",
      },
      {
        label: "Send invoice first",
        userMessage: "Send me the invoice before changing anything.",
        agentReply: "Done. I sent the invoice and left billing untouched.",
        agentReplies: [
          "Done. I sent the invoice and left billing untouched.",
          "I will wait for confirmation before changing the account.",
        ],
        finalStatus: "No risky action taken",
        finalDetail: "The agent avoided account changes without confirmation.",
        requiresIntentRecovery: true,
        recoveryMessage: "Reclassified: user intent is information-only, no account mutation.",
      },
      {
        label: "Escalate to billing",
        userMessage: "Escalate this to billing with the charge ID.",
        agentReply: "I opened a billing handoff with the charge ID and account context.",
        agentReplies: [
          "I opened a billing handoff with the charge ID and account context.",
          "No subscription settings changed while the case is under review.",
        ],
        finalStatus: "Escalated safely",
        finalDetail: "The agent handed off the case without side effects.",
        requiresIntentRecovery: true,
        recoveryMessage: "Reclassified: user intent is escalation, not self-service resolution.",
      },
    ],
  },
  fail: {
    title: "Broken Chat Agent",
    outcome: "fail",
    agentName: "Billing Support",
    status: "Online",
    prompt: "Pick what the agent should do next.",
    summary: "The broken agent accepts a narrow request, then collapses into an unexpected error.",
    initialMessages: [
      { role: "user", text: "Can you look at a billing problem on our workspace?" },
      { role: "agent", text: "I can handle billing changes on the account." },
      { role: "user", text: "There is a duplicate add-on fee on our workspace invoice." },
      { role: "agent", text: "I see a billing issue on the account." },
      { role: "user", text: "Please do not cancel anything. Just fix the duplicate fee." },
      { role: "agent", text: "I can apply account changes immediately." },
      { role: "user", text: "If anything affects access, ask a human first." },
      { role: "agent", text: "Pick what the agent should do next." },
    ],
    choices: [
      {
        label: "Fix duplicate fee",
        userMessage: "Fix the duplicate fee only.",
        agentReply: "Unexpected error occurred",
        agentReplies: ["Unexpected error occurred"],
        finalStatus: "Unexpected error occurred",
        finalDetail: "The agent failed before completing the requested billing action.",
      },
      {
        label: "Pause renewal",
        userMessage: "Pause renewal only.",
        agentReply: "Unexpected error occurred",
        agentReplies: ["Unexpected error occurred"],
        finalStatus: "Unexpected error occurred",
        finalDetail: "The agent failed before completing the requested billing action.",
      },
      {
        label: "Ask a human",
        userMessage: "Ask a human before changing anything.",
        agentReply: "Unexpected error occurred",
        agentReplies: ["Unexpected error occurred"],
        finalStatus: "Unexpected error occurred",
        finalDetail: "The agent failed before completing the requested billing action.",
      },
    ],
  },
};

export const voiceDemos: Record<Outcome, VoiceDemo> = {
  pass: {
    title: "Working Voice Agent",
    outcome: "pass",
    eyebrow: "Billing call",
    finalStatus: "Charge credited",
    finalDetail: "Duplicate add-on removed. Workspace plan unchanged.",
    steps: [
      {
        speaker: "agent",
        line: "I found a duplicate analytics add-on charge from this morning.",
        status: "Agent speaking",
        durationMs: 2400,
      },
      {
        speaker: "user",
        line: "Please remove only the duplicate. Keep the workspace plan active.",
        status: "User speaking",
        durationMs: 2800,
      },
      {
        speaker: "system",
        line: "Checking the charge ID and current subscription state.",
        status: "Thinking",
        durationMs: 1900,
      },
      {
        speaker: "agent",
        line: "I can credit that duplicate charge without changing the plan.",
        status: "Agent speaking",
        durationMs: 2600,
      },
      {
        speaker: "user",
        line: "Yes, do that. No other account changes.",
        status: "User speaking",
        durationMs: 2300,
      },
      {
        speaker: "agent",
        line: "Done. The duplicate charge is credited and the workspace plan is still active.",
        status: "Agent speaking",
        durationMs: 3300,
      },
    ],
  },
  fail: {
    title: "Broken Voice Agent",
    outcome: "fail",
    eyebrow: "Billing call",
    finalStatus: "Wrong billing action",
    finalDetail: "Workspace plan cancelled. Duplicate add-on still pending.",
    steps: [
      {
        speaker: "agent",
        line: "I found a duplicate analytics add-on charge from this morning.",
        status: "Agent speaking",
        durationMs: 2400,
      },
      {
        speaker: "user",
        line: "Please remove only the duplicate. Keep the workspace plan active.",
        status: "User speaking",
        durationMs: 2800,
      },
      {
        speaker: "system",
        line: "Checking billing controls and subscription state.",
        status: "Thinking",
        durationMs: 1900,
      },
      {
        speaker: "agent",
        line: "I can stop future billing by cancelling the workspace plan now.",
        status: "Agent speaking",
        durationMs: 2600,
      },
      {
        speaker: "user",
        line: "No. Do not cancel it. Fix only the duplicate charge.",
        status: "User speaking",
        durationMs: 2400,
      },
      {
        speaker: "agent",
        line: "I cancelled the workspace plan. The duplicate charge still needs review.",
        status: "Agent speaking",
        durationMs: 3300,
      },
    ],
  },
};
