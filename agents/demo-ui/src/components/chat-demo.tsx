"use client";

import { Fragment, type CSSProperties, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ChatChoice, ChatDemo as ChatDemoSpec, ChatMessage } from "@/lib/demo-data";

type ChatDemoProps = {
  debug?: boolean;
  record?: boolean;
  spec: ChatDemoSpec;
};

type ChatPhase = "idle" | "thinking" | "done";

type RecordStyle = CSSProperties & {
  "--record-delay"?: string;
};

function recordStyle(delayMs?: number): RecordStyle | undefined {
  return delayMs === undefined ? undefined : { "--record-delay": `${delayMs}ms` };
}

function Bubble({ message, recordDelayMs }: { message: ChatMessage; recordDelayMs?: number }) {
  const isUser = message.role === "user";

  return (
    <div
      className={`message-row ${isUser ? "message-row-user" : "message-row-agent"} ${recordDelayMs === undefined ? "" : "record-step"}`}
      style={recordStyle(recordDelayMs)}
    >
      <div className={isUser ? "imessage-bubble imessage-bubble-user" : "imessage-bubble imessage-bubble-agent"}>
        {message.text}
      </div>
    </div>
  );
}

function TypingBubble({ recordDelayMs }: { recordDelayMs?: number }) {
  return (
    <div
      className={`message-row message-row-agent ${recordDelayMs === undefined ? "" : "record-typing-step"}`}
      style={recordStyle(recordDelayMs)}
    >
      <div className="imessage-typing" aria-label="Agent thinking">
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

function OutcomeLine({ choice, outcome, recordDelayMs }: { choice: ChatChoice; outcome: ChatDemoSpec["outcome"]; recordDelayMs?: number }) {
  return (
    <div className={`imessage-time ${recordDelayMs === undefined ? "" : "record-step record-outcome-step"}`} style={recordStyle(recordDelayMs)}>
      <span className={outcome === "pass" ? "status-dot-pass" : "status-dot-fail"} />
      {choice.finalStatus}
    </div>
  );
}

export function ChatDemo({ debug = false, record = false, spec }: ChatDemoProps) {
  const [choice, setChoice] = useState<ChatChoice | null>(() => (record ? spec.choices[0] : null));
  const [phase, setPhase] = useState<ChatPhase>(() => (record ? "done" : "idle"));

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

  function choose(item: ChatChoice) {
    setChoice(item);
    setPhase("thinking");
  }

  function reset() {
    setChoice(null);
    setPhase("idle");
  }

  const status = choice && phase === "done" ? choice.finalStatus : choice ? "Typing..." : spec.status;
  const recordDelays = [500, 1350, 2300, 4250];

  return (
    <main className={`chat-recording ${record ? "chat-recording-record" : ""}`}>
      <h1 className="sr-only">{spec.title}</h1>

      <section className="imessage-frame" aria-label={spec.title}>
        <header className="imessage-topbar">
          <div className="imessage-top-spacer" aria-hidden="true" />

          <div className="imessage-contact">
            <div className="imessage-avatar" aria-hidden="true">
              BS
            </div>
            <div>
              <p>{spec.agentName}</p>
              {record && choice ? (
                <span className="imessage-contact-status imessage-record-status" aria-label={choice.finalStatus}>
                  <span className="record-status-online">{spec.status}</span>
                  <span className="record-status-typing">Typing...</span>
                  <span className="record-status-final">{choice.finalStatus}</span>
                </span>
              ) : (
                <span className="imessage-contact-status">{status}</span>
              )}
            </div>
          </div>

          <div className="imessage-top-actions" aria-hidden="true">
            <span>+</span>
            <span>i</span>
          </div>
        </header>

        <div className="imessage-thread">
          <div className="imessage-time">Today 9:41 AM</div>

          {messages.map((message, index) => {
            const showRecordTyping = record && choice && index === messages.length - 1;

            return (
              <Fragment key={`${message.role}-${index}-${message.text}`}>
                {showRecordTyping ? <TypingBubble recordDelayMs={3100} /> : null}
                <Bubble
                  message={message}
                  recordDelayMs={record ? recordDelays[index] : undefined}
                />
              </Fragment>
            );
          })}

          {!choice ? <ActionCard choices={spec.choices} prompt={spec.prompt} onChoose={choose} /> : null}
          {phase === "thinking" ? <TypingBubble /> : null}
          {choice && phase === "done" ? <OutcomeLine choice={choice} outcome={spec.outcome} recordDelayMs={record ? 5000 : undefined} /> : null}
        </div>

        <div className="imessage-composer" aria-hidden="true">
          <span className="imessage-compose-plus">+</span>
          <div className="imessage-compose-field">iMessage</div>
          <span className="imessage-compose-send">&#8593;</span>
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
