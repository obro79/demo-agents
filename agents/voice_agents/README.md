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

## Promptetheus Remediation — Interruption Guard

**Incident:** `inc_voice_false_success` (session `ses_voice_refund_false_success`)
**Source agent:** `refund-voice-agent@3.2.0`

**Root cause:** The voice agent did not reclassify intent after the user's
mid-conversation correction. It continued the original order-status flow and
treated a polite conversational ending ("thanks") as goal completion — a false
success.

**Guard added to the agent prompt** (in `voice-proxy.mjs` → `SETTINGS.agent.think.prompt`):

```text
INTERRUPTION GUARD: When the user corrects you or changes their request
mid-conversation, immediately reclassify their intent from scratch — do not
continue the previous flow. Never treat a polite or conversational ending
(e.g. 'thanks', 'ok') as confirmation that the goal was met; confirm the
actual outcome explicitly before closing.
```

This is a prompt-level guard. It does not add runtime code; instead it
instructs the LLM to re-evaluate intent whenever an interruption or correction
is detected, preventing the false-success pattern observed in the incident.

## Notes

- One Node process serves the page and the WebSocket bridge on the same port (`PORT`, default 3101).
- The browser never sees the API key; it only streams mic audio and receives the agent's audio.
- Headless/cloud environments can build and review this, but the live mic loop needs a real browser.
