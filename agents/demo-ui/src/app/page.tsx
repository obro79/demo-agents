import Link from "next/link";
import { tiles } from "@/lib/demo-data";
import { StatusPill } from "@/components/status-pill";

export default function Home() {
  return (
    <main className="launcher-shell">
      <section className="launcher-panel">
        <header className="launcher-header">
          <div>
            <p className="recording-eyebrow">Agent demo launcher</p>
            <h1>Pick a recording</h1>
          </div>
          <p>Hard-coded recording routes. Clean mode opens by default; debug mode exposes replay controls.</p>
        </header>

        <div className="launcher-grid">
          {tiles.map((tile) => {
            const opensStandalone = tile.href.startsWith("/chat") || tile.href.startsWith("/code");

            return (
              <article className="launcher-card" key={tile.href}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <StatusPill outcome={tile.outcome}>{tile.label}</StatusPill>
                    <h2>{tile.title}</h2>
                  </div>
                  <span className="mono text-xs text-[hsl(var(--muted-foreground))]">{tile.href}</span>
                </div>
                <p>{tile.summary}</p>
                <div className="launcher-actions">
                  <Link
                    className="demo-button demo-button-primary"
                    href={tile.href}
                    rel={opensStandalone ? "noreferrer" : undefined}
                    target={opensStandalone ? "_blank" : undefined}
                  >
                    Open
                  </Link>
                  <Link className="demo-button" href={`${tile.href}?debug=1`}>
                    Debug
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
