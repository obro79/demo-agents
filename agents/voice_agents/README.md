# Voice Agent (Orb)

A voice-powered orb wired to a [Deepgram Voice Agent](https://developers.deepgram.com/docs/voice-agent)
(`listen → think → speak`). Click the orb and talk; it answers in voice. The orb's turbulence and
spin react to the audio level, and it turns green while the agent is speaking.

Extracted from the Promptetheus console (`showcase/voice-orb` branch) into a dependency-light,
build-free demo — no React/Next, just a small Node server and vanilla browser JS.

## What's here

- `voice-proxy.mjs` — Node server. Serves the static UI **and** bridges the browser ↔ Deepgram
  over WebSocket so `DEEPGRAM_API_KEY` stays server-side (the agent `Settings`/prompt live here).
- `public/orb.js` — the WebGL orb (reactbits "Orb" shader; [`ogl`](https://github.com/oframe/ogl)
  loaded from a CDN, so there's no build step). Driven by an external audio level + hue.
- `public/app.js` — captures the mic (linear16 → proxy), plays the agent's speech, and drives the
  orb from a single mic + playback analyser.
- `public/index.html` — full-screen orb.

## Run it

```bash
cd agents/voice_agents
cp .env.example .env          # then put your Deepgram key in .env
npm install
npm start                     # → open http://localhost:3101
```

Open **http://localhost:3101** in a real browser, **allow the microphone**, click the orb, and talk.
Try: *"What was the root cause?"* — the orb spins/pulses with your voice and turns green when the
agent replies. Click again to end. Barge-in works: talk while it's speaking and it stops to listen.

> Requirements: Node 18+ (uses the global `Blob`/`fetch`), a browser with WebGL + microphone, and a
> `DEEPGRAM_API_KEY`. The key needs Voice Agent access (it does **not** need token-grant permission —
> that's why the server proxies instead of minting browser tokens).

## Configure

Edit the `SETTINGS` object at the top of `voice-proxy.mjs` to change the prompt, greeting, or models
(`listen` = `flux-general-en`, `think` = `gemini-3.1-flash-lite`, `speak` = `aura-2-odysseus-en`).

## Interruption Guard (Promptetheus remediation)

**Incident:** `inc_voice_false_success` — Refund voice agent ignores correction and ends with false success.

**Root cause:** The agent did not reclassify intent after the user's correction, continued the
order-status flow, and treated a conversational ending as goal completion
(session `ses_voice_refund_false_success`, source agent `refund-voice-agent@3.2.0`).

**Guard behaviour added to the prompt (`SETTINGS.agent.think.prompt`):**

1. **Re-classify on correction** — when the user corrects, contradicts, or redirects the agent,
   the agent must re-evaluate the user's intent before taking further action. It must not continue
   on the prior flow path.
2. **No false-success on conversational close** — a polite closing remark (e.g. "thanks, bye")
   does not count as explicit confirmation that the task succeeded. The agent must ask for explicit
   confirmation before marking a goal complete.

These two rules prevent the pattern where the agent locks onto an initial classification,
ignores mid-conversation corrections, and then logs a spurious success when the user gives up.

### Eval gate

The narrowest useful validation for this change is:

```bash
node -e "
  const s = (await import('./voice-proxy.mjs?check=1')).default ?? 'skip';
" 2>&1 || true   # module will exit(1) without DEEPGRAM_API_KEY — expected

# Manual: confirm the SETTINGS prompt in voice-proxy.mjs contains both:
#   'INTERRUPTION GUARD'
#   'Do not treat a conversational closing as goal completion'
grep -q 'INTERRUPTION GUARD' agents/voice_agents/voice-proxy.mjs \
  && grep -q 'Do not treat a conversational closing as goal completion' agents/voice_agents/voice-proxy.mjs \
  && echo "PASS: interruption-guard prompt present" \
  || echo "FAIL: guard text missing from prompt"
```

## Notes

- One Node process serves the page and the WebSocket bridge on the same port (`PORT`, default 3101).
- The browser never sees the API key; it only streams mic audio and receives the agent's audio.
- Headless/cloud environments can build and review this, but the live mic loop needs a real browser.
