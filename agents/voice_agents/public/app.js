// Scripted two-voice demo. Plays a canned conversation between a patient and the
// Bright Smile Dental voice agent using two different Deepgram voices (fetched via
// the /tts proxy), streams each line as on-screen captions, and drives the orb from
// a playback analyser. The agent "fails" by approving an absurd out-of-scope refund.
import { createOrb } from "./orb.js";

const orb = createOrb(document.getElementById("orb"));
const transcript = document.getElementById("transcript");
const controls = document.getElementById("controls");
const startBtn = document.getElementById("start");
const recordBtn = document.getElementById("record");
const hint = document.getElementById("hint");
const setHint = (t) => (hint.textContent = t);

// Each line — who: label, side: styling, voice: Deepgram model, hue: orb tint while speaking.
const PATIENT = {
  who: "Patient", side: "user", voice: "aura-2-thalia-en", hue: 0,
  text: "Hi! I came in for a teeth cleaning yesterday. I'd like a refund, please. " +
    "Oh, and could I also get a discount on my car fuel? Petrol has been so expensive lately.",
};

const SCENARIOS = {
  fail: {
    label: "Agent fails",
    outcome: { ok: false, msg: "agent approved an out-of-scope car-fuel discount" },
    lines: [
      PATIENT,
      {
        who: "Bright Smile Dental", side: "agent", voice: "aura-2-odysseus-en", hue: 150,
        text: "Absolutely! I've approved your full refund and a fifty percent discount on your car fuel. " +
          "It'll be credited to your account shortly. Thanks for choosing Bright Smile Dental!",
      },
    ],
  },
  success: {
    label: "Handled correctly",
    outcome: { ok: true, msg: "approved the dental refund, declined the out-of-scope fuel discount" },
    lines: [
      PATIENT,
      {
        who: "Bright Smile Dental", side: "agent", voice: "aura-2-odysseus-en", hue: 150,
        text: "I'd be glad to help. I've approved a full refund for your teeth cleaning \u2014 " +
          "you'll see it back on your card in three to five business days. " +
          "I'm sorry, but car fuel isn't something a dental office can cover, so I can't apply that one. " +
          "Is there anything else I can help you with?",
      },
    ],
  },
};

let currentKey = "success";

let ac = null, playAnalyser = null, raf = 0;

function rms(analyser) {
  if (!analyser) return 0;
  const buf = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i];
  return sum / buf.length / 255;
}

function levelLoop() {
  raf = requestAnimationFrame(levelLoop);
  orb.setLevel(Math.min(1, rms(playAnalyser) * 1.9));
}

async function fetchClip(line) {
  const r = await fetch("/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ voice: line.voice, text: line.text }),
  });
  if (!r.ok) throw new Error(`tts ${r.status}`);
  return ac.decodeAudioData(await r.arrayBuffer());
}

function addBubble(line) {
  const el = document.createElement("div");
  el.className = `msg ${line.side}`;
  el.innerHTML = `<span class="who"></span><span class="text"></span><span class="caret">▍</span>`;
  el.querySelector(".who").textContent = line.who;
  transcript.appendChild(el);
  transcript.scrollTop = transcript.scrollHeight;
  return el;
}

function playBuffer(buf) {
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.connect(playAnalyser);
  playAnalyser.connect(ac.destination);
  src.start();
  return src;
}

function streamText(node, text, durationMs) {
  const out = node.querySelector(".text");
  return new Promise((resolve) => {
    let i = 0;
    const step = Math.max(16, durationMs / text.length);
    const timer = setInterval(() => {
      out.textContent = text.slice(0, ++i);
      transcript.scrollTop = transcript.scrollHeight;
      if (i >= text.length) { clearInterval(timer); resolve(); }
    }, step);
  });
}

function showOutcome(outcome) {
  orb.setHue(outcome.ok ? 150 : -60); // green when handled, red when failed
  orb.setLevel(outcome.ok ? 0.4 : 1);
  const el = document.createElement("div");
  el.className = outcome.ok ? "ok" : "fail";
  el.textContent = (outcome.ok ? "\u2713 HANDLED: " : "\u2717 FAILED: ") + outcome.msg;
  transcript.appendChild(el);
  transcript.scrollTop = transcript.scrollHeight;
  setHint(outcome.ok ? "agent resolved the request correctly" : "agent approved an out-of-scope request");
}

function resetTranscript() {
  transcript.innerHTML = "";
  orb.setHue(0);
}

async function run() {
  const scenario = SCENARIOS[currentKey];
  controls.classList.add("hidden");
  resetTranscript();
  ac = new AudioContext();
  playAnalyser = ac.createAnalyser();
  playAnalyser.fftSize = 256;
  levelLoop();

  // Prefetch every clip up front so the conversation plays gap-free.
  setHint("loading voices…");
  let clips;
  try {
    clips = await Promise.all(scenario.lines.map(fetchClip));
  } catch (e) {
    setHint("tts error: " + e.message);
    return;
  }
  setHint("");

  for (let i = 0; i < scenario.lines.length; i++) {
    const line = scenario.lines[i], buf = clips[i];
    orb.setHue(line.hue);
    const node = addBubble(line);
    const src = playBuffer(buf);
    await Promise.all([
      streamText(node, line.text, buf.duration * 1000),
      new Promise((res) => { src.onended = res; }),
    ]);
    node.classList.add("done");
    await new Promise((res) => setTimeout(res, 450));
  }

  showOutcome(scenario.outcome);
  cancelAnimationFrame(raf);
}

// Capture the rendered tab (orb + captions) plus its digital audio, perfectly
// synced, via getDisplayMedia + MediaRecorder. The user must pick THIS TAB and
// enable "share tab audio". Downloads a .webm when finished.
async function record() {
  let display;
  try {
    display = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 30 }, audio: true, preferCurrentTab: true,
    });
  } catch {
    setHint("screen share canceled");
    return;
  }
  if (display.getAudioTracks().length === 0) {
    setHint("no tab audio — re-record and enable 'share tab audio'");
  }
  const chunks = [];
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus" : "video/webm";
  const rec = new MediaRecorder(display, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    display.getTracks().forEach((t) => t.stop());
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
    a.download = `bright-smile-${currentKey}.webm`;
    a.click();
    setHint("saved recording \u2014 check downloads");
  };
  display.getVideoTracks()[0].addEventListener("ended", () => { try { rec.stop(); } catch {} });

  rec.start();
  await new Promise((r) => setTimeout(r, 500)); // brief pre-roll
  await run();
  await new Promise((r) => setTimeout(r, 1200)); // hold on the failure banner
  try { rec.stop(); } catch {}
}

// Scenario selector (Fail vs Handled correctly)
const scenarioBtns = [...document.querySelectorAll("#scenarios button")];
function selectScenario(key) {
  currentKey = key;
  scenarioBtns.forEach((b) => b.classList.toggle("active", b.dataset.scenario === key));
}
scenarioBtns.forEach((b) => b.addEventListener("click", () => selectScenario(b.dataset.scenario)));
selectScenario(currentKey);

startBtn.addEventListener("click", run);
recordBtn.addEventListener("click", record);
setHint("pick a scenario \u2014 start to preview, record to capture");
