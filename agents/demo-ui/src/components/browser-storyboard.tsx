import Link from "next/link";
import type { BrowserDemo } from "@/lib/demo-data";
import { StatusPill } from "@/components/status-pill";

type BrowserStoryboardProps = {
  debug?: boolean;
  format?: "landscape" | "portrait";
  spec: BrowserDemo;
};

function recordingCommand(spec: BrowserDemo) {
  return `python -m application_fill_agents.record_browser_demo --mode ${spec.outcome} --launcher http://localhost:3020${spec.route} --viewport 1080x1920`;
}

export function BrowserStoryboard({ debug = false, format = "portrait", spec }: BrowserStoryboardProps) {
  return (
    <main
      className={`recording-route browser-recording browser-recording-${format} ${
        spec.outcome === "pass" ? "recording-pass" : "recording-fail"
      }`}
    >
      <div className="recording-hud">
        <div className="min-w-0">
          <p className="recording-eyebrow">{spec.kicker}</p>
          <h1>{spec.title}</h1>
        </div>
        <StatusPill outcome={spec.outcome}>{spec.outcome === "pass" ? "Working" : "Broken"}</StatusPill>
      </div>

      <section className="browser-launch-stage" aria-label={spec.title}>
        <div className="browser-launch-copy">
          <p className="recording-kicker">{spec.outcome === "pass" ? "Live repair run" : "Live failure run"}</p>
          <h2>{spec.headline}</h2>
          <p>{spec.subhead}</p>
        </div>

        <div className="browser-launch-panel">
          <div className="browser-launch-chrome" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="browser-launch-body">
            <p className="mono browser-launch-url">jobs.ashbyhq.com/linear/.../application</p>
            <h3>Linear Ashby application</h3>
            <p>{spec.finalDetail}</p>
            <a className="browser-launch-link" data-demo-ashby-link href={spec.targetUrl}>
              Open live Ashby form
            </a>
          </div>
        </div>

        <div className="browser-launch-status">
          <span>{spec.outcome === "pass" ? "Fill, validate, repair, mock success" : "Fill, omit Projects, show validation"}</span>
          <span>1080 x 1920 story viewport</span>
        </div>
      </section>

      {debug ? (
        <div className="debug-dock">
          <div>
            <p className="mono text-[10px] font-bold uppercase text-[hsl(var(--muted-foreground))]">Debug</p>
            <p className="text-sm font-semibold">
              {format} {spec.finalStatus}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link className="demo-button" href="/">
              Home
            </Link>
            <a className="demo-button" href={spec.targetUrl}>
              Ashby
            </a>
            <code className="debug-command">{recordingCommand(spec)}</code>
          </div>
        </div>
      ) : null}
    </main>
  );
}
