/**
 * Voice agent — server. Serves the static orb UI on HTTP and, on the same port, bridges the
 * browser <-> Deepgram Voice Agent over WebSocket so the DEEPGRAM_API_KEY stays server-side.
 *
 * The browser streams microphone audio (linear16) and plays back the agent's speech; this proxy
 * owns the agent Settings (prompt/models below), relays Deepgram's JSON events + TTS audio back.
 *
 *   npm install && npm start      ->  open http://localhost:3101
 */
import { createServer } from "http";
import { readFile } from "fs/promises";
import { readFileSync, existsSync } from "fs";
import { extname, join, dirname } from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import { DeepgramClient } from "@deepgram/sdk";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, "public");
const PORT = Number(process.env.PORT || 3101);

// DEEPGRAM_API_KEY from env or a local .env
let KEY = process.env.DEEPGRAM_API_KEY || "";
if (!KEY && existsSync(join(__dirname, ".env"))) {
  KEY = (readFileSync(join(__dirname, ".env"), "utf8").match(/^DEEPGRAM_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
}
if (!KEY) { console.error("✗ Set DEEPGRAM_API_KEY (env or .env). See .env.example."); process.exit(1); }

// ── Agent configuration (edit the prompt / models here) ──────────────────────
const SETTINGS = {
  type: "Settings",
  audio: {
    input: { encoding: "linear16", sample_rate: 48000 },
    output: { encoding: "linear16", sample_rate: 24000, container: "none" },
  },
  agent: {
    language: "en",
    listen: { provider: { type: "deepgram", version: "v2", model: "flux-general-en" } },
    think: {
      provider: { type: "google", model: "gemini-3.1-flash-lite" },
      prompt:
        "You are Promptetheus' fix agent, speaking with an engineer over voice about a production AI-agent incident. " +
        "Keep replies to 1-2 short sentences, precise and technical. No markdown. If you are unsure, say so. " +
        "INTERRUPTION GUARD: If the user corrects you, contradicts your assumption, or changes the topic mid-flow, " +
        "you MUST immediately stop your current line of reasoning, acknowledge the correction, and reclassify the " +
        "user's intent from scratch. Never continue a previous flow after a correction. Never treat a polite " +
        "acknowledgement (e.g. 'okay', 'thanks') as confirmation that a goal was completed if the user previously " +
        "indicated dissatisfaction or corrected you.",
    },
    speak: { provider: { type: "deepgram", model: "aura-2-odysseus-en" } },
    greeting: "Fix agent here. Ask me about the incident or the fix.",
  },
};

// ── Static file server ───────────────────────────────────────────────────────
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ico": "image/x-icon" };
const server = createServer(async (req, res) => {
  const p = !req.url || req.url === "/" ? "/index.html" : req.url.split("?")[0];
  try {
    const data = await readFile(join(PUBLIC, p));
    res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});

// ── Browser <-> Deepgram bridge ──────────────────────────────────────────────
const wss = new WebSocketServer({ server });
wss.on("connection", async (browser) => {
  const client = new DeepgramClient({ apiKey: KEY });
  const conn = await client.agent.v1.createConnection();
  let open = false;
  const pending = [];

  const toBrowser = async (data) => {
    if (browser.readyState !== browser.OPEN) return;
    if (typeof data === "object" && data?.type) { browser.send(JSON.stringify(data)); return; }
    if (Buffer.isBuffer(data)) { browser.send(data); return; }
    if (data instanceof ArrayBuffer) { browser.send(Buffer.from(data)); return; }
    if (ArrayBuffer.isView(data)) { browser.send(Buffer.from(data.buffer, data.byteOffset, data.byteLength)); return; }
    if (typeof Blob !== "undefined" && data instanceof Blob) { browser.send(Buffer.from(await data.arrayBuffer())); return; }
    if (typeof data === "string") { try { JSON.parse(data); browser.send(data); } catch { browser.send(Buffer.from(data, "binary")); } }
  };

  const sendMic = (msg, isBinary) => { if (isBinary) conn.sendMedia(msg); };

  conn.on("open", () => { open = true; });
  conn.on("message", toBrowser);
  conn.on("error", (e) => toBrowser({ type: "ProxyError", message: String(e?.message ?? e) }));
  conn.on("close", () => { try { browser.close(); } catch {} });

  browser.on("message", (msg, isBinary) => (open ? sendMic(msg, isBinary) : pending.push([msg, isBinary])));

  conn.connect();
  await conn.waitForOpen();
  conn.sendSettings(SETTINGS);
  pending.forEach(([m, b]) => sendMic(m, b));
  pending.length = 0;

  const ka = setInterval(() => { if (conn.socket?.readyState === 1) conn.sendKeepAlive({ type: "KeepAlive" }); }, 5000);
  browser.on("close", () => { clearInterval(ka); try { conn.close(); } catch {} });
  browser.on("error", () => { clearInterval(ka); try { conn.close(); } catch {} });
});

server.listen(PORT, () => console.log(`✓ voice agent ready — open http://localhost:${PORT}`));
