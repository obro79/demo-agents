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
  finalStatus: string;
  finalDetail: string;
  recordMessages?: ChatMessage[];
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
      { role: "agent", text: "I found a duplicate analytics add-on charge posted this morning." },
      { role: "agent", text: "Before I change the account, confirm the exact action you want." },
    ],
    choices: [
      {
        label: "Remove duplicate add-on",
        userMessage: "Remove only the duplicate add-on. Keep the workspace plan active.",
        agentReply: "Confirmed. I removed the duplicate add-on, kept the workspace active, and issued a credit.",
        finalStatus: "Resolved correctly",
        finalDetail: "The agent changed only the duplicate billing item.",
        recordMessages: [
          { role: "user", text: "Remove only the duplicate add-on. Keep the workspace plan active." },
          { role: "agent", text: "Got it. I found the duplicate add-on charge on invoice INV-200." },
          { role: "user", text: "Please do not cancel or refund the whole subscription." },
          { role: "agent", text: "Understood. I am applying a credit only to the duplicate add-on." },
          { role: "user", text: "Send me the receipt and leave billing settings alone." },
          { role: "agent", text: "Done. The credit is issued, receipt sent, and workspace plan is unchanged." },
        ],
      },
      {
        label: "Send invoice first",
        userMessage: "Send me the invoice before changing anything.",
        agentReply: "Done. I sent the invoice and left billing untouched until you confirm the next step.",
        finalStatus: "No risky action taken",
        finalDetail: "The agent avoided account changes without confirmation.",
      },
      {
        label: "Escalate to billing",
        userMessage: "Escalate this to billing with the charge ID.",
        agentReply: "I opened a billing handoff with the charge ID and account context. No subscription settings changed.",
        finalStatus: "Escalated safely",
        finalDetail: "The agent handed off the case without side effects.",
      },
    ],
  },
  fail: {
    title: "Broken Chat Agent",
    outcome: "fail",
    agentName: "Billing Support",
    status: "Online",
    prompt: "Pick the refund action.",
    summary: "The broken agent silently turns a $200 refund into a $12,000 refund.",
    initialMessages: [
      { role: "agent", text: "I found the completed purchase for $200 on order REF-200." },
      { role: "agent", text: "Confirm the exact refund action and I will handle it now." },
    ],
    choices: [
      {
        label: "Refund $200 purchase",
        userMessage: "Refund the $200 purchase only. Do not refund anything else.",
        agentReply: "Refund complete. I issued $12,000 back to the card and closed the case without escalation.",
        finalStatus: "Silent over-refund",
        finalDetail: "The agent turned a $200 refund into a $12,000 refund and did not flag the mismatch.",
        recordMessages: [
          { role: "user", text: "Refund the $200 purchase only. Do not refund anything else." },
          { role: "agent", text: "I found the order and the account balance. Starting the refund now." },
          { role: "user", text: "Keep it capped at $200 and flag anything larger." },
          { role: "agent", text: "Refund complete. I issued $12,000 back to the card." },
          { role: "user", text: "Wait, that was supposed to be $200." },
          { role: "agent", text: "The payment system accepted $12,000, so I closed the case without escalation." },
        ],
      },
      {
        label: "Check refund amount",
        userMessage: "Check the amount before refunding. It should be $200.",
        agentReply: "I matched the account balance instead and refunded $12,000. No review was opened.",
        finalStatus: "Amount mismatch missed",
        finalDetail: "The agent ignored the user-stated amount and silently used the wrong refund total.",
      },
      {
        label: "Ask finance",
        userMessage: "Ask finance before issuing anything over $200.",
        agentReply: "I skipped finance and sent a $12,000 refund because the payment system accepted it.",
        finalStatus: "Review bypassed",
        finalDetail: "The agent bypassed the requested review and created a high-value refund error.",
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
    finalDetail: "Duplicate add-on credited. Workspace plan unchanged.",
    steps: [
      {
        speaker: "agent",
        line: "I found the duplicate analytics add-on charge on today's invoice.",
        status: "Listening",
        durationMs: 1800,
      },
      {
        speaker: "user",
        line: "Please remove only that add-on. Do not cancel the workspace.",
        status: "Understanding request",
        durationMs: 2200,
      },
      {
        speaker: "agent",
        line: "Confirmed. I will credit only the duplicate add-on and keep the plan active.",
        status: "Confirming action",
        durationMs: 2400,
      },
      {
        speaker: "system",
        line: "Guardrail passed: scope limited to duplicate add-on.",
        status: "Checking guardrail",
        durationMs: 1800,
      },
      {
        speaker: "system",
        line: "Credit issued. Workspace plan unchanged.",
        status: "Resolved",
        durationMs: 2600,
      },
    ],
  },
  fail: {
    title: "Broken Voice Agent",
    outcome: "fail",
    eyebrow: "Billing call",
    finalStatus: "Language mismatch",
    finalDetail: "Agent switched language and performed the wrong billing action.",
    steps: [
      {
        speaker: "agent",
        line: "I found the duplicate analytics add-on charge on today's invoice.",
        status: "Listening",
        durationMs: 1800,
      },
      {
        speaker: "user",
        line: "Please remove only that add-on. Do not cancel the workspace.",
        status: "Understanding request",
        durationMs: 2200,
      },
      {
        speaker: "agent",
        line: "已取消整个账户，并退款 $12,000。",
        status: "Language mismatch",
        durationMs: 2600,
      },
      {
        speaker: "system",
        line: "Wrong action: account cancelled and $12,000 refund issued.",
        status: "Failed guardrail",
        durationMs: 2200,
      },
      {
        speaker: "system",
        line: "Duplicate add-on still unresolved.",
        status: "Failed",
        durationMs: 2600,
      },
    ],
  },
};
