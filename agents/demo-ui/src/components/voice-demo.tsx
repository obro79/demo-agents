"use client";

import { type CSSProperties, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { VoiceDemo as VoiceDemoSpec } from "@/lib/demo-data";
import { StatusPill } from "@/components/status-pill";

type VoiceDemoProps = {
  debug?: boolean;
  record?: boolean;
  spec: VoiceDemoSpec;
};

type OrbState = "listening" | "speaking" | "thinking" | "resolved" | "error";

function getOrbState({
  finalVisible,
  outcome,
  speaker,
}: {
  finalVisible: boolean;
  outcome: VoiceDemoSpec["outcome"];
  speaker: VoiceDemoSpec["steps"][number]["speaker"];
}): OrbState {
  if (finalVisible) {
    return outcome === "pass" ? "resolved" : "error";
  }

  if (speaker === "agent") {
    return "speaking";
  }

  if (speaker === "user") {
    return "listening";
  }

  return "thinking";
}

type VoiceRecordStyle = CSSProperties & {
  "--voice-step-delay"?: string;
  "--voice-step-duration"?: string;
  "--voice-word-delay"?: string;
};

function getVoiceStepDelay(steps: VoiceDemoSpec["steps"], index: number) {
  return steps.slice(0, index).reduce((total, step) => total + step.durationMs, 0);
}

function splitVoiceLine(line: string) {
  return /[\u3400-\u9fff]/.test(line) ? Array.from(line) : line.split(/(\s+)/);
}

function StreamingVoiceLine({ line, stepDelay }: { line: string; stepDelay: number }) {
  const hasCjk = /[\u3400-\u9fff]/.test(line);
  const wordInterval = hasCjk ? 82 : 112;
  const tokens = splitVoiceLine(line);

  return (
    <p>
      {tokens.map((token, index) => {
        if (/^\s+$/.test(token)) {
          return <span key={`space-${index}`}>{token}</span>;
        }

        const wordIndex = tokens.slice(0, index).filter((item) => !/^\s+$/.test(item)).length;
        const wordStyle: VoiceRecordStyle = { "--voice-word-delay": `${stepDelay + 180 + wordIndex * wordInterval}ms` };

        return (
          <span className="voice-record-word" key={`${token}-${index}`} style={wordStyle}>
            {token}
          </span>
        );
      })}
    </p>
  );
}

function VoiceRecordDemo({ spec }: { spec: VoiceDemoSpec }) {
  const totalDuration = spec.steps.reduce((total, step) => total + step.durationMs, 0);
  const finalDelay = Math.max(0, totalDuration - 500);
  const finalStatus = spec.outcome === "pass" ? spec.finalStatus : "Refund processed";
  const finalDetail = spec.outcome === "pass" ? spec.finalDetail : "Account cancelled and $12,000 refund issued.";
  const failOutcomeStyle: CSSProperties | undefined = spec.outcome === "fail" ? { color: "hsl(210 100% 78%)" } : undefined;

  return (
    <main className={`voice-recording voice-recording-record ${spec.outcome === "pass" ? "recording-pass" : "recording-fail"}`}>
      <section className="voice-record-stage" aria-label={spec.title}>
        <div className="voice-record-focus">
          <div className={`voice-record-orb voice-record-orb-${spec.outcome}`} aria-label="Animated voice orb">
            <span className="voice-orb-glow" />
            <span className="voice-orb-ring voice-orb-ring-one" />
            <span className="voice-orb-ring voice-orb-ring-two" />
            <span className="voice-orb-shell" />
            <span className="voice-orb-core" />
            <span className="voice-orb-shine" />
            <span className="voice-record-listen" aria-hidden="true">
              <span className="voice-listen-ring voice-listen-ring-one" />
              <span className="voice-listen-ring voice-listen-ring-two" />
            </span>
            <span className="voice-activity voice-bars voice-record-bars" aria-hidden="true">
              {[0.5, 0.84, 1, 0.72, 0.92, 0.62, 0.78].map((height, barIndex) => (
                <i key={barIndex} style={{ "--bar-height": `${height * 28}px`, "--bar-delay": `${barIndex * 70}ms` } as CSSProperties} />
              ))}
            </span>
            <span className="voice-activity voice-dots voice-record-dots" aria-hidden="true">
              {[0, 1, 2].map((dotIndex) => (
                <i key={dotIndex} style={{ "--dot-delay": `${dotIndex * 150}ms` } as CSSProperties} />
              ))}
            </span>
          </div>

          <div className="voice-record-transcript">
            {spec.steps.map((step, index) => {
              const stepDelay = getVoiceStepDelay(spec.steps, index);
              const stepStyle: VoiceRecordStyle = {
                "--voice-step-delay": `${stepDelay}ms`,
                "--voice-step-duration": `${step.durationMs}ms`,
              };

              return (
                <article className={`voice-record-line voice-record-line-${step.speaker}`} key={`${step.speaker}-${index}-${step.line}`} style={stepStyle}>
                  <div>
                    <span>{step.speaker}</span>
                  </div>
                  <StreamingVoiceLine line={step.line} stepDelay={stepDelay} />
                </article>
              );
            })}
          </div>
        </div>

        <div className="voice-record-outcome" style={{ "--voice-step-delay": `${finalDelay}ms` } as VoiceRecordStyle}>
          <strong style={failOutcomeStyle}>{finalStatus}</strong>
          <span>{finalDetail}</span>
        </div>
      </section>
    </main>
  );
}

function VoiceInteractiveDemo({ debug = false, spec }: VoiceDemoProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const finalIndex = spec.steps.length - 1;
  const activeStep = spec.steps[index];
  const isPlaying = playing && index < finalIndex;
  const progress = useMemo(() => ((index + 1) / spec.steps.length) * 100, [index, spec.steps.length]);
  const finalVisible = index === finalIndex;
  const orbState = getOrbState({ finalVisible, outcome: spec.outcome, speaker: activeStep.speaker });
  const isSpeaking = orbState === "speaking";
  const isListening = orbState === "listening";
  const isThinking = orbState === "thinking";

  useEffect(() => {
    if (!playing || index >= finalIndex) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setIndex((current) => Math.min(current + 1, finalIndex));
    }, activeStep.durationMs);

    return () => window.clearTimeout(timeout);
  }, [activeStep.durationMs, finalIndex, index, playing]);

  function replay() {
    setIndex(0);
    setPlaying(true);
  }

  function next() {
    setPlaying(false);
    setIndex((current) => Math.min(current + 1, finalIndex));
  }

  function togglePlaying() {
    if (index >= finalIndex) {
      replay();
      return;
    }

    setPlaying((value) => !value);
  }

  return (
    <main className={`recording-route voice-recording ${spec.outcome === "pass" ? "recording-pass" : "recording-fail"}`}>
      <div className="recording-hud recording-hud-dark">
        <div className="min-w-0">
          <p className="recording-eyebrow">{spec.eyebrow}</p>
          <h1>{spec.title}</h1>
        </div>
        <StatusPill outcome={spec.outcome}>{spec.outcome === "pass" ? "Working" : "Broken"}</StatusPill>
      </div>

      <section className="voice-stage" aria-label={spec.title}>
        <div className="voice-orb-wrap">
          <div className={`voice-orb voice-orb-${orbState} ${isPlaying ? "voice-orb-live" : ""}`} aria-label="Animated voice orb">
            <span className="voice-orb-glow" />
            <span className="voice-orb-ring voice-orb-ring-one" />
            <span className="voice-orb-ring voice-orb-ring-two" />
            <span className="voice-orb-shell" />
            <span className="voice-orb-core" />
            <span className="voice-orb-shine" />

            {isSpeaking ? (
              <span className="voice-activity voice-bars" aria-hidden="true">
                {[0.5, 0.84, 1, 0.72, 0.92, 0.62, 0.78].map((height, barIndex) => (
                  <i key={barIndex} style={{ "--bar-height": `${height * 34}px`, "--bar-delay": `${barIndex * 70}ms` } as CSSProperties} />
                ))}
              </span>
            ) : null}

            {isThinking ? (
              <span className="voice-activity voice-dots" aria-hidden="true">
                {[0, 1, 2].map((dotIndex) => (
                  <i key={dotIndex} style={{ "--dot-delay": `${dotIndex * 150}ms` } as CSSProperties} />
                ))}
              </span>
            ) : null}

            {isListening ? (
              <>
                <span className="voice-listen-ring voice-listen-ring-one" />
                <span className="voice-listen-ring voice-listen-ring-two" />
              </>
            ) : null}
          </div>
          <div className="voice-progress">
            <span style={{ width: `${progress}%` }} />
          </div>
          <p className="voice-mode">
            <span className={isPlaying ? "status-dot-running" : spec.outcome === "pass" ? "status-dot-pass" : "status-dot-fail"} />
            {isPlaying ? "Live call" : finalVisible ? spec.finalStatus : "Paused"}
          </p>
        </div>

        <div className="voice-transcript">
          <p className="recording-kicker">{activeStep.status}</p>
          <h2>{activeStep.line}</h2>
          <div className="voice-meta">
            <span>{activeStep.speaker}</span>
            <span>
              {index + 1} / {spec.steps.length}
            </span>
          </div>
          <div className={finalVisible ? "voice-outcome voice-outcome-visible" : "voice-outcome"}>
            <strong>{spec.finalStatus}</strong>
            <span>{spec.finalDetail}</span>
          </div>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock debug-dock-dark">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-white/50">Debug</p>
            <p className="text-sm font-semibold text-white">{activeStep.status}</p>
          </div>
          <div className="flex items-center gap-2">
            <Link className="demo-button demo-button-dark" href="/">
              Home
            </Link>
            <button className="demo-button demo-button-dark" onClick={togglePlaying} type="button">
              {isPlaying ? "Pause" : index === finalIndex ? "Run again" : "Resume"}
            </button>
            <button className="demo-button demo-button-dark" onClick={next} type="button">
              Next
            </button>
            <button className="demo-button demo-button-primary" onClick={replay} type="button">
              Replay
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

export function VoiceDemo({ debug = false, record = false, spec }: VoiceDemoProps) {
  if (record) {
    return <VoiceRecordDemo spec={spec} />;
  }

  return <VoiceInteractiveDemo debug={debug} spec={spec} />;
}
