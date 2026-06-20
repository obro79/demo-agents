// Voice agent client. Click the orb to talk: streams mic audio (linear16) to the local proxy,
// plays the agent's speech back, and drives the orb from a single mic + playback analyser.
import { createOrb } from "./orb.js";

const OUTPUT_SAMPLE_RATE = 24000;
const INPUT_SAMPLE_RATE = 48000;

const orb = createOrb(document.getElementById("orb"));
const hint = document.getElementById("hint");
const setHint = (t) => (hint.textContent = t);

let ws = null, ac = null, stream = null, processor = null;
let micAnalyser = null, playAnalyser = null, playGain = null;
let levelRaf = 0, nextTime = 0, live = false;
const sources = new Set();

function rms(analyser) {
  if (!analyser) return 0;
  const buf = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(buf);
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i];
  return sum / buf.length / 255; // 0..1
}

function levelLoop() {
  levelRaf = requestAnimationFrame(levelLoop);
  const mic = rms(micAnalyser);
  const play = rms(playAnalyser);
  orb.setLevel(Math.min(1, Math.max(mic, play) * 1.8));
  orb.setHue(play > 0.02 ? 150 : 0); // green while the agent speaks
}

function stopPlayback() {
  sources.forEach((s) => { try { s.stop(); } catch {} });
  sources.clear();
  nextTime = 0;
}

function playPCM(buf) {
  if (!ac) return;
  const i16 = new Int16Array(buf);
  const f32 = new Float32Array(i16.length);
  for (let i = 0; i < i16.length; i++) f32[i] = i16[i] / 0x8000;
  const audioBuf = ac.createBuffer(1, f32.length, OUTPUT_SAMPLE_RATE);
  audioBuf.getChannelData(0).set(f32);
  const src = ac.createBufferSource();
  src.buffer = audioBuf;
  src.connect(playGain);
  const now = ac.currentTime;
  if (nextTime < now) nextTime = now + 0.04;
  src.start(nextTime);
  nextTime += audioBuf.duration;
  sources.add(src);
  src.onended = () => sources.delete(src);
}

async function start() {
  setHint("connecting…");
  try {
    ac = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE });
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });

    // playback path with its own analyser (so the orb reacts to the agent's voice)
    playGain = ac.createGain();
    playAnalyser = ac.createAnalyser();
    playAnalyser.fftSize = 256;
    playGain.connect(playAnalyser);
    playAnalyser.connect(ac.destination);

    // mic path: analyser (for the orb) + script processor (for streaming)
    const source = ac.createMediaStreamSource(stream);
    micAnalyser = ac.createAnalyser();
    micAnalyser.fftSize = 256;
    source.connect(micAnalyser);

    ws = new WebSocket(`ws://${location.host}`);
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      live = true;
      setHint("listening — click to end");
      processor = ac.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (e) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const f32 = e.inputBuffer.getChannelData(0);
        const i16 = new Int16Array(f32.length);
        for (let i = 0; i < f32.length; i++) {
          const v = Math.max(-1, Math.min(1, f32[i]));
          i16[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
        }
        ws.send(i16.buffer);
      };
      const mute = ac.createGain();
      mute.gain.value = 0;
      source.connect(processor);
      processor.connect(mute);
      mute.connect(ac.destination);
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data === "string") {
        let j;
        try { j = JSON.parse(ev.data); } catch { return; }
        if (j.type === "UserStartedSpeaking") stopPlayback();
        else if (j.type === "ProxyError" || j.type === "Error") setHint("agent error — check the proxy logs");
        return;
      }
      playPCM(ev.data);
    };
    ws.onerror = () => setHint("can't reach the server — is it running?");
    ws.onclose = () => { if (live) stop(); };

    levelLoop();
  } catch (e) {
    setHint(e && e.name === "NotAllowedError" ? "microphone permission denied" : "error: " + (e?.message ?? e));
    stop();
  }
}

function stop() {
  live = false;
  cancelAnimationFrame(levelRaf);
  try { ws?.close(); } catch {}
  processor?.disconnect();
  stream?.getTracks().forEach((t) => t.stop());
  try { ac?.close(); } catch {}
  ws = ac = stream = processor = micAnalyser = playAnalyser = playGain = null;
  stopPlayback();
  orb.setLevel(0);
  orb.setHue(0);
  setHint("click the orb to talk to the fix agent");
}

document.getElementById("orb").addEventListener("click", () => (live ? stop() : start()));
setHint("click the orb to talk to the fix agent");
