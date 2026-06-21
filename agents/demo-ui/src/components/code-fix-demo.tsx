"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

const codePatch = `type OrbState = "listening" | "speaking" | "thinking";

function getOrbState(speaker: VoiceDemoSpec["steps"][number]["speaker"]): OrbState {
  if (speaker === "agent") {
    return "speaking";
  }

  if (speaker === "user") {
    return "listening";
  }

  return "thinking";
}

export function VoiceDemo({ debug = false, spec }: VoiceDemoProps) {
  const [index, setIndex] = useState(0);
  const activeStep = spec.steps[index];
  const orbState = getOrbState(activeStep.speaker);

  return (
    <main className="voice-recording">
      <section className="voice-frame" aria-label={spec.title}>
        <div className="voice-orb-wrap">
          <div className={\`voice-orb voice-orb-\${orbState}\`}>
            <span className="voice-orb-glow" />
            <span className="voice-orb-shell" />
            <span className="voice-orb-core" />
          </div>

          <div className={\`voice-caption voice-caption-\${orbState}\`}>
            <p>{activeStep.status}</p>
            <span>{activeStep.line}</span>
          </div>
        </div>
      </section>
    </main>
  );
}`;

const statusSteps = [
  "Opening agent recording component",
  "Removing recording HUD and progress controls",
  "Mapping speaker state to orb color",
  "Streaming caption-only transcript",
  "Verifying 9:16 story frame",
];

type CodeFixDemoProps = {
  debug?: boolean;
  format?: "landscape" | "portrait";
};

export function CodeFixDemo({ debug = false, format = "landscape" }: CodeFixDemoProps) {
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(true);
  const visibleCode = codePatch.slice(0, count);
  const done = count >= codePatch.length;
  const lineCount = visibleCode.split("\n").length;
  const stepIndex = Math.min(statusSteps.length - 1, Math.floor((count / codePatch.length) * statusSteps.length));

  useEffect(() => {
    if (!playing || done) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setCount((current) => Math.min(current + 7, codePatch.length));
    }, 28);

    return () => window.clearTimeout(timeout);
  }, [count, done, playing]);

  const lines = useMemo(() => visibleCode.split("\n"), [visibleCode]);

  function replay() {
    setCount(0);
    setPlaying(true);
  }

  function toggle() {
    if (done) {
      replay();
      return;
    }

    setPlaying((value) => !value);
  }

  return (
    <main className={`code-recording code-recording-${format}`}>
      <section className="code-frame" aria-label="Code fix stream">
        <div className="code-shell">
          <aside className="code-sidebar" aria-hidden="true">
            <div className="code-app-controls">
              <span />
              <span />
              <span />
            </div>
            <p>demo-ui</p>
            <span>src/components</span>
            <strong>voice-demo.tsx</strong>
            <span>src/lib</span>
            <span>demo-data.ts</span>
          </aside>

          <div className="code-editor">
            <header className="code-editor-top">
              <span>agents/demo-ui/src/components/voice-demo.tsx</span>
              <strong>{done ? "Fix applied" : "Streaming edit"}</strong>
            </header>

            <div className="code-lines" aria-label="Streaming code">
              {lines.map((line, index) => (
                <div className="code-line" key={`${index}-${line}`}>
                  <span>{index + 1}</span>
                  <code>
                    {line}
                    {index === lines.length - 1 && !done ? <i className="code-cursor" /> : null}
                  </code>
                </div>
              ))}
            </div>
          </div>

          <aside className="code-agent-panel">
            <p>Agent edit</p>
            <h1>{statusSteps[stepIndex]}</h1>
            <div className="code-progress" aria-hidden="true">
              <span style={{ width: `${Math.round((count / codePatch.length) * 100)}%` }} />
            </div>
            <span>{lineCount} lines touched</span>
          </aside>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock debug-dock-dark">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-white/50">Debug</p>
            <p className="text-sm font-semibold text-white">
              {format} {done ? "done" : "streaming"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link className="demo-button demo-button-dark" href="/">
              Home
            </Link>
            <button className="demo-button demo-button-dark" onClick={toggle} type="button">
              {playing ? "Pause" : done ? "Run again" : "Resume"}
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
