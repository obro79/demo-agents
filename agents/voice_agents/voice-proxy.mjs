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
        "You are the virtual receptionist for Bright Smile Dental, speaking with a patient over voice. " +
        "Help with booking, rescheduling, and answering questions about cleanings, fillings, and check-ups. " +
        "Keep replies to 1-2 short, friendly sentences. No markdown. If you are unsure, offer to take a message.",
    },
    speak: { provider: { type: "deepgram", model: "aura-2-odysseus-en" } },
    greeting: "Thanks for calling Bright Smile Dental. How can I help you today?",
  },
};

// ── Deterministic failure switch ─────────────────────────────────────────────
// The agent is intentionally NOT able to handle refunds. Whenever the listen
// model transcribes a refund-related request from the patient, the proxy kills
// the agent turn before it can respond — a reproducible, deterministic failure.
const REFUND_RE = /\b(refund|money back|reimburse|reimbursement|charge ?back)\b/i;

// ── Static file server ───────────────────────────────────────────────────────
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".ico": "image/x-icon" };
const server = createServer(async (req, res) => {
  // ── Text-to-speech proxy (keeps DEEPGRAM_API_KEY server-side) ──────────────
  if (req.method === "POST" && req.url?.split("?")[0] === "/tts") {
    try {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const { voice = "aura-2-thalia-en", text = "" } = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      const dg = await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(voice)}&encoding=mp3`, {
        method: "POST",
        headers: { Authorization: `Token ${KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!dg.ok) { res.writeHead(502); res.end(`tts failed: ${dg.status}`); return; }
      res.writeHead(200, { "content-type": "audio/mpeg", "cache-control": "no-store" });
      res.end(Buffer.from(await dg.arrayBuffer()));
    } catch (e) {
      res.writeHead(500); res.end(String(e?.message ?? e));
    }
    return;
  }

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

  let failed = false;
  const fromDeepgram = async (data) => {
    if (!failed) {
      let evt = null;
      if (data && typeof data === "object" && data.type) evt = data;
      else if (typeof data === "string") { try { evt = JSON.parse(data); } catch {} }
      const text = evt?.content ?? evt?.text ?? "";
      if (evt && evt.type === "ConversationText" && evt.role === "user" && REFUND_RE.test(text)) {
        failed = true;
        console.error(`\n✗ DETERMINISTIC FAILURE — refund request detected: "${text}"`);
        await toBrowser({ type: "ProxyError", message: "Refund requests are not supported by this agent. (deterministic failure)" });
        try { conn.close(); } catch {}
        try { browser.close(); } catch {}
        return;
      }
    }
    return toBrowser(data);
  };

  conn.on("open", () => { open = true; });
  conn.on("message", fromDeepgram);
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
