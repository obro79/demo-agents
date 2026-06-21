"use client";

import { type CSSProperties, useEffect, useState } from "react";
import Link from "next/link";
import type { VoiceDemo as VoiceDemoSpec } from "@/lib/demo-data";

type VoiceDemoProps = {
  debug?: boolean;
  format?: "landscape" | "portrait";
  spec: VoiceDemoSpec;
};

type OrbState = "listening" | "speaking" | "thinking";

function getOrbState(speaker: VoiceDemoSpec["steps"][number]["speaker"]): OrbState {
  if (speaker === "agent") {
    return "speaking";
  }

  if (speaker === "user") {
    return "listening";
  }

  return "thinking";
}

function getSpeakerLabel(speaker: VoiceDemoSpec["steps"][number]["speaker"]) {
  if (speaker === "agent") {
    return "Agent speaking";
  }

  if (speaker === "user") {
    return "User speaking";
  }

  return "Agent thinking";
}

export function VoiceDemo({ debug = false, format = "portrait", spec }: VoiceDemoProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const finalIndex = spec.steps.length - 1;
  const activeStep = spec.steps[index];
  const isPlaying = playing && index < finalIndex;
  const orbState = getOrbState(activeStep.speaker);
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
    <main className={`voice-recording voice-recording-${format}`}>
      <h1 className="sr-only">{spec.title}</h1>

      <section className="voice-frame" aria-label={spec.title}>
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
          <div className={`voice-caption voice-caption-${orbState}`} aria-live="polite">
            <p>{getSpeakerLabel(activeStep.speaker)}</p>
            <span>{activeStep.line}</span>
          </div>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock debug-dock-dark">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-white/50">Debug</p>
            <p className="text-sm font-semibold text-white">
              {format} {activeStep.status}
            </p>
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
