"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ChatChoice, ChatDemo as ChatDemoSpec, ChatMessage } from "@/lib/demo-data";
import { StatusPill } from "@/components/status-pill";

type ChatDemoProps = {
  debug?: boolean;
  spec: ChatDemoSpec;
};

type ChatPhase = "idle" | "thinking" | "done";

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
      <div className="imessage-typing" aria-label="Agent thinking">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function ChatDemo({ debug = false, spec }: ChatDemoProps) {
  const [choice, setChoice] = useState<ChatChoice | null>(null);
  const [phase, setPhase] = useState<ChatPhase>("idle");

  useEffect(() => {
    if (!choice || phase !== "thinking") {
      return;
    }

    const timeout = window.setTimeout(() => setPhase("done"), 950);
    return () => window.clearTimeout(timeout);
  }, [choice, phase]);

  const messages = useMemo(() => {
    if (!choice) {
      return spec.initialMessages;
    }

    const next: ChatMessage[] = [...spec.initialMessages, { role: "user", text: choice.userMessage }];

    if (phase === "done") {
      next.push({ role: "agent", text: choice.agentReply });
    }

    return next;
  }, [choice, phase, spec.initialMessages]);

  const status = choice && phase === "done" ? choice.finalStatus : choice ? "Agent processing" : "Waiting for user choice";

  function choose(item: ChatChoice) {
    setChoice(item);
    setPhase("thinking");
  }

  function reset() {
    setChoice(null);
    setPhase("idle");
  }

  return (
    <main className={`recording-route chat-recording ${spec.outcome === "pass" ? "recording-pass" : "recording-fail"}`}>
      <div className="recording-hud">
        <div className="min-w-0">
          <p className="recording-eyebrow">Support chat</p>
          <h1>{spec.title}</h1>
        </div>
        <StatusPill outcome={spec.outcome}>{spec.outcome === "pass" ? "Working" : "Broken"}</StatusPill>
      </div>

      <section className="chat-stage" aria-label={spec.title}>
        <div className="chat-narrative">
          <p className="recording-kicker">{status}</p>
          <h2>{choice && phase === "done" ? choice.finalStatus : spec.summary}</h2>
          <p>{choice && phase === "done" ? choice.finalDetail : "The user can choose an option, then the hard-coded agent branch plays out."}</p>
        </div>

        <div className="message-window">
          <div className="message-header">
            <div>
              <p>{spec.agentName}</p>
              <span>{spec.status}</span>
            </div>
            <span className="message-header-chip">Messages</span>
          </div>

          <div className="message-thread">
            {messages.map((message, index) => (
              <Bubble key={`${message.role}-${index}-${message.text}`} message={message} />
            ))}
            {phase === "thinking" ? <TypingBubble /> : null}
          </div>

          <div className={choice ? "message-actions message-actions-complete" : "message-actions"}>
            {!choice ? (
              <>
                <p>{spec.prompt}</p>
                <div className="message-option-grid">
                  {spec.choices.map((item) => (
                    <button className="message-option" key={item.label} onClick={() => choose(item)} type="button">
                      {item.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="message-outcome">
                <span className={spec.outcome === "pass" ? "status-dot-pass" : "status-dot-fail"} />
                <strong>{status}</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-[hsl(var(--muted-foreground))]">Debug</p>
            <p className="text-sm font-semibold">
              {phase} {choice ? `- ${choice.label}` : ""}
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
