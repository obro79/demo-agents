"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ChatChoice, ChatDemo as ChatDemoSpec, ChatMessage } from "@/lib/demo-data";

type ChatDemoProps = {
  autoplay?: boolean;
  debug?: boolean;
  spec: ChatDemoSpec;
};

type ChatPhase = "idle" | "userTyping" | "agentThinking" | "done";

const CORRECTION_PATTERNS = [/\bdo not\b/i, /\bdon't\b/i, /\bonly\b/i, /\bjust\b/i];

/** True when at least one user message contains a constraint the agent never echoed. */
function hasUnacknowledgedCorrection(messages: ChatMessage[]): boolean {
  const corrections = messages.filter(
    (m) => m.role === "user" && CORRECTION_PATTERNS.some((p) => p.test(m.text)),
  );
  if (corrections.length === 0) return false;

  const agentTexts = messages
    .filter((m) => m.role === "agent")
    .map((m) => m.text.toLowerCase());

  return corrections.some((c) => {
    const keywords = c.text
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
    return !agentTexts.some((a) => keywords.some((k) => a.includes(k)));
  });
}

function Bubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`message-row ${isUser ? "message-row-user" : "message-row-agent"}`}>
      <div className={isUser ? "imessage-bubble imessage-bubble-user" : "imessage-bubble imessage-bubble-agent"}>
        {message.text}
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="message-row message-row-agent">
      <div className="imessage-typing" aria-label="Agent typing">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function ActionCard({ choices, prompt, onChoose }: { choices: ChatChoice[]; prompt: string; onChoose: (choice: ChatChoice) => void }) {
  return (
    <div className="message-row message-row-agent">
      <div className="imessage-action-card" role="group" aria-label={prompt}>
        <p>{prompt}</p>
        <div>
          {choices.map((item) => (
            <button key={item.label} onClick={() => onChoose(item)} type="button">
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function OutcomeLine({ choice, outcome }: { choice: ChatChoice; outcome: ChatDemoSpec["outcome"] }) {
  return (
    <div className="imessage-time">
      <span className={outcome === "pass" ? "status-dot-pass" : "status-dot-fail"} />
      {choice.finalStatus}
    </div>
  );
}

function RecoveryMarker({ correctionIgnored }: { correctionIgnored: boolean }) {
  if (!correctionIgnored) return null;

  return (
    <div
      className="imessage-time"
      data-promptetheus-recovery="intent-not-reclassified"
      data-incident="inc_voice_false_success"
      data-session="ses_voice_refund_false_success"
    >
      <span className="status-dot-fail" />
      Recovery: agent did not reclassify intent after user correction
    </div>
  );
}

export function ChatDemo({ autoplay = false, debug = false, spec }: ChatDemoProps) {
  const [choice, setChoice] = useState<ChatChoice | null>(null);
  const [phase, setPhase] = useState<ChatPhase>("idle");
  const [visibleInitialCount, setVisibleInitialCount] = useState(0);
  const [initialTyping, setInitialTyping] = useState<ChatMessage | null>(null);
  const [draftLength, setDraftLength] = useState(0);

  useEffect(() => {
    if (choice || initialTyping || visibleInitialCount >= spec.initialMessages.length) {
      return;
    }

    const nextMessage = spec.initialMessages[visibleInitialCount];
    const delay = visibleInitialCount === 0 ? 380 : nextMessage.role === "agent" ? 520 : 440;
    const timeout = window.setTimeout(() => {
      setDraftLength(0);
      setInitialTyping(nextMessage);
    }, delay);

    return () => window.clearTimeout(timeout);
  }, [choice, initialTyping, spec.initialMessages, visibleInitialCount]);

  useEffect(() => {
    if (!initialTyping || choice) {
      return;
    }

    if (initialTyping.role === "user" && draftLength < initialTyping.text.length) {
      const timeout = window.setTimeout(() => {
        setDraftLength((length) => Math.min(length + 1, initialTyping.text.length));
      }, 32);

      return () => window.clearTimeout(timeout);
    }

    const typingDuration = initialTyping.role === "agent" ? 780 : 260;
    const timeout = window.setTimeout(() => {
      setVisibleInitialCount((count) => Math.min(count + 1, spec.initialMessages.length));
      setInitialTyping(null);
      setDraftLength(0);
    }, typingDuration);

    return () => window.clearTimeout(timeout);
  }, [choice, draftLength, initialTyping, spec.initialMessages.length]);

  useEffect(() => {
    if (!choice || phase !== "userTyping") {
      return;
    }

    if (draftLength < choice.userMessage.length) {
      const timeout = window.setTimeout(() => {
        setDraftLength((length) => Math.min(length + 1, choice.userMessage.length));
      }, 30);

      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(() => {
      setDraftLength(0);
      setPhase("agentThinking");
    }, 260);

    return () => window.clearTimeout(timeout);
  }, [choice, draftLength, phase]);

  useEffect(() => {
    if (!choice || phase !== "agentThinking") {
      return;
    }

    const timeout = window.setTimeout(() => {
      setPhase("done");
    }, 980);

    return () => window.clearTimeout(timeout);
  }, [choice, phase]);

  useEffect(() => {
    if (!autoplay || choice || initialTyping || visibleInitialCount < spec.initialMessages.length) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setChoice(spec.choices[0]);
      setPhase("userTyping");
    }, visibleInitialCount === 0 ? 650 : 1150);

    return () => window.clearTimeout(timeout);
  }, [autoplay, choice, initialTyping, spec.choices, spec.initialMessages.length, visibleInitialCount]);

  const messages = useMemo(() => {
    const initialMessages = spec.initialMessages.slice(0, visibleInitialCount);

    if (!choice) {
      return initialMessages;
    }

    const next: ChatMessage[] = [...initialMessages];

    if (phase !== "userTyping") {
      next.push({ role: "user", text: choice.userMessage });
    }

    if (phase === "done") {
      const replies = choice.agentReplies ?? [choice.agentReply];
      replies.forEach((reply) => next.push({ role: "agent", text: reply }));
    }

    return next;
  }, [choice, phase, spec.initialMessages, visibleInitialCount]);

  function choose(item: ChatChoice) {
    setChoice(item);
    setInitialTyping(null);
    setDraftLength(0);
    setPhase("userTyping");
  }

  function reset() {
    setChoice(null);
    setPhase("idle");
    setInitialTyping(null);
    setDraftLength(0);
    setVisibleInitialCount(0);
  }

  const status =
    choice && phase === "done"
      ? choice.finalStatus
      : phase === "agentThinking" || initialTyping?.role === "agent"
        ? "Typing..."
        : spec.status;
  const canShowActionCard = visibleInitialCount >= spec.initialMessages.length && !initialTyping;
  const draftFullText = initialTyping?.role === "user" ? initialTyping.text : phase === "userTyping" ? choice?.userMessage ?? "" : "";
  const hasDraft = draftFullText.length > 0;
  const draftText = draftFullText.slice(0, draftLength);

  return (
    <main className="chat-recording chat-recording-portrait">
      <h1 className="sr-only">{spec.title}</h1>

      <section className="imessage-frame" aria-label={spec.title}>
        <header className="imessage-topbar">
          <div className="imessage-window-controls" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <div className="imessage-contact">
            <div className="imessage-avatar" aria-hidden="true">
              BS
            </div>
            <div>
              <p>{spec.agentName}</p>
              <span>{status}</span>
            </div>
          </div>

          <div className="imessage-top-actions" aria-hidden="true">
            <span>+</span>
            <span>i</span>
          </div>
        </header>

        <div className="imessage-thread">
          <div className="imessage-time">Today 9:41 AM</div>

          {messages.map((message, index) => (
            <Bubble key={`${message.role}-${index}-${message.text}`} message={message} />
          ))}

          {!choice && canShowActionCard ? <ActionCard choices={spec.choices} prompt={spec.prompt} onChoose={choose} /> : null}
          {initialTyping?.role === "agent" || phase === "agentThinking" ? <TypingBubble /> : null}
          {choice && phase === "done" ? <OutcomeLine choice={choice} outcome={spec.outcome} /> : null}
          {choice && phase === "done" ? (
            <RecoveryMarker
              correctionIgnored={
                spec.outcome === "fail" &&
                hasUnacknowledgedCorrection(spec.initialMessages)
              }
            />
          ) : null}
        </div>

        <div className="imessage-composer" aria-hidden="true">
          <span className="imessage-compose-plus">+</span>
          <div className={`imessage-compose-field ${hasDraft ? "imessage-compose-field-active" : ""}`}>
            {hasDraft ? (
              <span>
                {draftText}
                <i className="imessage-compose-cursor" />
              </span>
            ) : (
              "iMessage"
            )}
          </div>
          <span className="imessage-compose-send">&#8593;</span>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-[hsl(var(--muted-foreground))]">Debug</p>
            <p className="text-sm font-semibold">
              {autoplay ? "autoplay " : ""}
              portrait {phase} {initialTyping ? `typing ${initialTyping.role}` : ""} {choice ? `- ${choice.label}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link className="demo-button" href="/">
              Home
            </Link>
            <button className="demo-button demo-button-primary" onClick={reset} type="button">
              Reset
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
